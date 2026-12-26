// Başlangıç: ayarları ve örnekleri al, üç bölümü çalıştır.
import { $ } from "./common.js";
import * as editor from "./editor.js";
import * as angles from "./angles.js";
import * as planner from "./planner.js";

const FICTION = "Hayali bir reklam, üstüne yazabilirsin.";

async function boot() {
  const [config, samples] = await Promise.all(["/aci/api/config", "/aci/static/samples.json"].map(async url => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    return r.json();
  }));
  const drafts = {
    flawed: { brand: "Örnek Fırın", market: "general", headline: "Şehrin en iyi ekmeği burada!",
      body: "%100 lezzet garantisi! Mahallenin fırınından taze ekmek kapında. Son 3 gün, kaçırma! Geç olmadan sen de aramıza katıl.",
      cta: "Hemen al", landing_headline: "Sitemize hoş geldiniz" },
    fixed: { brand: "Örnek Fırın", market: "general", ...samples.bakery.angles.trust },
    clinic: { brand: "Örnek Klinik", market: "health_tr", headline: "En iyi implant kliniği",
      body: "Ağrısız implantta %30 indirim! Mutlu hastalarımızı dinle, geç olmadan randevu al.", cta: "Randevu al", landing_headline: "Kliniğimize hoş geldiniz" },
    empty: { market: "general" },
  };
  editor.start(config);
  planner.start(config);
  angles.start(config, samples);
  document.querySelectorAll("[data-draft]").forEach(b => { b.onclick = () => {
    const empty = b.dataset.draft === "empty";
    editor.load(drafts[b.dataset.draft], empty ? "Kendi metnini yaz." : FICTION);
    if (empty) $("headline").focus();
  }; });
  editor.load(drafts.flawed, FICTION);
}

boot().catch(() => { $("error").textContent = "Sayfa yüklenemedi. Yenileyip tekrar dene."; });
