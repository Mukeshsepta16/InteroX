import os


def internal_key() -> str:
    """Shared secret between backend and AI engine (same value on both sides)."""
    return os.getenv("INTERNAL_API_KEY") or os.getenv("AI_INTERNAL_API_KEY") or "interiox_internal_ai_secret_change_me"
