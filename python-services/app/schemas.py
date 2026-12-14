"""Request/response models shared by the endpoints."""

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class SeoRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    keywords: List[str] = Field(default_factory=list)
    seo_description: Optional[str] = Field(default=None, alias="seoDescription")

    model_config = {"populate_by_name": True}


class SeoIssue(BaseModel):
    type: str
    message: str
    severity: Literal["info", "warning", "error"] = "info"


class SeoResponse(BaseModel):
    score: int = Field(..., ge=0, le=100)
    grade: Literal["A", "B", "C", "D", "F"]
    issues: List[SeoIssue]
    suggestions: List[str]
    metrics: Dict[str, float | int | bool]


class SpamRequest(BaseModel):
    content: str = Field(..., min_length=1)
    author: Optional[str] = None
    email: Optional[str] = None


class SpamResponse(BaseModel):
    isSpam: bool
    score: int = Field(..., ge=0, le=100)
    reasons: List[str]


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    endpoints: List[str]
