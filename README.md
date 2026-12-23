# Açı

A small workshop for ad copy: paste a text and see which of five persuasion angles it leans on, whether it fits each platform, which phrases are risky, and how long an A/B test would take. Health ads are checked against the Turkish regulation of 12 November 2025. The UI is in Turkish.

Reklam metni yazan çok araç var. Açı, yazılmış metni okur: hangi duyguya yaslanıyor, nerede ters teper, hangi platforma sığmıyor ve işe yaradığını nasıl anlarsın? Bunların hiçbiri için yapay zekâ gerekmez.

## Nasıl çalışır

1. **Metnini dene.** `analyze.py` açı ipuçlarını kelime kalıplarıyla arar (başlıktaki ipucu iki sayılır), `rules.py` riskli ifadeleri işaretler. Aynı metin hep aynı sonucu verir. Önizlemeler ve karakter sayıları yazarken değişir.
2. **Beş açı.** Altı kurgusal ürünün beşer metni yan yana durur; her biri düzenlenebilir ve CSV olarak iner.
3. **Test planı.** `abtest.py` varyant başına gereken ziyaretçiyi, süreyi ve biten testin güven aralığını hesaplar.

İsteğe bağlı: `ANTHROPIC_API_KEY` varsa beş açı bölümünde üretim formu açılır. `generator.py` Claude API'yi bir kez çağırır, cevabın biçimi şemayla sabitlenir. Anahtar yoksa form görünmez ve site bunu açıkça söyler.

## Platform sınırları ve kaynakları

23 Aralık 2026'da resmî sayfalardan bakıldı. Sınır: platform fazlasını kabul etmez. Öneri: fazlası kesilebilir.

| Platform | Alan | Değer | Tür | Kaynak |
|---|---|---|---|---|
| Meta akışı (görsel reklam) | Metin | 50-150 | öneri | [Meta Ads Guide](https://www.facebook.com/business/ads-guide/update/image/facebook-feed/link-clicks) |
| Meta akışı (görsel reklam) | Başlık | 27 | öneri | aynı sayfa |
| Google arama (duyarlı arama ağı reklamı) | Başlık | 30 | sınır | [Google Ads Yardım](https://support.google.com/google-ads/answer/7684791?hl=en) |
| Google arama (duyarlı arama ağı reklamı) | Açıklama | 90 | sınır | aynı sayfa |
| TikTok akışı | Hesap adı | 20 | sınır | [TikTok, auction in-feed](https://ads.tiktok.com/help/article/tiktok-auction-in-feed-ads) |
| TikTok akışı | Metin | 100, en fazla 4 satır | öneri | [TikTok, reservation in-feed](https://ads.tiktok.com/resources/help/article/tiktok-reservation-in-feed-ads-reach-frequency?lang=en) |

TikTok'un açık artırma (auction) sayfası metin için karakter sayısı vermiyor; 100 sayısı rezervasyon reklamlarının sayfasındaki öneridir. `#` ve `@` uyarısı auction sayfasındaki Spark olmayan reklamlar içindir.

## Test hesabı

İki oranı karşılaştıran iki yönlü z testi, %95 güven, %80 güç. İkiden fazla varyantta Bonferroni düzeltmesi. Sonuç kısmında farkın Wald güven aralığı. Testlerdeki beklenen değerler ayrı bir araçla (statsmodels) hesaplandı.

| Dosya | İş |
|---|---|
| `app.py` | FastAPI uçları, saatlik deneme sınırı, demo kodu |
| `analyze.py` | Platform sınırları, açı ipuçları, reklam ve sayfa uyumu |
| `abtest.py` | Örneklem, süre ve güven aralığı |
| `generator.py` | İstem, cevap şeması, API hataları |
| `rules.py` | Riskli ifade ve sağlık reklamı ön kontrolü |
| `web/` | Arayüz (çerçevesiz HTML, CSS, JavaScript); `editor.js`, `angles.js`, `planner.js` üç bölümün karşılığı |
| `web/samples.json` | Elle yazılmış, kurgusal örnekler |

## Çalıştırma

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt uvicorn python-dotenv
cp .env.example .env    # anahtarı .env içine yaz; anahtar yoksa örneklerle açılır
.venv/bin/uvicorn app:app --reload --env-file .env
```

Testler: `.venv/bin/pip install pytest httpx && .venv/bin/python -m pytest`

## Sınırlar

- Kontrol hukuki görüş değildir. Kelime kalıplarına bakar; anlamı okumaz, her sorunu yakalamaz.
- Açı okuması bir sözlüktür, model değildir. İroniyi, bağlamı ve görseli göremez. Örnek metinlerin 30'undan 27'sinde yazılan açıyı tek başına öne çıkarıyor; sözlük ve örnekler birlikte yazıldığı için bu bir doğruluk ölçümü sayılmaz.
- Önizlemeler temsilidir; satır kesme yerleri cihaza göre değişir.
- "Neden işleyebilir" bölümü bir varsayımdır. Hangi açının kazandığını reklam verisi gösterir.
- Saatlik sınır sunucu belleğindedir ve sunucu yenilenince sıfırlanır. Asıl bütçe koruması API hesabındaki harcama limitidir.

Claude Code ile geliştirildi.
