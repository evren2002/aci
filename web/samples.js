// Elle yazılmış örnekler. Ekranda her zaman "örnek" olarak işaretlenir.
const SAMPLES = {
  general: {
    product: "Mahalle fırınından haftalık ekmek aboneliği. Ekşi mayalı, sabah 7'ye kadar kapıda. İlk hafta %20 indirimli.",
    audience: "Şehirde yaşayan, sabahları vakti olmayan 28-45 yaş çalışanlar",
    language: "tr",
    angles: {
      trust: { headline: "Ekmeğinde ne olduğunu bil", body: "Un, su, tuz, ekşi maya. Mahalle fırınında pişer, sabah 7'ye kadar kapında olur.", cta: "İçeriğe bak", landing_headline: "Dört malzeme, bir mahalle fırını", why: "Paketli ekmekte içerik belirsiz. Kısa ve kontrol edilebilir bir liste, uzun bir övgüden daha inandırıcı.", risk: "Kitlen içerikle ilgilenmiyorsa bilgi kuru kalır.", test: "Malzeme listesini gösteren görselle fırıncıyı gösteren görseli karşılaştır." },
      belonging: { headline: "Mahalle fırını hâlâ burada", body: "Zincir marketten değil, sokağının fırınından. Ekmeğin her sabah tanıdık bir yerden gelsin.", cta: "Fırınla tanış", landing_headline: "Sokağının fırını, her sabah kapında", why: "Büyük şehirde yaşayan biri küçük aidiyetleri özler. Abonelik, mahalleyle kurulan bir bağa dönüşür.", risk: "Mahalle duygusu olmayan yeni sitelerde karşılık bulmayabilir.", test: "Semt adını kullanan başlıkla genel başlığı karşılaştır." },
      status: { headline: "Sofranı sen seçersin", body: "İyi ekmek tesadüf değil, tercih. Ekşi mayalı ekmeğin, daha gün başlamadan kapında.", cta: "Aboneliği incele", landing_headline: "İyi sofra iyi ekmekle başlar", why: "Ürün, özenli yaşayan biri olma isteğine bağlanır. İnsan ekmekten çok o hali satın alır.", risk: "Fazla süslenirse ürün pahalı ve uzak algılanır.", test: "Hazır sofra fotoğrafıyla tek ekmek fotoğrafını karşılaştır." },
      loss: { headline: "Sabahın 15 dakikası kimin?", body: "Ekmek sırası, park yeri, dönüş yolu. O süreyi geri al; ekmek 7'ye kadar kapında.", cta: "Nasıl işliyor?", landing_headline: "Sabahını fırın sırasında bırakma", why: "Zaten kaybedilen bir şeyi görünür kılar. Kayıp, aynı büyüklükteki kazançtan daha ağır hissedilir.", risk: "Sabah yürüyüşünü seven kitlede ters teper.", test: "Zaman kaybı mesajıyla yorgunluk mesajını karşılaştır." },
      curiosity: { headline: "Ekmek neden iki gün dayanmaz?", body: "Cevap mayada. Ekşi mayanın farkını oku, ilk haftayı %20 indirimle dene.", cta: "Cevabı oku", landing_headline: "Ekmeğin neden çabuk bayatlıyor?", why: "Herkesin yaşadığı ama açıklamasını bilmediği bir durum. Zihin yarım kalan soruyu kapatmak ister.", risk: "Sayfa soruyu gerçekten cevaplamazsa güven kaybedersin.", test: "Soru başlığıyla cevabı doğrudan veren başlığı karşılaştır." }
    }
  },
  health_abroad: {
    product: "Dental implant treatment in Istanbul for patients travelling from abroad. Online first assessment, written treatment plan, 20% off for new patients this winter.",
    audience: "Adults aged 45-65 in Germany and the UK who postponed dental treatment",
    language: "en",
    angles: {
      trust: { headline: "See the plan before you fly", body: "Get a written treatment plan after an online assessment. Know each step before you book a flight.", cta: "See how it works", landing_headline: "Your treatment plan, in writing, before you travel", why: "Yurt dışında tedavide asıl engel belirsizlik. Yazılı plan, 'bize güvenin' demekten daha güçlü bir kanıt.", risk: "Plan sonradan değişirse kurulan güven tersine döner.", test: "Örnek plan görselini ekip fotoğrafıyla karşılaştır." },
      belonging: { headline: "Others put it off for years too", body: "Postponing dental treatment is common. Read patient stories from people who travelled for theirs.", cta: "Read their stories", landing_headline: "You are not the only one who waited", why: "Erteleyen kişi utanır. Yalnız olmadığını görmek ilk adımı kolaylaştırır.", risk: "Belgeli izni olmayan hasta hikâyesi kullanılamaz.", test: "Hikâye başlığıyla 'erteleme normal' mesajını karşılaştır." },
      status: { headline: "Smile in the photo this time", body: "For the ones who always stand at the edge of the picture. Find out which options fit you.", cta: "Explore options", landing_headline: "Back in the middle of the photo", why: "Dişten değil, kişinin geri dönmek istediği halinden konuşur.", risk: "Görünüş baskısı gibi okunursa kitleyi kırar.", test: "Aile fotoğrafı sahnesini iş toplantısı sahnesiyle karşılaştır." },
      loss: { headline: "What does waiting cost you?", body: "Chewing on one side, skipping foods, planning around it. New patients get 20% off this winter.", cta: "Check your options", landing_headline: "The small things you stopped doing", why: "Alışılmış küçük kayıpları görünür yapar; sağlık korkusuna başvurmaz.", risk: "Tıbbi sonuç ima ederse kaygı diline kayar.", test: "Günlük hayat örneklerini indirim mesajıyla karşılaştır." },
      curiosity: { headline: "Why does an implant take months?", body: "It is mostly healing time, not chair time. See what happens between the two visits.", cta: "See the timeline", landing_headline: "What happens between visit one and visit two", why: "Kitlenin gerçekten sorduğu soru. Cevap, seyahat planını da kafada netleştirir.", risk: "Süre kişiye göre değişir; kesin takvim verme.", test: "Soru başlığını zaman çizelgesi görseliyle karşılaştır." }
    }
  }
};
