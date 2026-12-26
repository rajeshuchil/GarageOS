from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings read from environment variables that start with AI_, such as AI_LOG_LEVEL."""

    model_config = SettingsConfigDict(env_prefix="AI_")

    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
