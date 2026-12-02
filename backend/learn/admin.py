from django.contrib import admin

from .models import (
    LearningCategory,
    LessonOffer,
    TeacherApplicationAuditEvent,
    TeacherAvailabilityRule,
    TeacherBlockedDate,
    TeacherProfile,
    TeacherQualification,
)

admin.site.register(LearningCategory)
admin.site.register(TeacherProfile)
admin.site.register(TeacherQualification)
admin.site.register(LessonOffer)
admin.site.register(TeacherAvailabilityRule)
admin.site.register(TeacherBlockedDate)
admin.site.register(TeacherApplicationAuditEvent)
