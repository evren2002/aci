# Açı

Paste an ad and see which feeling it plays on, which words could get you in trouble, whether it fits on Meta, Google and TikTok, and how long an A/B test would take. The interface is in Turkish.

Reklam metni yazan çok araç var. Bu, yazılmış metne bakıyor: hangi duyguya oynuyor, nerede başını ağrıtır, platforma sığıyor mu?

Dene: [evrendu.vercel.app/aci](https://evrendu.vercel.app/aci)

## Nasıl çalışıyor

- **Metin:** Kelimelere bakıyor (`analyze.py`, `rules.py`). Yapay zekâ yok, aynı metne hep aynı cevabı verir.
- **Beş duygu:** Altı hayali ürün, her birine beş ayrı reklam.
- **Test:** Kaç kişi ve kaç gün gerektiğini hesaplıyor, bitince sonucu okuyor (`abtest.py`).
- **Yapay zekâ:** `ANTHROPIC_API_KEY` varsa kendi ürünün için beş reklam yazdırabiliyorsun (`generator.py`). Canlı sitede şu an kapalı.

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
