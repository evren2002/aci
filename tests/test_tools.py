"""Anahtarsız çalışan araçlar: metin okuması, sınırlar, örnekler ve A/B hesabı."""
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import abtest
import analyze
import app as web
import rules
from fastapi.testclient import TestClient

SAMPLES = json.loads((ROOT / "web/samples.json").read_text(encoding="utf-8"))
COPIES = [(s, key, a) for s in SAMPLES.values() for key, a in s["angles"].items()]
api = TestClient(web.app)


# --- A/B hesabı. Beklenen değerler statsmodels ile ayrıca hesaplandı ---
@pytest.mark.parametrize("p1,p2,alpha,power,expected", [
    (.05, .06, .05, .80, 8158), (.10, .12, .05, .80, 3841), (.02, .024, .05, .80, 21109),
    (.50, .75, .05, .90, 77),  # R power.prop.test belgesindeki örnek
    (.03, .036, .05 / 3, .80, 18559),
])
def test_sample_size_matches_reference(p1, p2, alpha, power, expected):
    assert abtest.sample_size(p1, p2, alpha, power) == expected


def test_plan_days_and_variants():
    two = abtest.plan(.02, .20, 1500, 2)
    assert (two["per_variant"], two["total"], two["days"]) == (21109, 42218, 29)
    four = abtest.plan(.03, .20, 1500, 4)
    assert four["per_variant"] == 18559 and four["total"] == 4 * 18559


@pytest.mark.parametrize("counts,low,high,verdict", [
    ((10000, 480, 10000, 552), .0010690722, .0133309277, "b_better"),
    ((10000, 552, 10000, 480), -.0133309277, -.0010690722, "a_better"),
    ((10000, 200, 10000, 215), -.0024510536, .0054510536, "unclear"),
])
def test_interval_matches_reference(counts, low, high, verdict):
    r = abtest.result(*counts)
    assert (r["low"], r["high"]) == pytest.approx((low, high), abs=1e-9)
    assert r["verdict"] == verdict


def test_small_or_impossible_data():
    assert abtest.result(300, 5, 300, 30)["verdict"] == "too_little"
    assert abtest.result(100, 0, 100, 0)["relative"] is None
    assert api.post("/api/ab/result", json=dict(visitors_a=10, conversions_a=11, visitors_b=10, conversions_b=1)).status_code == 400
    assert api.post("/api/ab/plan", json=dict(baseline=.8, lift=.3, daily=10, variants=2)).status_code == 400
    assert api.post("/api/ab/plan", json=dict(baseline=0, lift=.3, daily=10, variants=2)).status_code == 422


# --- Metin okuması ---
def test_analyze_endpoint_marks_every_place():
    text = "😀 İNDİRİM ve yine indirimli"
    r = api.post("/api/analyze", json={"body": text, "market": "health_tr"}).json()
    hits = r["flags"][0]["hits"]
    assert [text[h["start"]:h["end"]] for h in hits] == ["İNDİRİM", "indirimli"]


@pytest.mark.parametrize("fields,lead", [
    ({"headline": "Neden uyuyamıyorsun?"}, ["curiosity"]), ({"headline": "Fırsatı kaçırma"}, ["loss"]),
    ({"headline": "Yazılı plan, şeffaf süreç"}, ["trust"]), ({"headline": "Senin gibi annelerle birlikte"}, ["belonging"]),
    ({"headline": "Kendi tarzını seç"}, ["status"]), ({"headline": "Mavi kalem"}, []), ({}, []),
])
def test_angle_reading(fields, lead):
    assert analyze.read_angles(fields)["lead"] == lead


def test_headline_counts_double_and_repeats_once():
    s = analyze.read_angles({"headline": "Mahalle fırını", "body": "Mahallenin fırını. Neden?"})["scores"]
    assert s["belonging"] == 2 and s["curiosity"] == 2


def test_landing_match():
    assert analyze.landing_match({"headline": "Taze ekmek", "landing_headline": "Ekmeğin kapında"})["shared"] == ["ekmeğin"]
    assert analyze.landing_match({"headline": "Taze ekmek", "landing_headline": "Hoş geldiniz"})["shared"] == []
    assert analyze.landing_match({"headline": "Fırından taze", "landing_headline": "Fırınımız"})["shared"] == ["fırınımız"]
    assert analyze.landing_match({"headline": "Taze ekmek"}) is None


@pytest.mark.parametrize("text", ["Hayatınızı kolaylaştırın", "%100 pamuk tişört", "Çok geçmeden alışırsın"])
def test_ordinary_phrases_are_not_flagged(text):
    assert rules.check(text, "general") == []


@pytest.mark.parametrize("text,code", [("Geç kalma, çok geç olabilir", "fear"), ("Hayatınızı riske atmayın", "fear"),
                                       ("Uygun fiyatlı implant", "price"), ("Promosyon başladı", "price"), ("%100 çözüm", "guarantee")])
def test_risky_phrases_still_flagged(text, code):
    assert code in {f["code"] for f in rules.check(text, "health_tr")}


# --- Örnekler ---
@pytest.mark.parametrize("sample,key,copy", COPIES)
def test_samples_pass_own_checks(sample, key, copy):
    flags = analyze.analyze(copy, sample["market"])["flags"]
    assert not [f for f in flags if f["level"] == "block"]
    # Tek bilinen uyarı: hasta hikâyesi için belgeli izin gerekir; örneğin risk notu da bunu söyler.
    assert {f["code"] for f in flags} <= ({"testimonial"} if sample["market"] == "health_abroad" else set())
    assert len(copy["headline"]) <= 40 and len(copy["body"]) <= 125


def test_samples_are_complete_and_labelled():
    for s in SAMPLES.values():
        assert list(s["angles"]) == list(analyze.ANGLES)
        assert s["brand"].startswith(("Örnek", "Example"))


def test_page_loads_only_own_files():
    r = api.get("/")
    assert r.status_code == 200 and "default-src 'self'" in r.headers["content-security-policy"]
    assert 'src="http' not in r.text and 'rel="stylesheet" href="http' not in r.text
    for name in ("main.js", "common.js", "editor.js", "angles.js", "planner.js", "style.css", "samples.json", "icon.svg"):
        assert api.get("/static/" + name).status_code == 200
