from django.contrib import admin

from .models import (
    DocumentAccessLog,
    LedgerEntry,
    PrivateDocument,
    ProviderMembership,
    SecurityAuditEvent,
    UserTwoFactorConfig,
    VerificationAuditEvent,
    VerificationSubmission,
    WithdrawalRequest,
)


class ImmutableAdminMixin:
    actions = None

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(LedgerEntry)
class LedgerEntryAdmin(ImmutableAdminMixin, admin.ModelAdmin):
    list_display = ("id", "provider", "division", "order_reference", "entry_type", "balance_bucket", "amount", "currency", "created_at")
    list_filter = ("division", "entry_type", "balance_bucket", "currency")
    search_fields = ("order_reference", "idempotency_key", "provider__email")
    readonly_fields = [f.name for f in LedgerEntry._meta.fields]


@admin.register(SecurityAuditEvent)
class SecurityAuditEventAdmin(ImmutableAdminMixin, admin.ModelAdmin):
    list_display = ("id", "actor", "action", "target_type", "target_id", "ip_address", "created_at")
    list_filter = ("action", "target_type")
    readonly_fields = [f.name for f in SecurityAuditEvent._meta.fields]


@admin.register(VerificationAuditEvent)
class VerificationAuditEventAdmin(ImmutableAdminMixin, admin.ModelAdmin):
    list_display = ("id", "submission", "actor", "from_status", "to_status", "created_at")
    readonly_fields = [f.name for f in VerificationAuditEvent._meta.fields]


@admin.register(DocumentAccessLog)
class DocumentAccessLogAdmin(ImmutableAdminMixin, admin.ModelAdmin):
    list_display = ("id", "document", "actor", "ip_address", "created_at")
    readonly_fields = [f.name for f in DocumentAccessLog._meta.fields]


admin.site.register(ProviderMembership)
admin.site.register(VerificationSubmission)
admin.site.register(PrivateDocument)
admin.site.register(WithdrawalRequest)
admin.site.register(UserTwoFactorConfig)
