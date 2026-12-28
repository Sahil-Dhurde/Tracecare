from __future__ import annotations

import os
from pathlib import Path
from typing import List

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except Exception:
    pass


class Settings:
    APP_NAME: str = "TraceCare API"
    APP_VERSION: str = "1.0.0"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./tracecare.db")
    JWT_SECRET: str = os.getenv("TRACECARE_JWT_SECRET", "change-me-tracecare-dev-secret-2027")
    TOKEN_TTL_MIN: int = int(os.getenv("TRACECARE_TOKEN_TTL_MIN", "60"))
    DPDP_DELETE_RAW_AUDIO: bool = os.getenv("DPDP_DELETE_RAW_AUDIO", "true").lower() == "true"
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-helium").strip()
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "").strip()
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip()

    @property
    def is_postgres(self) -> bool:
        return self.DATABASE_URL.startswith("postgresql")

    @property
    def cors_origins(self) -> List[str]:
        raw = os.getenv(
            "TRACECARE_CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,https://tracecare-tau.vercel.app",
        )
        return [o.strip() for o in raw.split(",") if o.strip()]


settings = Settings()
