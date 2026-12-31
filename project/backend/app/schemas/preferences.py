"""Pydantic schemas for onboarding and notification preferences."""
from pydantic import AliasChoices, BaseModel, Field


class OnboardingCompleteRequest(BaseModel):
    displayName: str = Field(min_length=1, max_length=100)
    timezone: str = Field(max_length=64)
    toneId: str = Field(max_length=64)
    soundsEnabled: bool = True
    browserNotificationsEnabled: bool = False
    defaultReminderMinutes: int = Field(default=10, ge=0, le=10080)
    schedulePreference: str | None = Field(default=None, max_length=32)


class NotificationPreferencesOut(BaseModel):
    soundsEnabled: bool = Field(validation_alias=AliasChoices("soundsEnabled", "sounds_enabled"))
    selectedToneId: str = Field(validation_alias=AliasChoices("selectedToneId", "selected_tone_id"))
    browserNotificationsEnabled: bool = Field(
        validation_alias=AliasChoices("browserNotificationsEnabled", "browser_notifications_enabled")
    )
    defaultReminderMinutes: int = Field(
        validation_alias=AliasChoices("defaultReminderMinutes", "default_reminder_minutes")
    )

    model_config = {"from_attributes": True, "populate_by_name": True}


class NotificationPreferencesUpdate(BaseModel):
    soundsEnabled: bool | None = None
    selectedToneId: str | None = Field(default=None, max_length=64)
    browserNotificationsEnabled: bool | None = None
    defaultReminderMinutes: int | None = Field(default=None, ge=0, le=10080)
