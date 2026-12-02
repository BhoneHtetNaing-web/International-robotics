from django.contrib import admin
from .models import Organization, OrganizationMembership, AIAgent, AgentExecution,AIWorkflow, WorkflowExecution



class MembershipInline(admin.TabularInline):
    model = OrganizationMembership
    extra = 0
    autocomplete_fields = ["user"]


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = [
        "name", "slug", "owner", "status", "is_active", "created_at"
    ]
    list_filter = ["status", "is_active", "created_at"]
    search_fields = ["name", "slug", "owner__username"]
    readonly_fields = ["id", "created_at", "updated_at"]
    inlines = [MembershipInline]


@admin.register(OrganizationMembership)
class OrganizationMembershipAdmin(admin.ModelAdmin):
    list_display = [
        "user", "organization", "role", "is_active", "created_at"
    ]
    list_filter = ["role", "is_active"]
    search_fields = [
        "user__username",
        "organization__name",
    ]


@admin.register(AIAgent)
class AIAgentAdmin(admin.ModelAdmin):
    list_display = [
        "name",
        "organization",
        "provider",
        "model_name",
        "status",
        "created_at",
    ]

    list_filter = [
        "provider",
        "status",
        "created_at",
    ]

    search_fields = [
        "name",
        "organization__name",
        "model_name",
    ]

    readonly_fields = [
        "id",
        "created_at",
        "updated_at",
    ]


@admin.register(AgentExecution)
class AgentExecutionAdmin(admin.ModelAdmin):
    list_display = [
        "agent",
        "executed_by",
        "status",
        "duration_ms",
        "created_at",
    ]

    list_filter = [
        "status",
        "created_at",
    ]

    search_fields = [
        "agent__name",
        "executed_by__username",
    ]

    readonly_fields = [
        field.name
        for field in AgentExecution._meta.fields
    ]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

@admin.register(AIWorkflow)
class AIWorkflowAdmin(admin.ModelAdmin):
    list_display = [
        "name", "organization", "status", "created_by", "updated_at"
    ]
    list_filter = ["status", "created_at"]
    search_fields = ["name", "organization__name"]
    readonly_fields = ["id", "created_at", "updated_at"]


@admin.register(WorkflowExecution)
class WorkflowExecutionAdmin(admin.ModelAdmin):
    list_display = [
        "workflow", "executed_by", "status", "duration_ms", "created_at"
    ]
    list_filter = ["status", "created_at"]
    readonly_fields = [
        field.name for field in WorkflowExecution._meta.fields
    ]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False