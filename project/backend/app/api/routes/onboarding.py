"""Onboarding and notification preference routes."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_user
from app.core.database import get_db
from app.models.user import NotificationPreference, User
from app.schemas.auth import UserOut, UserUpdate
from app.schemas.preferences import (
    NotificationPreferencesOut,
    NotificationPreferencesUpdate,
    OnboardingCompleteRequest,
)

router = APIRouter(tags=["onboarding"])

ALLOWED_TONES = {"gentle-bell", "soft-chime", "digital-pulse", "classic-alert", "morning-reminder"}


def _get_or_create_prefs(db: Session, user: User) -> NotificationPreference:
    prefs = db.query(NotificationPreference).filter(NotificationPreference.user_id == user.id).first()
    if prefs is None:
        prefs = NotificationPreference(user_id=user.id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


@router.post("/onboarding/complete", response_model=UserOut)
def complete_onboarding(
    payload: OnboardingCompleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.toneId not in ALLOWED_TONES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown notification tone")

    current_user.display_name = payload.displayName.strip()
    current_user.timezone = payload.timezone
    current_user.schedule_preference = payload.schedulePreference or ""
    current_user.has_completed_onboarding = True

    prefs = _get_or_create_prefs(db, current_user)
    prefs.selected_tone_id = payload.toneId
    prefs.sounds_enabled = payload.soundsEnabled
    prefs.browser_notifications_enabled = payload.browserNotificationsEnabled
    prefs.default_reminder_minutes = payload.defaultReminderMinutes

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)


@router.get("/preferences/notifications", response_model=NotificationPreferencesOut)
def get_notification_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return NotificationPreferencesOut.model_validate(_get_or_create_prefs(db, current_user))


@router.put("/preferences/notifications", response_model=NotificationPreferencesOut)
def update_notification_preferences(
    payload: NotificationPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.selectedToneId is not None and payload.selectedToneId not in ALLOWED_TONES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown notification tone")
    prefs = _get_or_create_prefs(db, current_user)
    data = payload.model_dump(exclude_unset=True)
    mapping = {
        "soundsEnabled": "sounds_enabled",
        "selectedToneId": "selected_tone_id",
        "browserNotificationsEnabled": "browser_notifications_enabled",
        "defaultReminderMinutes": "default_reminder_minutes",
    }
    for key, value in data.items():
        setattr(prefs, mapping[key], value)
    db.commit()
    db.refresh(prefs)
    return NotificationPreferencesOut.model_validate(prefs)


@router.put("/users/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.displayName is not None:
        if not payload.displayName.strip():
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Display name cannot be empty")
        current_user.display_name = payload.displayName.strip()
    if payload.timezone is not None:
        current_user.timezone = payload.timezone
    if payload.schedulePreference is not None:
        current_user.schedule_preference = payload.schedulePreference
    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
