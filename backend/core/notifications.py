from typing import Any, Optional

from accounts.models import User
from notifications.models import Notification
from notifications.services import notify_user


def notify_division_event(
    *,
    user: User,
    division: str,
    event_category: str,
    title: str,
    body: str = "",
    actor: Optional[User] = None,
    event_type: str = Notification.EventType.SYSTEM,
    extra_metadata: Optional[dict[str, Any]] = None,
) -> Notification:
    """Create a division-aware notification without altering existing Umrah notification flows."""
    metadata = {"division": division, "event_category": event_category}
    if extra_metadata:
        metadata.update(extra_metadata)
    return notify_user(
        user=user,
        actor=actor,
        event_type=event_type,
        title=title,
        body=body,
        metadata=metadata,
    )
