// Beş açı tablosu: örnekler, yapay zekâ üretimi (anahtar varsa) ve CSV.
import { $, el, post, debounce } from "./common.js";
import { load } from "./editor.js";

const EDIT = ["headline", "body", "cta", "landing_headline"];
let config, samples, current, round = 0;
const listeners = [];
export const onChange = fn => listeners.push(fn);
const changed = () => listeners.forEach(fn => fn(current));

function show(set) {
  current = set;
  $("tag").textContent = set.sample ? "Kurgusal örnek" : "Yapay zekâ üretti";
  $("b-product").textContent = set.product;
  $("b-audience").textContent = set.audience;
  draw();
  check();
  changed();
}

function draw() {
  const cell = (label, cls, ...content) => el("div", { role: "cell", class: cls, "data-label": label }, ...content);
  const head = el("div", { role: "row", class: "row headrow" },
    ...["Açı", "Reklam", "Neden işleyebilir", "Nerede ters teper", "Nasıl test edilir"].map(t => el("div", { role: "columnheader" }, t)));
  $("table").replaceChildren(head, ...Object.entries(current.angles).map(([key, a]) => {
    const name = config.angles[key].name;
    const edit = el("button", { type: "button", class: "small", "aria-label": `${name} metnini düzenle` }, "Düzenle");
    edit.onclick = () => openInEditor(key);
    return el("div", { role: "row", class: "row" },
      el("div", { role: "rowheader", class: "name" }, name),
      cell("Reklam", "copy", el("b", {}, a.headline), el("p", {}, a.body), el("p", { class: "cta" }, a.cta),
        el("p", { class: "fine" }, "Sayfa: " + a.landing_headline), el("p", { class: "state", id: "state-" + key }), edit),
      cell("Neden işleyebilir", "", a.why), cell("Nerede ters teper", "", a.risk), cell("Nasıl test edilir", "", a.test));
  }));
}

// Beş metnin beşi de kural kontrolünden geçer. Yalnızca son isteğin cevabı yazılır.
async function check() {
  const mine = ++round, set = current;
  await Promise.all(Object.keys(set.angles).map(async key => {
    const fields = Object.fromEntries(EDIT.map(f => [f, set.angles[key][f]]));
    let text = "Kontrol çalışmadı", level = "warn";
    try {
      const { flags } = await post("/aci/api/analyze", { ...fields, market: set.market });
      level = flags.some(f => f.level === "block") ? "bad" : flags.length ? "warn" : "ok";
      text = flags.length ? flags.map(f => f.title + (f.level === "block" ? ": bu haliyle yayınlama" : ": dikkat")).join(", ") : "Kontrol: sorunlu ifade bulunmadı";
    } catch { /* metin yukarıda hazır */ }
    if (mine !== round) return;
    $("state-" + key).textContent = text;
    $("state-" + key).className = "state " + level;
  }));
}
const later = debounce(check);

function openInEditor(key) {
  const set = current, name = config.angles[key].name;
  const source = set.sample ? "kurgusal örnek" : "yapay zekâ üretti";
  load({ ...set.angles[key], brand: set.brand, market: set.market },
    `${name} açısı, ${source}. Değişikliklerin beş açı tablosuna da işlenir.`,
    fields => { Object.assign(set.angles[key], fields); if (set === current) { draw(); later(); changed(); } });
  $("dene").scrollIntoView();
  $("headline").focus({ preventScroll: true });
}

function pick(id) {
  const s = samples[id];
  show({ ...structuredClone(s), sample: true });
  $("product").value = s.product; $("audience").value = s.audience;
  $("gen_market").value = s.market; $("language").value = s.language;
}

function downloadCsv() {
  const cols = [...EDIT, "why", "risk", "test"];
  // Baştaki = + - @ Excel'de formül sayılır; önüne ' koyarak metin yapıyoruz.
  const cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
  const rows = [["açı", ...cols], ...Object.entries(current.angles).map(([k, a]) => [config.angles[k].name, ...cols.map(c => a[c])])];
  const a = el("a", { download: "acilar.csv" });
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(cell).join(";")).join("\r\n")], { type: "text/csv" }));
  a.click(); URL.revokeObjectURL(a.href);
}

const status = t => { $("status").textContent = t; };

async function generate(e) {
  e.preventDefault();
  const input = { product: $("product").value.trim(), audience: $("audience").value.trim(), market: $("gen_market").value, language: $("language").value };
  $("go").disabled = true;
  const start = Date.now();
  const tick = () => status(`Beş açı yazılıyor, ${Math.round((Date.now() - start) / 1000)} sn`);
  tick(); const timer = setInterval(tick, 1000);
  try {
    const { angles } = await post("/aci/api/generate", input, { "X-Demo-Code": encodeURIComponent($("code").value) });
    show({ ...input, angles, brand: "", sample: false });
    status("Hazır. Metinleri düzenleyebilirsin.");
  } catch (err) { status(err.message); }
  clearInterval(timer); $("go").disabled = false;
}

export function start(serverConfig, sampleData) {
  config = serverConfig; samples = sampleData;
  $("ai-off").hidden = config.ai;
  $("form").hidden = !config.ai;
  $("codebox").hidden = !config.code_required;
  $("sample").append(...Object.entries(samples).map(([id, s]) => el("option", { value: id }, s.sector)));
  $("sample").onchange = () => pick($("sample").value);
  $("form").onsubmit = generate;
  $("gen_market").onchange = () => { if ($("gen_market").value === "health_abroad") $("language").value = "en"; };
  $("csv").onclick = downloadCsv;
  pick("bakery");
}
