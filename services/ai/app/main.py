import logging

from fastapi import FastAPI

from app.config import Settings
from app.errors import register_error_handlers
from app.health import router as health_router


def create_app() -> FastAPI:
    settings = Settings()
    logging.basicConfig(
        level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s: %(message)s"
    )

    app = FastAPI(title="GarageOS AI service", version="0.1.0")
    app.include_router(health_router)
    register_error_handlers(app)
    return app


app = create_app()
