{
  const $ = id => document.getElementById(id);
  const NAMES = { trust: "Güven", belonging: "Aidiyet", status: "Statü", loss: "Kayıp", curiosity: "Merak" };
  const KEYS = Object.keys(NAMES);
  const EDIT = ["headline", "body", "cta", "landing_headline"];
  const LIMITS = { headline: 40, body: 125 };
  let angles, flags = {}, current = "trust", isSample = true, round = 0, config = { notices: {} };

  // --- Yelpaze: beş dilim, her biri bir açı ---
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (text) el.textContent = text;
    return el;
  };
  const point = (deg, r) => [300 - r * Math.cos(deg * Math.PI / 180), 330 - r * Math.sin(deg * Math.PI / 180)];
  KEYS.forEach((key, i) => {
    const [a, b] = [i * 36, i * 36 + 36], [x1, y1] = point(a, 300), [x2, y2] = point(b, 300);
    const [tx, ty] = point(a + 18, 215), [dx, dy] = point(a + 18, 272);
    const g = svg("g", { role: "tab", tabindex: 0, id: "tab-" + key });
    g.append(svg("path", { d: `M300 330L${x1} ${y1}A300 300 0 0 1 ${x2} ${y2}Z` }),
      svg("text", { x: tx, y: ty + 8 }, NAMES[key]), svg("circle", { cx: dx, cy: dy, r: 8, visibility: "hidden" }));
    g.onclick = () => show(key);
    g.onkeydown = e => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(key); }
      if (step) { const next = KEYS[(i + step + 5) % 5]; show(next); $("tab-" + next).focus(); }
    };
    $("fan").append(g);
  });

  function show(key) {
    current = key;
    const a = angles[key];
    $("name").textContent = NAMES[key];
    $("tag").textContent = isSample ? "Elle yazılmış örnek" : "Yapay zekâ üretti, düzenleyebilirsin";
    EDIT.forEach(f => { $(f).value = a[f]; });
    ["why", "risk", "test"].forEach(f => { $(f).textContent = a[f]; });
    paint();
  }

  function paint() {
    for (const f in LIMITS) {
      const n = [...$(f).value].length, el = document.querySelector(`[data-n=${f}]`);
      el.textContent = `${n}/${LIMITS[f]}`;
      el.className = n > LIMITS[f] ? "over" : "";
    }
    KEYS.forEach(k => {
      const blocked = (flags[k] || []).some(f => f.level === "block");
      $("tab-" + k).setAttribute("aria-selected", k === current);
      $("tab-" + k).setAttribute("aria-label", NAMES[k] + (blocked ? ", yayınlama uyarısı var" : ""));
      $("tab-" + k).querySelector("circle").setAttribute("visibility", blocked ? "visible" : "hidden");
    });
    const list = flags[current], box = $("flags");
    box.replaceChildren();
    if (!list) return;
    if (!list.length) {
      const p = document.createElement("div");
      p.className = "ok"; p.textContent = "Kontrol listesinde sorunlu ifade bulunmadı";
      box.append(p);
    }
    list.forEach(f => {
      const d = document.createElement("div"), b = document.createElement("b"), m = document.createElement("mark");
      d.className = "flag " + f.level;
      b.textContent = f.title + (f.level === "block" ? ": yayınlama" : ": dikkat");
      m.textContent = f.match;
      d.append(b, m, " " + f.message);
      box.append(d);
    });
  }

  // --- Kontrol: sadece son isteğin cevabı ekrana yazılır ---
  async function check(keys = KEYS) {
    const mine = ++round, market = $("market").value;
    const notice = config.notices[market];
    $("notice").hidden = !notice;
    $("notice").textContent = notice || "";
    try {
      const results = await Promise.all(keys.map(k => post("/api/check",
        { text: EDIT.map(f => angles[k][f]).join("\n").slice(0, 2000), market })));
      if (mine !== round) return;
      keys.forEach((k, i) => { flags[k] = results[i].flags; });
    } catch { if (mine === round) { flags = {}; status("Kontrol çalışmadı. Sayfayı yenile."); } }
    paint();
  }

  async function post(url, body) {
    const r = await fetch(url, { method: "POST", body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-Demo-Code": encodeURIComponent($("code").value) } });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "İstek kabul edilmedi. Alanları kontrol et.");
    return data;
  }
  const status = t => { $("status").textContent = t; };

  function load(next, sample) {
    angles = structuredClone(next); isSample = sample; flags = {};
    show("trust"); check();
  }
  function example(market) {
    const s = SAMPLES[market];
    $("product").value = s.product; $("audience").value = s.audience;
    $("market").value = market; $("language").value = s.language;
    status(""); load(s.angles, true);
  }

  $("form").onsubmit = async e => {
    e.preventDefault();
    const input = Object.fromEntries(["product", "audience", "market", "language"].map(k => [k, $(k).value.trim()]));
    $("go").disabled = true;
    const start = Date.now();
    const tick = () => status(`Beş açı yazılıyor, ${Math.round((Date.now() - start) / 1000)} sn`);
    tick(); const timer = setInterval(tick, 1000);
    try { load((await post("/api/generate", input)).angles, false); status("Hazır. Metinleri düzenleyebilirsin."); }
    catch (err) { status(err.message); }
    clearInterval(timer); $("go").disabled = !config.ai;
  };
  $("market").onchange = () => {
    if ($("market").value === "health_abroad") $("language").value = "en";
    check();
  };
  let wait;
  EDIT.forEach(f => { $(f).oninput = () => {
    angles[current][f] = $(f).value; paint(); clearTimeout(wait); wait = setTimeout(check, 300);
  }; });
  $("ex1").onclick = () => example("general");
  $("ex2").onclick = () => example("health_abroad");
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText(EDIT.map(f => $(f).value).join("\n")); $("copy").textContent = "Kopyalandı"; }
    catch { $("copy").textContent = "Kopyalanamadı"; }
    setTimeout(() => { $("copy").textContent = "Metni kopyala"; }, 1500);
  };
  $("csv").onclick = () => {
    const cols = [...EDIT, "why", "risk", "test"];
    // Baştaki = + - @ Excel'de formül sayılır; önüne ' koyarak metin yapıyoruz.
    const cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
    const rows = [["açı", ...cols], ...KEYS.map(k => [NAMES[k], ...cols.map(c => angles[k][c])])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(cell).join(";")).join("\r\n")], { type: "text/csv" }));
    a.download = "acilar.csv"; a.click(); URL.revokeObjectURL(a.href);
  };

  fetch("/api/config").then(r => r.json()).then(c => { config = c; }).catch(() => {}).finally(() => {
    $("codebox").hidden = !config.code_required;
    $("go").disabled = !config.ai;
    example("health_abroad");
    if (!config.ai) status("Canlı üretim şu an kapalı. Örnekleri düzenleyip kontrolü deneyebilirsin.");
  });
}
