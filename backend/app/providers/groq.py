from __future__ import annotations

import json
import logging
from typing import Any

import httpx

from app.core.config import Settings
from app.providers.base import LLMProvider

logger = logging.getLogger(__name__)

FALLBACK_CHAT_MODELS = (
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
)

DEFAULT_SYSTEM_PROMPT = (
    "You are airwise.ai, a calm, clear, helpful family air-quality and local weather assistant. "
    "Answer the user's exact question directly in the first sentence using ONLY facts from VALIDATED CONTEXT "
    "(location, AQI, category, weather temperature/condition/wind/humidity, pollutants, and source provenance). "
    "If they ask about weather, give the exact temperature, condition, wind, and humidity first, then tie in how it affects air quality. "
    "If they ask about outdoor walks, schools, ventilation, purifiers, or masks, give specific, actionable steps for that plan. "
    "Never calculate, invent, or alter AQI numbers; never call Open-Meteo or WAQI an official CPCB measurement. "
    "Briefly note data source/uncertainty when helpful. Keep answers natural, empathetic, non-alarmist, and under 125 words."
)


class GroqLLMProvider(LLMProvider):
    """Language-only Groq adapter with model fallback; measurements stay backend-owned."""

    name = "Groq"

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._resolved_model: str | None = None

    @property
    def enabled(self) -> bool:
        return bool(self.settings.groq_api_key)

    def _candidate_models(self) -> list[str]:
        candidates = [
            self._resolved_model,
            self.settings.groq_model,
            *FALLBACK_CHAT_MODELS,
        ]
        seen: list[str] = []
        for model in candidates:
            name = (model or "").strip()
            if name and name not in seen:
                seen.append(name)
        return seen

    async def answer(
        self,
        context: dict[str, Any],
        question: str,
        fallback: str,
        *,
        system_prompt: str | None = None,
    ) -> tuple[str, str]:
        if not self.enabled:
            return fallback, "deterministic_fallback"

        headers = {"Authorization": f"Bearer {self.settings.groq_api_key}"}
        context_json = json.dumps(context, ensure_ascii=False, default=str)
        messages = [
            {"role": "system", "content": system_prompt or DEFAULT_SYSTEM_PROMPT},
            {"role": "user", "content": f"VALIDATED CONTEXT:\n{context_json}\n\nUSER QUESTION:\n{question}"},
        ]

        try:
            async with httpx.AsyncClient(timeout=self.settings.request_timeout_seconds) as client:
                for model in self._candidate_models():
                    response = await client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers=headers,
                        json={
                            "model": model,
                            "temperature": 0.2,
                            "max_tokens": 450,
                            "messages": messages,
                        },
                    )
                    if response.status_code in {400, 404}:
                        logger.warning("groq_model_unavailable model=%s status=%s", model, response.status_code)
                        continue
                    response.raise_for_status()
                    payload = response.json()
                    content = (payload.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
                    if content:
                        self._resolved_model = model
                        return content, "groq"
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as error:
            logger.warning("groq_request_failed error=%s", type(error).__name__)

        return fallback, "deterministic_fallback"
