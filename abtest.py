"""A/B testi hesapları: kaç kişi gerekir, sonuç ne söylüyor. Yalnızca standart kütüphane."""
from math import ceil, sqrt
from statistics import NormalDist

ALPHA = 0.05  # %95 güven, iki yönlü
POWER = 0.80  # fark gerçekten varsa yakalama olasılığı
MIN_EVENTS = 10  # bundan az dönüşümde (veya dönüşmeyende) normal yaklaşım güvenilmez
LIFTS = (0.10, 0.15, 0.20, 0.30, 0.50)  # duyarlılık tablosu


def z(p: float) -> float:
    return NormalDist().inv_cdf(p)


def sample_size(p1: float, p2: float, alpha: float = ALPHA, power: float = POWER) -> int:
    """İki oranı karşılaştırmak için varyant başına gereken kişi (iki yönlü z testi)."""
    mean = (p1 + p2) / 2
    root = z(1 - alpha / 2) * sqrt(2 * mean * (1 - mean)) + z(power) * sqrt(p1 * (1 - p1) + p2 * (1 - p2))
    return ceil((root / (p2 - p1)) ** 2)


def plan(baseline: float, lift: float, daily: int, variants: int) -> dict:
    """lift görelidir: 0.02 oran ve 0.20 artış, 0.02 -> 0.024 demektir."""
    target = baseline * (1 + lift)
    if target >= 1:
        raise ValueError("Bu artışla dönüşüm oranı %100'ü geçiyor. Daha küçük bir artış yaz.")
    # Her yeni varyant yanlış alarm şansını artırır; Bonferroni ile eşiği karşılaştırma sayısına bölüyoruz.
    alpha = ALPHA / (variants - 1)

    def row(x: float) -> dict:
        n = sample_size(baseline, baseline * (1 + x), alpha)
        return {"lift": x, "per_variant": n, "total": n * variants, "days": ceil(n * variants / daily)}

    others = [row(x) for x in LIFTS if baseline * (1 + x) < 1]
    return {**row(lift), "target": target, "alpha": alpha, "power": POWER, "table": others}


def result(visitors_a: int, conversions_a: int, visitors_b: int, conversions_b: int) -> dict:
    """B - A farkı ve %95 güven aralığı (Wald, havuzlanmamış varyans)."""
    if conversions_a > visitors_a or conversions_b > visitors_b:
        raise ValueError("Dönüşüm sayısı ziyaretçi sayısından büyük olamaz.")
    a, b = conversions_a / visitors_a, conversions_b / visitors_b
    margin = z(1 - ALPHA / 2) * sqrt(a * (1 - a) / visitors_a + b * (1 - b) / visitors_b)
    low, high = b - a - margin, b - a + margin
    counts = (conversions_a, visitors_a - conversions_a, conversions_b, visitors_b - conversions_b)
    if min(counts) < MIN_EVENTS:
        verdict = "too_little"
    elif low > 0:
        verdict = "b_better"
    elif high < 0:
        verdict = "a_better"
    else:
        verdict = "unclear"
    return {"rate_a": a, "rate_b": b, "diff": b - a, "low": low, "high": high,
            "relative": (b - a) / a if a else None, "verdict": verdict}
