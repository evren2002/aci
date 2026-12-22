# Açı

One product in, five persuasion angles out: ad copy, landing page headline, the reasoning behind each angle and an A/B test idea. Health ads also go through a rule check based on the Turkish regulation of 12 November 2025.

Reklam metni yazan çok araç var. Açı, metnin yanında o açının **neden** işleyebileceğini, nerede ters tepeceğini ve nasıl test edileceğini de verir.

## Nasıl çalışır

1. Kullanıcı ürünü, kitleyi ve pazarı yazar.
2. `generator.py` Claude API'yi bir kez çağırır. Cevabın biçimi şemayla sabitlenir: beş açı, her birinde yedi alan.
3. `rules.py` metinleri kelime kalıplarıyla kontrol eder. Burada yapay zekâ yoktur; aynı metin hep aynı sonucu verir ve her uyarı bir maddeye dayanır.
4. Kullanıcı metni ekranda düzenler, kontrol yeniden çalışır, beş açı CSV olarak iner.

| Dosya | İş |
|---|---|
| `app.py` | FastAPI uçları, saatlik deneme sınırı, demo kodu |
| `generator.py` | İstem, cevap şeması, API hataları |
| `rules.py` | Sağlık reklamı ön kontrolü |
| `web/` | Arayüz (çerçevesiz HTML, CSS, JavaScript) ve elle yazılmış örnekler |

## Çalıştırma

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt uvicorn python-dotenv
cp .env.example .env    # anahtarı .env içine yaz; anahtar yoksa örneklerle açılır
.venv/bin/uvicorn app:app --reload --env-file .env
```

Testler: `.venv/bin/pip install pytest httpx && .venv/bin/python -m pytest`

## Sınırlar

- Kontrol hukuki görüş değildir. Kelime kalıplarına bakar; anlamı okumaz, her sorunu yakalamaz.
- "Neden işleyebilir" bölümü bir varsayımdır. Hangi açının kazandığını reklam verisi gösterir.
- Saatlik sınır sunucu belleğindedir ve sunucu yenilenince sıfırlanır. Asıl bütçe koruması API hesabındaki harcama limitidir.

Claude Code ile geliştirildi.
