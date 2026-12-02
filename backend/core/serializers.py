from rest_framework import serializers
from .models import (
    Organization,
    OrganizationMembership,
    AIAgent,
    AgentExecution,
    AIWorkflow,
    WorkflowExecution,
)

class OrganizationSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(
        source="owner.username",
        read_only=True
    )
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "owner_username",
            "status",
            "is_active",
            "member_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "owner_username",
            "status",
            "is_active",
            "member_count",
            "created_at",
            "updated_at",
        ]

    def get_member_count(self, obj):
        return obj.memberships.filter(is_active=True).count()


class OrganizationMembershipSerializer(serializers.ModelSerializer):
    username = serializers.CharField(
        source="user.username",
        read_only=True
    )

    class Meta:
        model = OrganizationMembership
        fields = [
            "id",
            "organization",
            "user",
            "username",
            "role",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class AIAgentSerializer(serializers.ModelSerializer):
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True
    )

    execution_count = serializers.SerializerMethodField()

    class Meta:
        model = AIAgent
        fields = [
            "id",
            "organization",
            "name",
            "description",
            "provider",
            "model_name",
            "system_prompt",
            "temperature",
            "max_tokens",
            "status",
            "created_by_username",
            "execution_count",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_by_username",
            "execution_count",
            "created_at",
            "updated_at",
        ]

    def get_execution_count(self, obj):
        return obj.executions.count()

    def validate_temperature(self, value):
        if not 0 <= value <= 2:
            raise serializers.ValidationError(
                "Temperature must be between 0 and 2."
            )
        return value

    def validate_max_tokens(self, value):
        if not 1 <= value <= 32768:
            raise serializers.ValidationError(
                "Maximum tokens must be between 1 and 32768."
            )
        return value

    def validate_provider(self, value):
        if value != AIAgent.Provider.OLLAMA:
            raise serializers.ValidationError(
                "This deployment currently supports Ollama only."
            )
        return value


class AgentExecutionSerializer(serializers.ModelSerializer):
    agent_name = serializers.CharField(
        source="agent.name",
        read_only=True
    )

    class Meta:
        model = AgentExecution
        fields = [
            "id",
            "agent",
            "agent_name",
            "executed_by",
            "input_text",
            "output_text",
            "status",
            "error_message",
            "duration_ms",
            "created_at",
        ]
        read_only_fields = fields

class AIWorkflowSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIWorkflow
        fields = [
            "id",
            "organization",
            "name",
            "description",
            "nodes",
            "edges",
            "status",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_by",
            "created_at",
            "updated_at",
        ]


class WorkflowExecutionSerializer(serializers.ModelSerializer):
    workflow_name = serializers.CharField(
        source="workflow.name",
        read_only=True
    )
    class Meta:
        model = WorkflowExecution
        fields = [
            "id",
            "workflow",
            "workflow_name",
            "input_text",
            "output_text",
            "node_results",
            "execution_logs",
            "status",
            "error_message",
            "duration_ms",
            "created_at",
        ]

        read_only_fields = fields