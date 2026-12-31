"""Gemini AI proxy routes (token-efficient, structured JSON outputs)."""
import json
from typing import Any

import httpx
from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings

router = APIRouter(prefix="/ai", tags=["ai"])

GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"


class AiGenerateRequest(BaseModel):
    task: str = Field(max_length=64)
    prompt: str = Field(min_length=1, max_length=6000)
    context: dict[str, Any] = Field(default_factory=dict)
    max_output_tokens: int = Field(default=600, ge=64, le=1200)


@router.get("/status")
def ai_status():
    configured = bool(settings.AI_API_KEY and settings.AI_PROVIDER.lower() == "gemini")
    return {
        "configured": configured,
        "provider": settings.AI_PROVIDER if configured else None,
        "model": settings.AI_MODEL if configured else None,
    }


def _system_instruction_for(task: str) -> str:
    base = (
        "You are Cove, a concise personal life-management AI. "
        "Always respond with strict JSON only (no markdown fences). "
    )
    if task == "brain_dump":
        return base + (
            'Schema: {"summary": string, '
            '"events": [{"title": string, "date": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", '
            '"location": string, "category": string, "reminderMinutes": number}], '
            '"tasks": [{"title": string, "dueDate": "YYYY-MM-DD", "dueTime": "HH:MM"|null, '
            '"priority": "low"|"medium"|"high", "category": string, "reminderMinutes": number}]}. '
            "Place events in free slots when possible."
        )
    if task == "study_plan":
        return base + (
            'Schema: {"summary": string, '
            '"events": [{"title": string, "date": "YYYY-MM-DD", "startTime": "HH:MM", "endTime": "HH:MM", '
            '"category": "study", "reminderMinutes": number}]}. '
            "Spread sessions across provided free slots before exam dates."
        )
    if task == "outfit":
        return base + (
            'Schema: {"summary": string, "itemIds": [string], "tip": string}. '
            "Only pick itemIds that exist in context.clothing."
        )
    if task == "workout":
        return base + (
            'Schema: {"summary": string, "name": string, '
            '"exercises": [{"name": string, "sets": number, "reps": number, "durationSec": number, "restSec": number}]}.'
        )
    if task == "triage":
        return base + (
            'Schema: {"summary": string, '
            '"items": [{"id": string, "type": "task"|"event"|"goal"|"note", "title": string, '
            '"dueDate": "YYYY-MM-DD"|null, "startTime": "HH:MM"|null, "priority": "low"|"medium"|"high"}]}.'
        )
    if task == "coaching":
        return base + (
            'Schema: {"summary": string, "highlights": [string], "adjustments": [string]}. '
            "Give realistic, encouraging advice based strictly on the provided stats."
        )
    if task == "daily_inspiration":
        return base + (
            'Schema: {"morningVerse": {"reference": string, "text": string}, '
            '"bedtimeVerse": {"reference": string, "text": string}, '
            '"quote": {"text": string, "author": string}}. '
            "Choose a real morning Bible verse, a real bedtime Bible verse, and a quote from a remarkable "
            "person (e.g. Nikola Tesla, Marcus Aurelius, Seneca, Einstein, Solomon, Augustine, etc.). "
            "Themes: walking with God, inner discipline, mastery of silence, purity/clean living, calm composure, "
            "staying unprovoked and focused regardless of others' judgment. "
            "NEVER repeat any reference or quote listed in context.excludeReferences or context.excludeQuotes."
        )
    return base + 'Schema: {"summary": string}.'


@router.post("/generate")
async def generate(payload: AiGenerateRequest):
    if not settings.AI_API_KEY:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Gemini API key is not configured on the backend.",
        )

    url = GEMINI_ENDPOINT.format(model=settings.AI_MODEL)
    system_prompt = _system_instruction_for(payload.task)
    compact_context = json.dumps(payload.context, separators=(",", ":"))
    user_text = f"Request: {payload.prompt}\nContext: {compact_context}"

    body = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": {
            "temperature": 0.3,
            "maxOutputTokens": payload.max_output_tokens,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, params={"key": settings.AI_API_KEY}, json=body)
    except httpx.RequestError:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "Could not reach Gemini API. Falling back to local assistant.",
        )

    if resp.status_code == 429:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Gemini free-tier quota reached. Try again shortly or use local commands.",
        )
    if resp.status_code >= 400:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "Gemini API returned an error.",
        )

    data = resp.json()
    try:
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
    except (KeyError, IndexError, json.JSONDecodeError):
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "Gemini returned an unexpected response format.",
        )

    return {"task": payload.task, "result": parsed}
