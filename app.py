"""Açı: reklam metni atölyesi. Yerelde: uvicorn app:app --reload"""
import hmac
import os
import time
from pathlib import Path
from typing import Literal
from urllib.parse import unquote

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import abtest
import analyze
import generator
import rules

WEB = Path(__file__).parent / "web"
HOURLY_LIMIT = 10  # IP başına. Sunucu belleğinde tutulur; asıl bütçe sınırı Console'daki harcama limitidir.
_hits: dict = {}

site = FastAPI(title="Açı", docs_url=None, redoc_url=None, openapi_url=None)

Market = Literal["general", "health_tr", "health_abroad"]


class GenerateIn(BaseModel):
    product: str = Field(min_length=10, max_length=600)
    audience: str = Field(min_length=3, max_length=300)
    market: Market = "general"
    language: Literal["tr", "en"] = "tr"


class CheckIn(BaseModel):
    text: str = Field(max_length=2000)
    market: Market


class AnalyzeIn(BaseModel):
    headline: str = Field(default="", max_length=300)
    body: str = Field(default="", max_length=1000)
    cta: str = Field(default="", max_length=100)
    landing_headline: str = Field(default="", max_length=300)
    market: Market = "general"


class PlanIn(BaseModel):
    baseline: float = Field(ge=0.0005, le=0.9)
    lift: float = Field(ge=0.01, le=5)
    daily: int = Field(ge=1, le=100_000_000)
    variants: int = Field(ge=2, le=5)


class ResultIn(BaseModel):
    visitors_a: int = Field(ge=1, le=10**9)
    conversions_a: int = Field(ge=0, le=10**9)
    visitors_b: int = Field(ge=1, le=10**9)
    conversions_b: int = Field(ge=0, le=10**9)


def ai_enabled() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def limit(ip: str) -> None:
    now = time.time()
    recent = [t for t in _hits.get(ip, []) if now - t < 3600]
    if len(recent) >= HOURLY_LIMIT:
        raise HTTPException(429, "Saatlik deneme hakkın doldu. Sonra tekrar gel.")
    _hits[ip] = recent + [now]


@site.get("/api/config")
def config():
    return {"ai": ai_enabled(), "code_required": bool(os.environ.get("DEMO_CODE")), "notices": rules.NOTICES,
            "platforms": analyze.PLATFORMS,
            "angles": {k: {f: a[f] for f in ("name", "idea", "ask", "risk")} for k, a in analyze.ANGLES.items()}}


@site.post("/api/check")
def check(body: CheckIn):
    return {"flags": rules.check(body.text, body.market)}


@site.post("/api/analyze")
def analyze_copy(body: AnalyzeIn):
    return analyze.analyze(body.model_dump(exclude={"market"}), body.market)


@site.post("/api/ab/plan")
def ab_plan(body: PlanIn):
    try:
        return abtest.plan(body.baseline, body.lift, body.daily, body.variants)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@site.post("/api/ab/result")
def ab_result(body: ResultIn):
    try:
        return abtest.result(body.visitors_a, body.conversions_a, body.visitors_b, body.conversions_b)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@site.post("/api/generate")
def generate(body: GenerateIn, request: Request, x_demo_code: str = Header(default="")):
    if not ai_enabled():
        raise HTTPException(503, "Canlı üretim kapalı. Örnek sonuçlara bakabilirsin.")
    code = os.environ.get("DEMO_CODE")
    if code and not hmac.compare_digest(unquote(x_demo_code).encode(), code.encode()):
        raise HTTPException(401, "Demo kodu yanlış.")
    if body.market == rules.HEALTH_ABROAD and body.language == "tr":
        raise HTTPException(400, "Yurt dışı sağlık tanıtımı Türkçe dışında bir dilde olmalı. İngilizce seç.")
    limit(request.headers.get("x-real-ip") or (request.client.host if request.client else "?"))
    try:
        return {"angles": generator.generate(body.product, body.audience, body.market, body.language)}
    except generator.GenerationError as e:
        raise HTTPException(502, str(e)) from e


@site.get("/")
def home():
    return FileResponse(WEB / "index.html")


site.mount("/static", StaticFiles(directory=WEB), name="static")

# Site hem kendi adresinde (/) hem evrendu.vercel.app/aci altında açılır.
# Sayfadaki bağlantılar hep /aci/ ile başlar; iki adreste de aynı dosyaya gider.
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def only_own_files(request: Request, call_next):
    """Tarayıcı yalnızca bu sitenin dosyalarını çalıştırsın: dış betik, izleyici ve yazı tipi yok."""
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none'; base-uri 'none'"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


app.add_api_route("/aci", home, include_in_schema=False)
app.mount("/aci", site)
app.mount("/", site)
