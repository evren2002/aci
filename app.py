"""Açı: reklam açısı üretici. Yerelde: uvicorn app:app --reload"""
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

import generator
import rules

WEB = Path(__file__).parent / "web"
HOURLY_LIMIT = 10  # IP başına. Sunucu belleğinde tutulur; asıl bütçe sınırı Console'daki harcama limitidir.
_hits: dict = {}

app = FastAPI(title="Açı", docs_url=None, redoc_url=None, openapi_url=None)

Market = Literal["general", "health_tr", "health_abroad"]


class GenerateIn(BaseModel):
    product: str = Field(min_length=10, max_length=600)
    audience: str = Field(min_length=3, max_length=300)
    market: Market = "general"
    language: Literal["tr", "en"] = "tr"


class CheckIn(BaseModel):
    text: str = Field(max_length=2000)
    market: Market


def ai_enabled() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def limit(ip: str) -> None:
    now = time.time()
    recent = [t for t in _hits.get(ip, []) if now - t < 3600]
    if len(recent) >= HOURLY_LIMIT:
        raise HTTPException(429, "Saatlik deneme hakkın doldu. Sonra tekrar gel.")
    _hits[ip] = recent + [now]


@app.get("/api/config")
def config():
    return {"ai": ai_enabled(), "code_required": bool(os.environ.get("DEMO_CODE")), "notices": rules.NOTICES}


@app.post("/api/check")
def check(body: CheckIn):
    return {"flags": rules.check(body.text, body.market)}


@app.post("/api/generate")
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


@app.get("/")
def home():
    return FileResponse(WEB / "index.html")


app.mount("/static", StaticFiles(directory=WEB), name="static")
