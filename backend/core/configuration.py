"""Backend runtime configuration for CrisisGrid Phase 4."""

from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class BackendSettings:
    app_name: str = "CrisisGrid Decision Intelligence API"
    app_version: str = "1.0.0"
    api_host: str = os.getenv("CRISISGRID_API_HOST", "127.0.0.1")
    api_port: int = int(os.getenv("CRISISGRID_API_PORT", "8000"))
    cors_origins: tuple[str, ...] = (
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*",
    )


SETTINGS = BackendSettings()
