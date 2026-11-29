from __future__ import annotations

from app.core.config import Settings
from app.providers.groq import GroqLLMProvider


class GroqService(GroqLLMProvider):
    """Backward-compatible alias for the modular Groq LLM provider."""

    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
