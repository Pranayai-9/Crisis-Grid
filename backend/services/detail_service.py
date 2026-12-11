"""Run the original detailed Varuna algorithms with their native graph and SKU identities."""

import json
import logging
import subprocess
from typing import Literal

from fastapi import HTTPException

from backend.ml.config import PROJECT_ROOT


def evaluate_detail(
    operation: Literal["dradi", "tactical", "routes", "step"], payload: dict
) -> dict:
    try:
        run = subprocess.run(
            ["node", "--import", "tsx", "backend/varuna/worker.ts", operation],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            encoding="utf-8",
            cwd=PROJECT_ROOT,
            timeout=20,
            check=True,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        logging.getLogger(__name__).error(
            "Varuna %s failed: %s", operation, getattr(exc, "stderr", exc)
        )
        raise HTTPException(
            503, "Varuna detail service unavailable. Check Node and npm dependencies."
        ) from exc
    return json.loads(run.stdout)
