import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

logger = logging.getLogger("garageos.ai")


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"success": False, "error": {"code": code, "message": message}},
    )


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def handle_http_error(_request: Request, error: HTTPException) -> JSONResponse:
        return error_response(error.status_code, "HTTP_ERROR", str(error.detail))

    @app.exception_handler(RequestValidationError)
    async def handle_invalid_input(_request: Request, _error: RequestValidationError):
        return error_response(422, "VALIDATION_ERROR", "Some of the submitted data is invalid.")

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
        # The full error goes only to the server log, never to the caller.
        logger.error("Unexpected error on %s", request.url.path, exc_info=error)
        return error_response(500, "INTERNAL_ERROR", "Something went wrong.")
