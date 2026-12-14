"""Vercel entrypoint for the FastAPI service.

Vercel's Python runtime looks for an ASGI callable named `app` in a file under
/api, so this module simply re-exports the application. Local development still
runs `uvicorn app.main:app`.
"""

from app.main import app  # noqa: F401
