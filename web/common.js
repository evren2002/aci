// Ortak küçük yardımcılar. Kullanıcı metni ekrana hep textContent ile yazılır, HTML olarak asla.
export const $ = id => document.getElementById(id);

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const k in attrs) k === "class" ? node.className = attrs[k] : node.setAttribute(k, attrs[k]);
  node.append(...children);
  return node;
}

export async function post(url, body, headers = {}) {
  const r = await fetch(url, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof data.detail === "string" ? data.detail : "İstek kabul edilmedi. Alanları kontrol et.");
  return data;
}

export const length = text => [...text].length; // emoji tek karakter sayılsın
export const number = (n, digits = 0) => n.toLocaleString("tr-TR", { maximumFractionDigits: digits });
export const percent = (n, digits = 2) => (n < 0 ? "-" : "") + "%" + number(Math.abs(n) * 100, digits);

// Yazma durunca bir kez çalıştırır.
export function debounce(fn, ms = 300) {
  let timer;
  return () => { clearTimeout(timer); timer = setTimeout(fn, ms); };
}
