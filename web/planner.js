// A/B testi: hesap sunucuda (abtest.py), burada yalnızca soru sorulur ve cevap yazılır.
import { $, el, post, number, percent, debounce } from "./common.js";
import { onChange } from "./angles.js";

let config, set;
const rounds = {};

function hypothesis() {
  const [a, b] = [$("ha").value, $("hb").value], box = $("hypothesis");
  if (a === b) { box.textContent = "İki farklı açı seç."; return; }
  const [x, y] = [set.angles[a], set.angles[b]];
  box.replaceChildren(el("span", {}, `A: "${x.headline}"`), el("span", {}, `B: "${y.headline}"`),
    el("span", {}, el("b", {}, "Varsayım: "), `Bu kitlede ${config.angles[b].name} açısı, ${config.angles[a].name} açısından daha çok dönüşüm getirir. ${y.why}`));
}

// Form geçerliyse sorar; geç gelen eski cevabı atar.
async function ask(form, out, url, body, draw) {
  const mine = rounds[out] = (rounds[out] || 0) + 1;
  if (!$(form).checkValidity()) { $(out).replaceChildren(el("p", { class: "msg" }, "Kutulardan biri boş ya da sınırların dışında.")); return; }
  let nodes;
  try { nodes = draw(await post(url, body())); }
  catch (err) { nodes = [el("p", { class: "msg" }, err.message)]; }
  if (mine === rounds[out]) $(out).replaceChildren(...nodes);
}

const value = id => Number($(id).value);

const plan = () => ask("plan", "planout", "/aci/api/ab/plan",
  () => ({ baseline: value("baseline") / 100, lift: value("lift") / 100, daily: value("daily"), variants: value("variants") }),
  p => [
    el("p", { class: "answer" }, el("b", {}, number(p.days) + " gün"), ` sürer. Varyant başına ${number(p.per_variant)}, toplam ${number(p.total)} ziyaretçi gerekir.`),
    el("p", {}, `Yakalamak istediğin fark: ${percent(value("baseline") / 100)} yerine ${percent(p.target)}. ${advice(p.days)}`),
    el("table", {}, el("caption", {}, "Daha büyük fark ararsan test kısalır"),
      el("thead", {}, el("tr", {}, ...["Aranan artış", "Varyant başına", "Süre"].map(t => el("th", { scope: "col" }, t)))),
      el("tbody", {}, ...p.table.map(r => el("tr", {}, el("th", { scope: "row" }, percent(r.lift)), el("td", {}, number(r.per_variant)), el("td", {}, number(r.days) + " gün"))))),
  ]);

function advice(days) {
  if (days < 7) return "Hesap bir haftadan kısa çıksa da en az bir tam hafta bekle; hafta içi ve hafta sonu farklı davranır.";
  if (days > 60) return "Bu çok uzun. Daha büyük bir fark ara, varyantı azalt ya da tıklama gibi daha sık olan bir adımı ölç.";
  return "Süreyi tam haftaya yuvarla ve sonuca bakıp erken bitirme.";
}

const VERDICTS = {
  b_better: ["B daha iyi görünüyor", "Aralığın tamamı sıfırın üstünde. Fark işine yetecek kadar büyükse B'ye geç."],
  a_better: ["A daha iyi görünüyor", "Aralığın tamamı sıfırın altında. A'da kal."],
  unclear: ["Henüz karar verme", "Aralık sıfırı içeriyor: B daha iyi de olabilir, daha kötü de. Bu, ikisi aynı demek değildir."],
  too_little: ["Veri çok az", "Her varyantta en az 10 dönüşen ve 10 dönüşmeyen ziyaretçi olmadan bu hesap güvenilir değil."],
};

const result = () => ask("result", "resultout", "/aci/api/ab/result",
  () => ({ visitors_a: value("va"), conversions_a: value("ca"), visitors_b: value("vb"), conversions_b: value("cb") }),
  r => {
    const [title, text] = VERDICTS[r.verdict], points = n => (n > 0 ? "+" : n < 0 ? "-" : "") + number(Math.abs(n) * 100, 2);
    return [
      el("p", { class: "answer" }, el("b", {}, title)),
      el("p", {}, text),
      el("p", {}, `A ${percent(r.rate_a)}, B ${percent(r.rate_b)}. Fark ${points(r.diff)} puan` + (r.relative === null ? "." : `, göreli ${percent(r.relative, 1)}.`)),
      ...(r.verdict === "too_little" ? [] : [interval(r), el("p", {}, `%95 güven aralığı: ${points(r.low)} ile ${points(r.high)} puan arası. Aynı test çok kez yapılsa, bu yöntemle çizilen aralıkların yaklaşık %95'i gerçek farkı içerir.`)]),
      el("p", { class: "fine" }, "Bu okuma, testin planlanan sayıya ulaştığını varsayar. Her gün bakıp ilk iyi günde durmak yanlış alarmı artırır."),
    ];
  });

// Sıfır çizgisi ortada; çubuk güven aralığı, nokta ölçülen fark.
function interval({ low, high, diff }) {
  const reach = Math.max(Math.abs(low), Math.abs(high)) * 1.15 || 1, x = v => 50 + 50 * v / reach;
  const bar = el("i", { class: "range" }), dot = el("i", { class: "dot" });
  bar.style.left = x(low) + "%"; bar.style.width = x(high) - x(low) + "%"; dot.style.left = x(diff) + "%";
  return el("div", { class: "interval", "aria-hidden": "true" }, el("i", { class: "zero" }), bar, dot, el("span", {}, "A daha iyi"), el("span", {}, "B daha iyi"));
}

export function start(serverConfig) {
  config = serverConfig;
  for (const id of ["ha", "hb"]) {
    $(id).append(...Object.entries(config.angles).map(([k, a]) => el("option", { value: k }, a.name)));
    $(id).onchange = hypothesis;
  }
  $("hb").value = "curiosity";
  onChange(s => { set = s; hypothesis(); });
  for (const [form, run] of [["plan", plan], ["result", result]]) {
    $(form).onsubmit = e => e.preventDefault();
    $(form).oninput = debounce(run);
    run();
  }
}
