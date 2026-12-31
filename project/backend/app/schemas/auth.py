"""Pydantic schemas for auth and users."""
import uuid

from pydantic import AliasChoices, BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=100)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    displayName: str = Field(validation_alias=AliasChoices("displayName", "display_name"))
    timezone: str
    schedulePreference: str = Field(
        default="",
        validation_alias=AliasChoices("schedulePreference", "schedule_preference"),
    )
    hasCompletedOnboarding: bool = Field(
        validation_alias=AliasChoices("hasCompletedOnboarding", "has_completed_onboarding")
    )

    model_config = {"from_attributes": True, "populate_by_name": True}


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class UserUpdate(BaseModel):
    displayName: str | None = Field(default=None, min_length=1, max_length=100)
    timezone: str | None = Field(default=None, max_length=64)
    schedulePreference: str | None = Field(default=None, max_length=32)
