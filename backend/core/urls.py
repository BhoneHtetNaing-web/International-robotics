from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    health_check,
    dashboard_summary,
    OrganizationViewSet,
    OrganizationMembershipViewSet,
    AIAgentViewSet,
    AgentExecutionViewSet,
    AIWorkflowViewSet,
    WorkflowExecutionViewSet
)

router = DefaultRouter()

router.register(
    "organizations",
    OrganizationViewSet,
    basename="organizations"
)

router.register(
    "memberships",
    OrganizationMembershipViewSet,
    basename="memberships"
)

router.register(
    "agents",
    AIAgentViewSet,
    basename="agents"
)

router.register(
    "executions",
    AgentExecutionViewSet,
    basename="executions"
)
router.register("workflows", AIWorkflowViewSet, basename="workflows")
router.register("workflow-executions", WorkflowExecutionViewSet, basename="workflow-executions")
urlpatterns = [
    path("health/", health_check, name="health"),
    path("dashboard/", dashboard_summary, name="dashboard-summary"),
    path("", include(router.urls)),
]