"""Reklam metni okuması: platform sınırları, açı ipuçları, reklam-sayfa uyumu.

Yapay zekâ yoktur. Kelime kalıplarına bakar, anlamı okumaz; aynı metin hep aynı sonucu verir.
"""
import re

import rules

# Her sayının kaynağı README'de. hard: platform fazlasını kabul etmez. Değilse öneridir.
PLATFORMS = {
    "meta": {"name": "Meta akışı", "limits": {
        "headline": {"max": 27, "hard": False}, "body": {"min": 50, "max": 150, "hard": False}}},
    "google": {"name": "Google arama", "limits": {
        "headline": {"max": 30, "hard": True}, "body": {"max": 90, "hard": True}}},
    "tiktok": {"name": "TikTok akışı", "limits": {
        "brand": {"max": 20, "hard": True}, "body": {"max": 100, "hard": False}}},
}

# Açı: fikir, kendine sorulacak soru, risk ve o açıyı ele veren kelime kalıpları (Türkçe, İngilizce)
ANGLES = {
    "trust": {
        "name": "Güven", "idea": "Belirsizliği azaltır: içerik, süreç, belge.",
        "ask": "İddianı hangi somut bilgi kanıtlıyor?", "risk": "Kanıt yoksa boş övgü gibi okunur.",
        "cues": r"\bgüven|\bgaranti|\bşeffaf|\baçıkça|\byazılı|\bbelge|\bsertifika|\bkanıt|\biade|\bmalzeme|\biçeri(?:k|ğ)"
                r"|\badım(?:ı|lar)|\bdene(?:me|yerek)|\bne olduğunu"
                r"|\bwritten\b|\bcertif|\btransparen|\beach step|\bstep by step|\bproof|\brefund|\bguarantee|\btrust|\bthe plan\b"},
    "belonging": {
        "name": "Aidiyet", "idea": "\"Benim gibi insanlar bunu seçiyor\" dedirtir.",
        "ask": "Okuyan bu metinde kendi çevresini görüyor mu?", "risk": "Kitleyi yanlış tarif edersen dışarıda bırakır.",
        "cues": r"\bmahalle|\bsokağı|\bkomşu|\bbirlikte|\bbiz(?:im|e|den)?\b|\baramıza|\btopluluk|\baile(?:n|m|ce|ler)?\b|\bherkes"
                r"|\b(?:senin|sizin) gibi|\byalnız değil|\btek sen değil|\btanıdık"
                r"|\bothers\b|\btogether\b|\bcommunity|\bpeople like you|\bnot the only|\bnot alone|\btheir stories|\bpatient stories"},
    "status": {
        "name": "Statü", "idea": "Kişinin olmak istediği hale seslenir.",
        "ask": "Bu ürünü seçen kişi kendini nasıl görmek istiyor?", "risk": "Abartılırsa uzak ve pahalı görünür.",
        "cues": r"\ben iyi|\bözel\b|\bseçkin|\bayrıcalık|\bpremium|\btarz|\bstil(?:in|i)?\b|\bhak et|\bprofesyonel|\btercih|\bsen seç"
                r"|\bbir adım önde|\bfark yarat|\böne çık|\byakış(?:an|ır)|\bözenli"
                r"|\bthe best\b|\bexclusive|\bstand out|\bstyle\b|\bdeserve|\bfor the ones who|\bin the photo|\bconfident"},
    "loss": {
        "name": "Kayıp", "idea": "Bugünkü durumun gizli maliyetini gösterir.",
        "ask": "Okuyan şu an neyi kaybediyor ve farkında mı?", "risk": "Sahte aciliyete kayarsa güveni aşındırır.",
        "cues": r"\bkaçır|\bkaybe[dt]|\bkayb[ıo]|\bkayıp|\bboşa\b|\bisraf|\bson (?:gün|fırsat|şans|\d+)|\bgeç (?:kal|olmadan)|\btükenmeden|\bbitmeden"
                r"|\bgeri al\b|\bmaliyet|\bbırakma|\bsırası(?:nda)?\b|\bunut(?:ma|ul)"
                r"|\bmiss(?:ing)? out|\blos(?:e|ing)\b|\bwaiting\b|\bcosts? you|\bwast(?:e|ing)|\blast chance|\bskipping|\bstopped doing"},
    "curiosity": {
        "name": "Merak", "idea": "Cevabı tıklayınca öğrenilen dürüst bir soru sorar.",
        "ask": "Sayfa bu sorunun cevabını gerçekten veriyor mu?", "risk": "Cevap zayıfsa tıklayan kandırılmış hisseder.",
        "cues": r"\?|\bneden\b|\bnasıl\b|\bniye\b|\bsırrı?\b|\bcevab|\bcevap|\bkeşfet|\bmerak|\bbiliyor mu|\baslında"
                r"|\bwhy\b|\bhow\b|\bsecret|\bdiscover|\bfind out|\bwhat happens"},
}

FIELDS = ("headline", "body", "cta", "landing_headline")
# Uyum kontrolünde sayılmayan, her metinde geçen kelimeler
COMMON = {"için", "daha", "kadar", "gibi", "olan", "olarak", "şimdi", "hemen", "senin", "sizin", "neden", "nasıl",
          "your", "with", "from", "that", "this", "what", "when", "have", "they"}


def read_angles(fields: dict) -> dict:
    """Kaç farklı ipucu hangi açıyı gösteriyor. Başlıktaki ipucu 2 sayılır, çünkü önce o okunur."""
    hits, scores = [], dict.fromkeys(ANGLES, 0)
    for angle, info in ANGLES.items():
        seen = set()
        for field in ("headline", "body", "cta"):
            for start, end in rules.spans(info["cues"], fields.get(field, "")):
                word = fields[field][start:end]
                hits.append({"angle": angle, "field": field, "start": start, "end": end, "text": word})
                key = rules.lower_tr(word)[:5]  # "mahalle" ile "mahallenin" tek ipucu sayılsın
                if key not in seen:
                    seen.add(key)
                    scores[angle] += 2 if field == "headline" else 1
    top = max(scores.values())
    return {"scores": scores, "lead": [a for a, s in scores.items() if s == top] if top else [], "hits": hits}


def stems(text: str) -> dict:
    """Kaba kök: kelimenin ilk dört harfi. "Ekmeğin" ile "ekmek" ekme'de buluşur."""
    words = re.findall(r"[^\W\d_]{4,}", rules.lower_tr(text))
    return {w[:4]: w for w in words if w not in COMMON}


def landing_match(fields: dict) -> dict | None:
    """Tıklayan kişi reklamdaki sözü sayfanın başlığında buluyor mu?"""
    page = stems(fields.get("landing_headline", ""))
    ad = stems(fields.get("headline", "") + " " + fields.get("body", ""))
    if not page or not ad:
        return None
    return {"shared": [word for stem, word in page.items() if stem in ad]}


def analyze(fields: dict, market: str) -> dict:
    return {"flags": rules.check_fields({f: fields.get(f, "") for f in FIELDS}, market),
            "angles": read_angles(fields), "landing": landing_match(fields)}
