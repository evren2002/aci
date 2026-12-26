// Metin alanı: canlı önizleme, sınırlar, vurgular ve açı okuması.
import { $, el, post, length, debounce } from "./common.js";

const FIELDS = ["headline", "body", "cta", "landing_headline"];
const FIELD_NAMES = { headline: "Başlık", body: "Metin", cta: "Düğme", landing_headline: "Sayfa başlığı", brand: "Marka adı" };
let config, onEdit = null, round = 0;

export const read = () => Object.fromEntries(FIELDS.map(f => [f, $(f).value]));

// Metni alana koyar. save verilirse kullanıcının düzenlemeleri oraya geri yazılır (beş açı tablosu).
export function load({ brand, market, ...fields }, origin, save = null) {
  onEdit = save;
  FIELDS.forEach(f => { $(f).value = fields[f] || ""; });
  $("brand").value = brand || "";
  $("market").value = market;
  $("origin").textContent = origin;
  update();
}

function update() {
  paintLocal();
  FIELDS.forEach(f => highlight(f, [])); // eski vurgular yeni metinde yanlış yere düşmesin
  analyze();
}

const later = debounce(analyze);

async function analyze() {
  const mine = ++round, fields = read(), market = $("market").value;
  try {
    const result = await post("/aci/api/analyze", { ...fields, market });
    if (mine !== round) return; // yalnızca son metnin cevabı yazılır
    $("error").textContent = "";
    paintResult(fields, result);
  } catch {
    if (mine === round) $("error").textContent = "Kontrol çalışmadı. Bağlantını kontrol edip bir harf değiştir ya da sayfayı yenile.";
  }
}

// --- Sunucuya gitmeden yapılanlar: önizleme ve karakter sayısı ---
function paintLocal() {
  const fields = { ...read(), brand: $("brand").value };
  document.querySelectorAll("[data-t]").forEach(n => {
    const f = n.dataset.t;
    n.textContent = fields[f].trim() || FIELD_NAMES[f];
    n.classList.toggle("blank", !fields[f].trim());
  });
  ["headline", "body"].forEach(f => { $("n-" + f).textContent = `${length(fields[f])} karakter`; });
  for (const id in config.platforms) {
    const box = document.querySelector(`#p-${id} .fit`);
    box.replaceChildren(...Object.entries(config.platforms[id].limits).map(([f, l]) => fitLine(f, length(fields[f].trim()), l)));
    if (id === "tiktok" && /[#@]/.test(fields.body)) box.append(el("li", { class: "bad" }, "Metin: standart reklamda # ve @ desteklenmiyor"));
  }
  const notice = config.notices[$("market").value];
  $("notice").hidden = !notice;
  $("notice").textContent = notice || "";
}

function fitLine(field, n, limit) {
  const range = limit.min ? `${limit.min}-${limit.max}` : limit.max;
  const kind = limit.hard ? "sınır" : "öneri";
  let state = "ok", text = "uygun";
  if (!n) { state = "none"; text = "boş"; }
  else if (n > limit.max) { state = limit.hard ? "bad" : "warn"; text = `${n - limit.max} karakter fazla` + (limit.hard ? ", kabul edilmez" : ", kesilebilir"); }
  else if (limit.min && n < limit.min) { state = "warn"; text = "önerilenden kısa"; }
  return el("li", { class: state }, el("b", {}, FIELD_NAMES[field]), ` ${n}/${range} (${kind}): ${text}`);
}

// --- Vurgular: textarea'nın arkasında aynı metnin işaretli kopyası durur ---
function highlight(field, hits) {
  const chars = [...$(field).value]; // sunucu da konumları karakterle sayar
  const cuts = [...new Set([0, chars.length, ...hits.flatMap(h => [h.start, h.end])])].sort((a, b) => a - b);
  const parts = cuts.slice(1).map((end, i) => {
    const start = cuts[i], text = chars.slice(start, end).join("");
    const kinds = new Set(hits.filter(h => h.start <= start && h.end >= end).map(h => h.kind));
    return kinds.size ? el("mark", { class: [...kinds].join(" ") }, text) : text;
  });
  $(field).previousElementSibling.replaceChildren(...parts, "\u200b");
}

function paintResult(fields, { flags, angles, landing }) {
  FIELDS.forEach(f => highlight(f, [
    ...angles.hits.filter(h => h.field === f).map(h => ({ ...h, kind: "cue" })),
    ...flags.flatMap(x => x.hits).filter(h => h.field === f).map(h => ({ ...h, kind: "rule" }))]));
  paintReading(angles);
  paintFindings(fields, flags, landing);
}

function paintReading({ scores, lead, hits }) {
  const names = lead.map(k => config.angles[k].name);
  drawFan(scores, lead);
  if (!lead.length) {
    $("lead").textContent = "Belirgin bir açı yok";
    $("leadnote").textContent = "Listedeki ipuçlarından hiçbiri geçmiyor. Bu, metnin kötü olduğu anlamına gelmez.";
  } else if (lead.length === 1) {
    const a = config.angles[lead[0]];
    $("lead").textContent = `En çok ${names[0]}`;
    $("leadnote").textContent = `${a.idea} Kendine sor: ${a.ask} Risk: ${a.risk}`;
  } else {
    $("lead").textContent = names.join(" ve ") + " başa baş";
    $("leadnote").textContent = "Metin tek bir şey söylemiyor. Birini öne al, ötekini ayrı bir varyantta dene.";
  }
  const keys = Object.keys(scores).filter(k => scores[k]).sort((a, b) => scores[b] - scores[a]);
  $("cues").replaceChildren(...keys.map(k => {
    const words = [...new Set(hits.filter(h => h.angle === k).map(h => h.text.toLocaleLowerCase("tr")))];
    return el("li", {}, el("b", {}, `${config.angles[k].name} ${scores[k]}`), el("span", {}, words.map(w => `"${w}"`).join(", ")));
  }));
}

function finding(level, title, words, message) {
  const marks = words.flatMap(w => [el("mark", { class: "rule" }, w), " "]);
  return el("div", { class: "finding " + level }, el("b", {}, title), el("p", {}, ...marks, message));
}

function paintFindings(fields, flags, landing) {
  const out = flags.map(f => finding(f.level, f.title + (f.level === "block" ? ": bu haliyle yayınlama" : ": dikkat"),
    [...new Set(f.hits.map(h => h.text))], f.message));
  const any = FIELDS.some(f => fields[f].trim());
  if (!flags.length) out.push(finding(any ? "ok" : "none", any ? "Listede sorunlu ifade bulunmadı" : "Henüz metin yok", [],
    any ? "Bu, metnin sorunsuz olduğunu garanti etmez. Yalnızca bilinen kalıplar tarandı." : "Yukarıya bir metin yaz ya da örnek seç."));
  if (landing) out.push(landing.shared.length
    ? finding("ok", "Reklam ve sayfa aynı sözü sürdürüyor", [], `Ortak kelimeler: ${landing.shared.join(", ")}.`)
    : finding("warn", "Reklam ve sayfa farklı konuşuyor: dikkat", [], "Sayfa başlığında reklamdan tek kelime yok. Tıklayan, aradığı sözü bulamayabilir. Eş anlamlı kullandıysan bunu göz ardı et."));
  $("findings").replaceChildren(...out);
}

// --- Yelpaze: iletki üzerinde beş dilim. Dolu kısım, o açının ipucu sayısı ---
const svg = (tag, attrs, text) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (text) node.textContent = text;
  return node;
};
const point = (deg, r) => [340 - r * Math.cos(deg * Math.PI / 180), 350 - r * Math.sin(deg * Math.PI / 180)];
const slice = (i, r) => {
  const [x1, y1] = point(i * 36, r), [x2, y2] = point(i * 36 + 36, r);
  return `M340 350L${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}Z`;
};

function drawFan(scores, lead) {
  const keys = Object.keys(config.angles), scale = Math.max(4, ...Object.values(scores)), parts = [];
  keys.forEach((k, i) => {
    const [x, y] = point(i * 36 + 18, 302);
    parts.push(svg("path", { d: slice(i, 270), class: "slot" }));
    if (scores[k]) parts.push(svg("path", { d: slice(i, 270 * scores[k] / scale), class: lead.includes(k) ? "fill lead" : "fill" }));
    parts.push(svg("text", { x, y: y + 6, "text-anchor": ["end", "middle", "middle", "middle", "start"][i] }, config.angles[k].name));
  });
  for (let d = 0; d <= 180; d += 6) {
    const [x1, y1] = point(d, 270), [x2, y2] = point(d, d % 36 ? 277 : 285);
    parts.push(svg("line", { x1, y1, x2, y2 }));
  }
  $("fan").replaceChildren(...parts);
}

export function start(serverConfig) {
  config = serverConfig;
  FIELDS.forEach(f => { $(f).oninput = () => {
    onEdit?.(read());
    paintLocal(); highlight(f, []); round++; later();
  }; });
  $("brand").oninput = paintLocal;
  $("market").onchange = update;
  // Tek satırlık alanlarda Enter satır eklemesin
  ["headline", "cta", "landing_headline"].forEach(f => { $(f).onkeydown = e => { if (e.key === "Enter") e.preventDefault(); }; });
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText(FIELDS.map(f => $(f).value).join("\n")); $("copy").textContent = "Kopyalandı"; }
    catch { $("copy").textContent = "Kopyalanamadı"; }
    setTimeout(() => { $("copy").textContent = "Metni kopyala"; }, 1500);
  };
}
