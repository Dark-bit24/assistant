"""User and related models."""
import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base, GUID, TimestampMixin


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", nullable=False)
    schedule_preference: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    has_completed_onboarding: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    notification_preference: Mapped["NotificationPreference | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    data_snapshot: Mapped["UserDataSnapshot | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class NotificationPreference(TimestampMixin, Base):
    __tablename__ = "notification_preferences"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    sounds_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    selected_tone_id: Mapped[str] = mapped_column(String(64), default="gentle-bell", nullable=False)
    browser_notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    default_reminder_minutes: Mapped[int] = mapped_column(Integer, default=10, nullable=False)
    reminder_preferences: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON, Phase 3

    user: Mapped[User] = relationship(back_populates="notification_preference")


class UserDataSnapshot(TimestampMixin, Base):
    __tablename__ = "user_data"

    id: Mapped[uuid.UUID] = mapped_column(GUID(), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        GUID(), ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    payload_json: Mapped[str] = mapped_column(
        Text().with_variant(LONGTEXT, "mysql"), nullable=False, default="{}"
    )

    user: Mapped[User] = relationship(back_populates="data_snapshot")
