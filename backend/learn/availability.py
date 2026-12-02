from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.db.models import Q
from django.utils import timezone as dj_timezone

from .booking_models import ACTIVE_SLOT_HOLDING_STATUSES, BookingStatus, LessonBooking
from .models import TeacherProfile


def compute_teacher_availability_slots(
    teacher: TeacherProfile,
    *,
    days: int = 7,
    viewer_tz: str = "UTC",
    slot_minutes: int = 60,
    start_date: date = None,
    min_lead_hours: int = 4,
) -> list[dict]:
    try:
        teacher_zone = ZoneInfo(teacher.timezone or "UTC")
    except ZoneInfoNotFoundError:
        teacher_zone = ZoneInfo("UTC")

    try:
        viewer_zone = ZoneInfo(viewer_tz or "UTC")
    except ZoneInfoNotFoundError:
        viewer_zone = ZoneInfo("UTC")

    rules = list(teacher.availability_rules.filter(is_active=True))
    if not rules:
        return []

    now_utc = dj_timezone.now()
    min_lead_utc = now_utc + timedelta(hours=max(0, min_lead_hours))
    base_date = start_date or now_utc.astimezone(teacher_zone).date()
    end_date = base_date + timedelta(days=max(1, min(days, 30)))

    range_start_utc = datetime.combine(base_date, time.min, tzinfo=teacher_zone).astimezone(ZoneInfo("UTC"))
    range_end_utc = datetime.combine(end_date, time.max, tzinfo=teacher_zone).astimezone(ZoneInfo("UTC"))

    active_bookings = list(
        LessonBooking.objects.filter(
            teacher=teacher,
            booking_status__in=ACTIVE_SLOT_HOLDING_STATUSES,
            start_utc__lt=range_end_utc,
            end_utc__gt=range_start_utc,
        )
        .exclude(
            Q(booking_status=BookingStatus.REQUESTED, acceptance_deadline_at__lte=now_utc)
            | Q(booking_status=BookingStatus.ACCEPTED_AWAITING_PAYMENT, payment_deadline_at__lte=now_utc)
        )
        .values_list("start_utc", "end_utc")
    )

    blocks = list(teacher.blocked_dates.filter(date__gte=base_date, date__lt=end_date))
    full_day_blocks = {b.date for b in blocks if b.start_time is None and b.end_time is None}
    partial_blocks = {}
    for b in blocks:
        if b.start_time is not None and b.end_time is not None:
            partial_blocks.setdefault(b.date, []).append((b.start_time, b.end_time))

    slots = []
    step = timedelta(minutes=max(15, min(slot_minutes, 180)))
    cur_date = base_date
    while cur_date < end_date:
        if cur_date not in full_day_blocks:
            dow = cur_date.weekday()
            day_rules = [r for r in rules if r.day_of_week == dow]
            day_partials = partial_blocks.get(cur_date, [])
            for rule in day_rules:
                window_start = datetime.combine(cur_date, rule.start_time, tzinfo=teacher_zone)
                window_end = datetime.combine(cur_date, rule.end_time, tzinfo=teacher_zone)
                cursor = window_start
                while cursor + step <= window_end:
                    slot_end = cursor + step
                    local_start_t = cursor.timetz().replace(tzinfo=None)
                    local_end_t = slot_end.timetz().replace(tzinfo=None)
                    blocked = any(
                        b_start < local_end_t and b_end > local_start_t
                        for b_start, b_end in day_partials
                    )
                    start_utc = cursor.astimezone(ZoneInfo("UTC"))
                    end_utc = slot_end.astimezone(ZoneInfo("UTC"))
                    booking_conflict = any(
                        b_start < end_utc and b_end > start_utc
                        for b_start, b_end in active_bookings
                    )
                    if not blocked and not booking_conflict and start_utc >= min_lead_utc:
                        slots.append(
                            {
                                "start_utc": start_utc.isoformat(),
                                "end_utc": end_utc.isoformat(),
                                "start_viewer": start_utc.astimezone(viewer_zone).isoformat(),
                                "end_viewer": end_utc.astimezone(viewer_zone).isoformat(),
                                "teacher_timezone": str(teacher_zone),
                                "viewer_timezone": str(viewer_zone),
                            }
                        )
                    cursor = slot_end
        cur_date += timedelta(days=1)

    return slots
