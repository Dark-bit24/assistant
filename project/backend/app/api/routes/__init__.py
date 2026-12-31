"""Aggregated API v1 router."""
from fastapi import APIRouter

from app.api.routes import ai, auth, health, onboarding, sync

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(onboarding.router)
api_router.include_router(sync.router)
api_router.include_router(ai.router)
