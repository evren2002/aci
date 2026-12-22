"""Sağlık reklamı ön kontrolü. Yapay zekâ kullanmaz: aynı metin her zaman aynı sonucu verir.

Kaynak: Sağlık Hizmetlerinde Tanıtım ve Bilgilendirme Faaliyetleri Hakkında Yönetmelik
(Resmî Gazete, 12.11.2025, sayı 33075). Hukuki görüş değildir; kelime kalıplarına bakar.
"""
import re

# Pazar seçenekleri
GENERAL, HEALTH_TR, HEALTH_ABROAD = "general", "health_tr", "health_abroad"

# (kural kodu, başlık, kalıp, {pazar: (seviye, açıklama)})
RULES = [
    ("price", "Fiyat, indirim veya kampanya",
     r"\bindirim|\bkampanya|\bfırsat|\btaksit|\bücretsiz|\bbedava|\bdiscount|\b\d+\s?% off|\bspecial offer|\bfree\b"
     r"|\d[\d.,]*\s?(?:tl\b|₺|€|\$|£|euro\b|eur\b|usd\b)|[₺€$£]\s?\d",
     {HEALTH_TR: ("block", "Tanıtımda ücret, indirim, kampanya ve promosyon bilgisi yasak (Md. 5/1-m).")}),
    ("superiority", "Üstünlük iddiası",
     r"\ben (?:iyi|güvenilir|başarılı|kaliteli|gelişmiş|uygun)|\blider(?:i|iyiz)?\b|\b(?:bir|1) numara|\brakipsiz|\beşsiz"
     r"|\bthe best\b|\bleading\b|\bnumber one\b|\b#1\b|\bunmatched",
     {GENERAL: ("warn", "Karşılaştırmalı iddiayı kanıtlayabiliyor olman gerekir."),
      HEALTH_TR: ("block", "Hizmetin diğerlerinden üstün olduğu izlenimi verilemez (Md. 5/1-h)."),
      HEALTH_ABROAD: ("block", "Üstünlük izlenimi yurt dışı tanıtımında da sorunlu (Md. 5/1-h, 8/4).")}),
    ("guarantee", "Kesin sonuç vaadi",
     r"\bgaranti|\bkesin (?:sonuç|çözüm)|%\s?100|\b100\s?%|\bkalıcı çözüm|\bmucize|\b(?:ağrısız|acısız|risksiz)"
     r"|\bguarantee|\bmiracle|\bpermanent solution|\b(?:painless|risk-free)",
     {GENERAL: ("warn", "Kesin vaat, kanıtın yoksa yanıltıcı sayılabilir."),
      HEALTH_TR: ("block", "Sağlıkta kesin sonuç vaadi yanıltıcıdır; hastanın bilgi eksikliğini istismar eder (Md. 5/1-h)."),
      HEALTH_ABROAD: ("block", "Sağlıkta kesin sonuç vaadi yanıltıcıdır (Md. 5/1-h, 8/4).")}),
    ("testimonial", "Hasta yorumu veya teşekkürü",
     r"\bhastalarımız|\bmutlu hasta|\bmemnun|\bteşekkür|\bhasta (?:yorum|hikaye|hikâye)|\btestimonial|\bpatient (?:stor|review)|\bhappy patients|\bour patients",
     {HEALTH_TR: ("block", "Hasta teşekkürü ve memnuniyeti tanıtımda kullanılamaz (Md. 5/1-e)."),
      HEALTH_ABROAD: ("warn", "Yurt dışına yönelik tanıtımda belgeli hasta izni gerekir (Md. 8/1-ç).")}),
    ("steering", "Kuruma yönlendirme",
     r"\brandevu|\bkliniğimiz|\bhastanemiz|\bbize (?:gel|ulaş|katıl)|\bbizi (?:ara|tercih)|\bbook (?:now|(?:your|an?) (?:appointment|visit|consultation|treatment))|\bour clinic",
     {HEALTH_TR: ("block", "İçerik, hastayı belirli bir kişiye veya kuruma yönlendiremez (Md. 5/1-f).")}),
    ("incentive", "Hediye veya çekiliş",
     r"\bhediye|\bçekiliş|\bödül|\bgiveaway|\bgift\b",
     {HEALTH_TR: ("block", "Sağlık hizmeti özendirme, çekiliş ve hediyeyle pazarlanamaz (Md. 5/1-l)."),
      HEALTH_ABROAD: ("block", "Hediye ve çekiliş yasağının yurt dışı tanıtımı için ayrı bir istisnası yok (Md. 5/1-l, 8/4).")}),
    ("fear", "Kaygı uyandıran dil",
     r"\bgeç olmadan|\bçok geç|\bpişman|\bhayatın(?:ı|ız)|\bölüm|\btehlike|\bbefore it.?s too late|\bregret|\bdeadly",
     {GENERAL: ("warn", "Korku dili kısa vadede tıklama getirir, güveni aşındırabilir."),
      HEALTH_TR: ("warn", "Sağlıkta kaygı uyandıran anlatımdan kaçın; görseller için açık yasak var (Md. 7/1-a)."),
      HEALTH_ABROAD: ("warn", "Sağlıkta kaygı uyandıran anlatımdan kaçın (Md. 7/1-a).")}),
]

NOTICES = {
    GENERAL: None,
    HEALTH_TR: "Türkiye'deki hastaya yönelik ücretli, sponsorlu sağlık tanıtımı birkaç dar istisna dışında yasak. "
               "Metin temiz çıksa bile reklam olarak yayınlanamayabilir; bilgilendirme içeriği olarak düşün "
               "(Md. 5/1-i, 5/1-j).",
    HEALTH_ABROAD: "Bu tanıtımı ancak Bakanlıktan sağlık turizmi yetki belgesi alanlar yapabilir. Reklam ayrı bir "
                   "yurt dışı hesabından, Türkçe dışında bir dilde çıkmalı (Md. 8/1-a). Yurt içi hedeflenemez, "
                   "otomatik hedefleme kapatılmalı (Md. 8/1-c). "
                   "Hedef ülkenin kendi kuralları ayrıca geçerlidir.",
}


def lower_tr(text: str) -> str:
    """Harf sayısını değiştirmeden küçültür; "İNDİRİM" -> "indirim".

    I harfi Türkçede ı, İngilizcede i olur; aşağıda iki hali de deniyoruz.
    """
    return "".join("i" if c == "İ" else (c.lower() if len(c.lower()) == 1 else c) for c in text)


def check(text: str, market: str) -> list:
    """Metindeki sorunlu ifadeleri döndürür. Her kalıp en fazla bir kez raporlanır."""
    variants = (lower_tr(text), lower_tr(text.replace("I", "ı")))
    found = []
    for code, title, pattern, levels in RULES:
        if market not in levels:
            continue
        match = next((m for v in variants if (m := re.search(pattern, v))), None)
        if match:
            level, message = levels[market]
            found.append({"code": code, "title": title, "level": level, "message": message,
                          "match": text[match.start():match.end()]})
    return found
