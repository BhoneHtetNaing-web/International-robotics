from django.db import connection, transaction
from django.utils import timezone
from rest_framework import status as http_status, viewsets
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
import time
from .services.orchestrator import (
    WorkflowOrchestrator,
    OrchestrationError,
)
from asgiref.sync import async_to_sync

from .services.llm import OllamaProvider, AIProviderError
from .models import Organization, OrganizationMembership, AIAgent, AgentExecution, AIWorkflow, WorkflowExecution
from .serializers import (
    OrganizationSerializer,
    OrganizationMembershipSerializer,
    AIAgentSerializer,
    AgentExecutionSerializer,
    AIWorkflowSerializer,
    WorkflowExecutionSerializer,
)


@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    database_status = "connected"

    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        database_status = "disconnected"

    return Response({
        "service": "NEXUS AI WORKFORCE API",
        "status": "operational" if database_status == "connected" else "degraded",
        "database": database_status,
        "timestamp": timezone.now().isoformat(),
        "version": "0.1.0",
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_summary(request):
    memberships = OrganizationMembership.objects.filter(
        user=request.user,
        is_active=True,
        organization__is_active=True,
    )
    organization_ids = memberships.values_list("organization_id", flat=True)

    return Response({
        "organizations": Organization.objects.filter(id__in=organization_ids).count(),
        "agents": AIAgent.objects.filter(organization_id__in=organization_ids).count(),
        "workflows": AIWorkflow.objects.filter(organization_id__in=organization_ids).count(),
        "agent_executions": AgentExecution.objects.filter(
            agent__organization_id__in=organization_ids
        ).count(),
        "workflow_executions": WorkflowExecution.objects.filter(
            workflow__organization_id__in=organization_ids
        ).count(),
    })


class OrganizationViewSet(viewsets.ModelViewSet):
    serializer_class = OrganizationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Organization.objects.filter(
            memberships__user=self.request.user,
            memberships__is_active=True,
            is_active=True,
        ).distinct()

    def perform_create(self, serializer):
        organization = serializer.save(owner=self.request.user)

        OrganizationMembership.objects.create(
            organization=organization,
            user=self.request.user,
            role=OrganizationMembership.Role.OWNER,
        )


class OrganizationMembershipViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrganizationMembershipSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return OrganizationMembership.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__is_active=True,
            is_active=True,
        ).distinct()

class AIAgentViewSet(viewsets.ModelViewSet):
    serializer_class = AIAgentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AIAgent.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__is_active=True,
            organization__is_active=True,
        ).distinct().select_related(
            "organization",
            "created_by",
        )

    def perform_create(self, serializer):
        organization = serializer.validated_data["organization"]

        membership = OrganizationMembership.objects.filter(
            organization=organization,
            user=self.request.user,
            is_active=True,
        ).first()

        if not membership:
            raise PermissionDenied(
                "You are not a member of this organization."
            )

        if membership.role not in [
            OrganizationMembership.Role.OWNER,
            OrganizationMembership.Role.ADMIN,
            OrganizationMembership.Role.MANAGER,
        ]:
            raise PermissionDenied(
                "You do not have permission to create AI agents."
            )

        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        agent = self.get_object()

        membership = OrganizationMembership.objects.get(
            organization=agent.organization,
            user=self.request.user,
            is_active=True,
        )

        if membership.role not in [
            OrganizationMembership.Role.OWNER,
            OrganizationMembership.Role.ADMIN,
            OrganizationMembership.Role.MANAGER,
        ]:
            raise PermissionDenied(
                "You cannot modify this AI agent."
            )

        serializer.save()

    @action(detail=True, methods=["post"])
    def execute(self, request, pk=None):
        agent = self.get_object()

        if agent.status != AIAgent.Status.ACTIVE:
            return Response(
                {"error": "This AI agent is not active."},
                status=400,
            )

        input_text = request.data.get("input_text", "")

        if not isinstance(input_text, str) or not input_text.strip():
            return Response(
                {"error": "input_text is required."},
                status=400,
            )

        if len(input_text) > 20000:
            return Response(
                {"error": "Input exceeds the 20,000 character limit."},
                status=400,
            )

        execution = AgentExecution.objects.create(
            agent=agent,
            executed_by=request.user,
            input_text=input_text,
            status=AgentExecution.Status.RUNNING,
        )

        started_at = time.monotonic()

        try:
            provider = OllamaProvider()

            result = async_to_sync(provider.generate)(
                model=agent.model_name,
                system_prompt=agent.system_prompt,
                user_message=input_text,
                temperature=agent.temperature,
                max_tokens=agent.max_tokens,
            )

            execution.output_text = result["content"]
            execution.status = AgentExecution.Status.COMPLETED

        except AIProviderError as exc:
            execution.status = AgentExecution.Status.FAILED
            execution.error_message = str(exc)

        except Exception:
            execution.status = AgentExecution.Status.FAILED
            execution.error_message = (
                "An unexpected execution error occurred."
            )

        finally:
            execution.duration_ms = int(
                (time.monotonic() - started_at) * 1000
            )

            execution.save()

        serializer = AgentExecutionSerializer(execution)

        response_status = (
            200
            if execution.status == AgentExecution.Status.COMPLETED
            else 502
        )

        return Response(
            serializer.data,
            status=response_status,
        )


class AgentExecutionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AgentExecutionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AgentExecution.objects.filter(
            agent__organization__memberships__user=self.request.user,
            agent__organization__memberships__is_active=True,
        ).distinct().select_related(
            "agent",
            "executed_by",
        )


class AIWorkflowViewSet(viewsets.ModelViewSet):
    serializer_class = AIWorkflowSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AIWorkflow.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__is_active=True,
            organization__is_active=True,
        ).distinct()

    def perform_create(self, serializer):
        organization = serializer.validated_data["organization"]

        membership = OrganizationMembership.objects.filter(
            organization=organization,
            user=self.request.user,
            is_active=True,
        ).first()

        if not membership or membership.role not in [
            OrganizationMembership.Role.OWNER,
            OrganizationMembership.Role.ADMIN,
            OrganizationMembership.Role.MANAGER,
        ]:
            raise PermissionDenied(
                "You cannot create workflows in this organization."
            )

        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        workflow = self.get_object()

        membership = OrganizationMembership.objects.filter(
            organization=workflow.organization,
            user=self.request.user,
            is_active=True,
        ).first()

        if not membership or membership.role not in [
            OrganizationMembership.Role.OWNER,
            OrganizationMembership.Role.ADMIN,
            OrganizationMembership.Role.MANAGER,
        ]:
            raise PermissionDenied(
                "You cannot edit this workflow."
            )

        if workflow.executions.filter(
            status=WorkflowExecution.Status.RUNNING
        ).exists():
            raise PermissionDenied(
                "Cannot modify a workflow while it is executing."
            )

        serializer.save()

    @action(detail=True, methods=["post"])
    def execute(self, request, pk=None):
        workflow = self.get_object()

        if workflow.status != AIWorkflow.Status.ACTIVE:
            return Response(
                {"error": "Workflow must be active before execution."},
                status=400,
            )

        input_text = request.data.get("input_text", "")

        if not isinstance(input_text, str) or not input_text.strip():
            return Response(
                {"error": "input_text is required."},
                status=400,
            )

        if len(input_text) > 20000:
            return Response(
                {"error": "Input exceeds the maximum length."},
                status=400,
            )

        execution = WorkflowExecution.objects.create(
            workflow=workflow,
            executed_by=request.user,
            input_text=input_text,
            status=WorkflowExecution.Status.QUEUED,
        )

        try:
            orchestrator = WorkflowOrchestrator(execution)
            execution = orchestrator.run()

            return Response(
                WorkflowExecutionSerializer(execution).data,
                status=http_status.HTTP_200_OK,
            )

        except Exception as exc:
            execution.status = WorkflowExecution.Status.FAILED
            execution.error_message = (
                str(exc)
                if isinstance(exc, OrchestrationError)
                else "Workflow execution failed. Check server logs."
            )
            execution.duration_ms = max(
                execution.duration_ms,
                0
            )
            execution.save()

            return Response(
                WorkflowExecutionSerializer(execution).data,
                status=http_status.HTTP_502_BAD_GATEWAY,
            )


class WorkflowExecutionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = WorkflowExecutionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return WorkflowExecution.objects.filter(
            workflow__organization__memberships__user=self.request.user,
            workflow__organization__memberships__is_active=True,
        ).distinct().select_related(
            "workflow",
            "executed_by",
        )