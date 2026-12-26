// A/B testi: hesap sunucuda (abtest.py), burada yalnızca soru sorulur ve cevap yazılır.
import { $, el, post, number, percent, debounce } from "./common.js";
import { onChange } from "./angles.js";

let config, set;
const rounds = {};

function hypothesis() {
  const [a, b] = [$("ha").value, $("hb").value], box = $("hypothesis");
  if (a === b) { box.textContent = "İki farklı duygu seç."; return; }
  const [x, y] = [set.angles[a], set.angles[b]];
  box.replaceChildren(el("span", {}, `A: "${x.headline}"`), el("span", {}, `B: "${y.headline}"`),
    el("span", {}, el("b", {}, "Tahmin: "), `${config.angles[b].name} daha çok sattırır. ${y.why}`));
}

// Form geçerliyse sorar; geç gelen eski cevabı atar.
async function ask(form, out, url, body, draw) {
  const mine = rounds[out] = (rounds[out] || 0) + 1;
  if (!$(form).checkValidity()) { $(out).replaceChildren(el("p", { class: "msg" }, "Kutulardan biri boş ya da sayı tutmuyor.")); return; }
  let nodes;
  try { nodes = draw(await post(url, body())); }
  catch (err) { nodes = [el("p", { class: "msg" }, err.message)]; }
  if (mine === rounds[out]) $(out).replaceChildren(...nodes);
}

const value = id => Number($(id).value);

const plan = () => ask("plan", "planout", "/aci/api/ab/plan",
  () => ({ baseline: value("baseline") / 100, lift: value("lift") / 100, daily: value("daily"), variants: value("variants") }),
  p => [
    el("p", { class: "answer" }, el("b", {}, number(p.days) + " gün"), ` sürer. Her reklamı ${number(p.per_variant)} kişi görmeli, toplam ${number(p.total)}.`),
    el("p", {}, `Yani ${percent(value("baseline") / 100)} yerine ${percent(p.target)} arıyorsun. ${advice(p.days)}`),
    el("table", {}, el("caption", {}, "Küçük fark aradıkça test uzuyor"),
      el("thead", {}, el("tr", {}, ...["Artış", "Reklam başına kişi", "Süre"].map(t => el("th", { scope: "col" }, t)))),
      el("tbody", {}, ...p.table.map(r => el("tr", {}, el("th", { scope: "row" }, percent(r.lift)), el("td", {}, number(r.per_variant)), el("td", {}, number(r.days) + " gün"))))),
  ]);

function advice(days) {
  if (days < 7) return "Yine de bir tam hafta bekle, hafta sonu insanlar başka davranıyor.";
  if (days > 60) return "Bu kadar beklenmez. Satış yerine tıklamayı ölçersen kısalır.";
  return "Haftaya yuvarla, arada bakıp erken bitirme.";
}

const VERDICTS = {
  b_better: ["B önde", "Bu fark şans eseri çıkmışa benzemiyor. İşine yetecek kadar büyükse B'ye geç."],
  a_better: ["A önde", "B daha kötü gidiyor, A'da kal."],
  unclear: ["Henüz karar verme", "B daha iyi de olabilir, daha kötü de. Eldeki sayı bunu söylemeye yetmiyor."],
  too_little: ["Veri çok az", "İki tarafta da en az 10 alan, 10 almayan olmadan bu hesaba güvenme."],
};

const result = () => ask("result", "resultout", "/aci/api/ab/result",
  () => ({ visitors_a: value("va"), conversions_a: value("ca"), visitors_b: value("vb"), conversions_b: value("cb") }),
  r => {
    const [title, text] = VERDICTS[r.verdict], points = n => (n > 0 ? "+" : n < 0 ? "-" : "") + number(Math.abs(n) * 100, 2);
    return [
      el("p", { class: "answer" }, el("b", {}, title)),
      el("p", {}, text),
      el("p", {}, `A ${percent(r.rate_a)}, B ${percent(r.rate_b)}. Fark ${points(r.diff)} puan` + (r.relative === null ? "." : `, göreli ${percent(r.relative, 1)}.`)),
      ...(r.verdict === "too_little" ? [] : [interval(r), el("p", {}, `%95 güven aralığı ${points(r.low)} ile ${points(r.high)} puan arası.`)]),
      el("p", { class: "fine" }, "Yukarıda çıkan kişi sayısına ulaştıysan geçerli."),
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
