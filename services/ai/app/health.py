from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter()


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: Literal["garageos-ai"] = "garageos-ai"


@router.get("/health")
def health() -> HealthResponse:
    """Confirms that the AI service is running. The Express API calls this."""
    return HealthResponse()
