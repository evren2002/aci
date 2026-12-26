import json
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).parent.parent))
import app as web
import generator
import rules
from fastapi.testclient import TestClient

BODY = {"product": "Mahalle fırınından ekmek aboneliği", "audience": "Çalışan aileler"}
ANGLE = {k: "x" for k in ("headline", "body", "cta", "landing_headline", "why", "risk", "test")}
GOOD = json.dumps({k: ANGLE for k in ("trust", "belonging", "status", "loss", "curiosity")})


def codes(text, market):
    return {f["code"] for f in rules.check(text, market)}


@pytest.mark.parametrize("text,code", [
    ("Bu ay %20 İNDİRİM", "price"), ("İmplant 15.000 TL", "price"), ("Only €900", "price"),
    ("Türkiye'nin en iyi kliniği", "superiority"), ("KESİN SONUÇ", "guarantee"), ("%100 başarı", "guarantee"),
    ("Mutlu hastalarımız anlatıyor", "testimonial"), ("Hemen RANDEVU al", "steering"),
    ("Çekilişe katıl", "incentive"), ("Geç olmadan başla", "fear"), ("KAMPANYA", "price"),
    ("Book your appointment", "steering"),
])
def test_health_tr_catches(text, code):
    assert code in codes(text, "health_tr")


@pytest.mark.parametrize("text", [
    "Diş implantı nasıl yapılır? Adımları öğren.", "Tedaviden önce sorulacak beş soru", "Rehberi oku",
    "Freelance çalışanlar için diş bakımı", "Know each step before you book a flight",
])
def test_health_tr_leaves_information_alone(text):
    assert codes(text, "health_tr") == set()


def test_market_changes_result():
    assert codes("20% off for new patients", "health_abroad") == set()
    assert rules.check("Read our patient stories", "health_abroad")[0]["level"] == "warn"
    assert codes("Bu hafta indirim var", "general") == set()


def test_match_is_original_text():
    assert rules.check("Büyük İNDİRİM", "health_tr")[0]["match"] == "İNDİRİM"


class FakeClient:
    def __init__(self, text=GOOD, stop="end_turn"):
        self.sent = None
        self.beta = SimpleNamespace(messages=self)
        self.reply = SimpleNamespace(stop_reason=stop, content=[SimpleNamespace(type="text", text=text)])

    def create(self, **kw):
        self.sent = kw
        return self.reply


def test_generate_returns_five_angles():
    c = FakeClient()
    out = generator.generate("ürün", "kitle", "health_tr", "tr", client=c)
    assert set(out) == {"trust", "belonging", "status", "loss", "curiosity"}
    assert "Türkiye'de sağlık hizmeti" in c.sent["messages"][0]["content"]


@pytest.mark.parametrize("client", [FakeClient(stop="refusal"), FakeClient(stop="max_tokens"),
                                    FakeClient(stop="schema_enforcement_failed", text=""), FakeClient(text="{}")])
def test_bad_replies_become_clear_errors(client):
    with pytest.raises(generator.GenerationError):
        generator.generate("ürün", "kitle", "general", "tr", client=client)


@pytest.fixture
def api(monkeypatch):
    web._hits.clear()
    monkeypatch.delenv("DEMO_CODE", raising=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    monkeypatch.setattr(generator, "generate", lambda *a: json.loads(GOOD))
    return TestClient(web.app)


def test_generate_endpoint_and_limit(api):
    assert api.post("/api/generate", json=BODY).status_code == 200
    for _ in range(web.HOURLY_LIMIT - 1):
        api.post("/api/generate", json=BODY)
    assert api.post("/api/generate", json=BODY).status_code == 429


def test_guards(api, monkeypatch):
    assert api.post("/api/generate", json={**BODY, "market": "health_abroad"}).status_code == 400
    assert api.post("/api/generate", json={**BODY, "product": "x" * 601}).status_code == 422
    monkeypatch.setenv("DEMO_CODE", "çay")
    assert api.post("/api/generate", json=BODY).status_code == 401
    assert api.post("/api/generate", json=BODY, headers={"X-Demo-Code": "%C3%A7ay"}).status_code == 200
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    assert api.post("/api/generate", json=BODY).status_code == 503


def test_sdk_accepts_request():
    """Gerçek SDK ile isteğin şeklini dener; ağa çıkmaz."""
    import anthropic
    import httpx2
    seen = {}

    def handler(req):
        seen.update(json.loads(req.content), beta=req.headers.get("anthropic-beta"))
        return httpx2.Response(200, json={"id": "msg_1", "type": "message", "role": "assistant",
                                          "model": generator.MODEL, "content": [{"type": "text", "text": GOOD}],
                                          "stop_reason": "end_turn", "stop_sequence": None,
                                          "usage": {"input_tokens": 1, "output_tokens": 1}})
    c = anthropic.Anthropic(api_key="test", http_client=anthropic.DefaultHttpxClient(
        transport=httpx2.MockTransport(handler)))
    assert len(generator.generate("ürün", "kitle", "general", "tr", client=c)) == 5
    assert seen["fallbacks"] == "default" and "server-side-fallback" in seen["beta"]


@pytest.mark.parametrize("path", ["/", "/aci", "/aci/", "/aci/static/main.js", "/aci/api/config", "/api/config"])
def test_opens_at_both_addresses(path):
    response = TestClient(web.app).get(path)
    assert response.status_code == 200
    assert "Content-Security-Policy" in response.headers
