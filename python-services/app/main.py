"""FastAPI app exposing exactly two features plus a health check.

Deliberately small: SEO analysis and spam scoring. Anything else (image
optimisation, AI writing) was removed rather than left as a stub.
"""

from __future__ import annotations

import os
from typing import Any, Dict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import __version__
from .schemas import HealthResponse, SeoRequest, SeoResponse, SpamRequest, SpamResponse
from .seo_checker import analyze
from .spam_detector import check

app = FastAPI(
    title="CorePress services",
    description="SEO analysis and spam detection for the CorePress CMS.",
    version=__version__,
    docs_url="/docs",
    redoc_url=None,
)

# Only the API needs to call this service. Everything else is browser-facing.
_allowed = [origin.strip() for origin in os.getenv("ALLOWED_ORIGINS", "").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed or ["http://localhost:5000", "http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type"],
)


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="corepress-python-services",
        version=__version__,
        endpoints=["/health", "/seo/analyze", "/spam/check"],
    )


@app.post("/seo/analyze", response_model=SeoResponse)
async def seo_analyze(payload: SeoRequest) -> SeoResponse:
    return analyze(
        title=payload.title,
        content=payload.content,
        keywords=payload.keywords,
        seo_description=payload.seo_description,
    )


@app.post("/spam/check", response_model=SpamResponse)
async def spam_check(payload: SpamRequest) -> SpamResponse:
    return check(content=payload.content, author=payload.author, email=payload.email)


@app.get("/")
async def root() -> Dict[str, Any]:
    return {"service": "corepress-python-services", "version": __version__, "docs": "/docs"}
