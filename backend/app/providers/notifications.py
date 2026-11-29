from __future__ import annotations

from typing import Any

from app.providers.base import NotificationProvider


class UnconfiguredNotificationProvider(NotificationProvider):
    """Placeholder notification adapter for future alert channels (email, SMS, push)."""

    name = "Notifications"

    @property
    def enabled(self) -> bool:
        return False

    async def send_alert(self, recipient: str, subject: str, body: str) -> dict[str, Any]:
        return {
            "sent": False,
            "provider": self.name,
            "reason": "Notification delivery is not configured on this server.",
        }

