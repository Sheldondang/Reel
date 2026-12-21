// Lõi thư viện phong cách (docs/decisions/2026-12-20-html-engine-style-library.md).
// Mọi hàm ở đây tất định: cùng thời gian t và cùng dữ liệu luôn cho cùng một khung. Không Math.random, không đồng hồ.
// Trang dựng nạp file này qua máy chủ của render.mjs ở /__styles/core/core.js.

// ---------- số học và easing ----------
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Tiến độ 0→1 của t trong khoảng [a, b]. */
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const easeOut = x => 1 - Math.pow(1 - x, 3);
export const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const backOut = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export const lerp = (a, b, k) => a + (b - a) * k;

// ---------- ngẫu nhiên có hạt giống ----------
/** Băm chuỗi (FNV-1a) ra số nguyên không dấu: cùng chuỗi luôn cùng số. */
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
/** Bộ sinh số giả ngẫu nhiên (mulberry32) từ một hạt giống: trả hàm () → [0, 1). */
export function seeded(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hash(seed);
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Số ngẫu nhiên tại một chỉ số (không giữ trạng thái), dùng cho hạt, vệt nhiễu theo khung. */
export const noiseAt = (i, salt = 0) => { const r = seeded(hash(`${salt}:${i}`)); return r(); };

// ---------- chọn phong cách ----------
/** Phong cách của tập: `pack` là tên, "auto" hoặc trống. `allowed` là danh sách phong cách khuôn cho phép (không gồm
 * "classic"/"auto"). "auto" chọn theo băm của `seedText` (tên sản phẩm): cùng sản phẩm luôn cùng phong cách.
 * Trống, "classic" hoặc tên không có trong danh sách thì trả "classic" (khuôn vẽ như trước). */
export function resolvePack(pack, allowed, seedText) {
  if (!pack || pack === 'classic' || !allowed.length) return 'classic';
  if (pack === 'auto') return allowed[hash(`${seedText}|style_pack`) % allowed.length];
  return allowed.includes(pack) ? pack : 'classic';
}

// ---------- chữ ----------
export const esc = x => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Chữ gõ dần: bao nhiêu ký tự của `s` đã hiện ở giây t, bắt đầu từ `at`, `cps` ký tự mỗi giây. */
export const typed = (s, t, at, cps = 24) => { const chars = [...String(s ?? '')]; return chars.slice(0, Math.floor(clamp((t - at) * cps, 0, chars.length))).join(''); };
/** Số đếm lên từ `from` tới `to` trong [a, b], làm tròn `decimals` chữ số. */
export const countUp = (to, t, a, b, from = 0, decimals = 0) => {
  const v = lerp(from, to, easeOut(prog(t, a, b)));
  return decimals ? Number(v.toFixed(decimals)) : Math.round(v);
};
/** Năm: số nguyên 4 chữ số trong 1900–2100 và không có đơn vị. Viết liền (2028), không dấu chấm hàng nghìn. Xét theo
 * giá trị đích, không phải số đang đếm, để lúc đếm lên (1941) cũng không có dấu chấm. */
export const isYear = (v, unit = '') => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1900 && n <= 2100 && !String(unit ?? '').trim();
};
/** Số viết kiểu Việt Nam: 1.280 · 1,5; `year` (xem isYear): viết liền, 2028 */
export const fmt = (v, decimals = 0, year = false) => (year ? String(Math.round(Number(v)))
  : Number(v).toLocaleString('vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
// Cỡ chữ lớn nhất (≤ max) để một dòng chữ vừa `width` px, đo bằng đúng font. Phong cách khai báo font của mình (`fonts`)
// để trang nạp trước khi dựng; chỉ nhớ kết quả khi font đã nạp, nên không bao giờ giữ số đo của font dự phòng.
const FIT = new Map();
let measurer = null;
export function fitSize(text, family, weight, max, width, min = 12) {
  const s = String(text ?? ''), key = `${family}|${weight}|${max}|${width}|${s}`;
  if (FIT.has(key)) return FIT.get(key);
  measurer = measurer || document.createElement('canvas').getContext('2d');
  const spec = `${weight} 100px ${family}`;
  measurer.font = spec;
  const w = Math.max(...s.split('\n').map(line => measurer.measureText(line).width), 1);
  const size = Math.max(min, Math.min(max, Math.floor(100 * width / w)));
  if (document.fonts.check(spec, s)) FIT.set(key, size);
  return size;
}
/** Dòng "nhãn ....... giá trị" cho kiểu chữ máy, rộng `width` ký tự. */
export const dotLine = (label, value, width = 26) => {
  const l = [...String(label)], v = [...String(value)];
  const dots = Math.max(2, width - l.length - v.length - 2);
  return `${l.join('')} ${'.'.repeat(dots)} ${v.join('')}`;
};

// ---------- lớp vẽ sẵn ----------
/** Canvas rời vẽ một lần (lớp tĩnh: giấy, sọc quét, viền mờ): không tính lại mỗi khung. */
export function bake(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
/** `n` khung nhiễu xám dựng sẵn bằng hạt giống, lặp theo khung khi dựng (thay cho nhiễu tính mỗi khung). */
export function noiseFrames(n, w, h, seed = 7, lo = 0, hi = 255) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const rnd = seeded(`${seed}:${k}`);
    out.push(bake(w, h, (g) => {
      const d = g.createImageData(w, h);
      for (let i = 0; i < d.data.length; i += 4) { const v = lo + rnd() * (hi - lo); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      g.putImageData(d, 0, 0);
    }));
  }
  return out;
}
/** Viền tối quanh khung, vẽ sẵn. */
export const vignette = (w, h, strength = 0.6, inner = 0.45) => bake(w, h, (g) => {
  const r = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * inner, w / 2, h / 2, Math.hypot(w, h) / 2);
  r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, `rgba(0,0,0,${strength})`); g.fillStyle = r; g.fillRect(0, 0, w, h);
});
/** Sọc quét ngang kiểu màn hình CRT, vẽ sẵn. */
export const scanlines = (w, h, gap = 6, line = 3, alpha = 0.28) => bake(w, h, (g) => {
  g.fillStyle = `rgba(0,0,0,${alpha})`; for (let y = 0; y < h; y += gap) g.fillRect(0, y, w, line);
});

// ---------- ảnh ----------
/** Khung chứa ảnh vừa khít (contain) trong ô w×h: [trái, trên, rộng, cao] tính từ góc ô. */
export const fitBox = (iw, ih, w, h) => { const k = Math.min(w / iw, h / ih), dw = iw * k, dh = ih * k; return [(w - dw) / 2, (h - dh) / 2, dw, dh]; };

// ---------- màu ----------
export const rgbOf = hex => { const n = parseInt(String(hex).slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const rgba = (hex, a) => `rgba(${rgbOf(hex).join(',')},${a})`;

// ---------- nạp ----------
/** Nạp một phong cách: style.js (đối tượng mặc định) và sfx.json của nó. */
export async function loadStyle(base, name) {
  const mod = await import(`${base}/styles/${name}/style.js`);
  const sfx = await (await fetch(`${base}/styles/${name}/sfx.json`)).json();
  return { ...mod.default, name, sfx };
}
/** Font của thư viện (chữ máy JetBrains Mono, OFL), khai báo một lần cho trang. Họ font: "SMono". */
export function installFonts(base) {
  const VI = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB';
  const EXT = 'U+0100-02AF,U+1E00-1EFF';
  // family: [folder, file prefix, weights]; SMono JetBrains Mono, SSerif Lora (chữ có chân), SPixel Tiny5 (chữ điểm ảnh)
  const FAMILIES = { SMono: ['jetbrains-mono', 'jetbrains-mono', [400, 700]], SSerif: ['lora', 'lora', [400, 700]], SPixel: ['tiny5', 'tiny5', [400]] };
  const css = Object.entries(FAMILIES).flatMap(([family, [dir, file, weights]]) => weights.flatMap(w =>
    [['latin', ''], ['latin-ext', EXT], ['vietnamese', VI]].map(([sub, range]) =>
      `@font-face{font-family:${family};font-weight:${w};src:url(${base}/fonts/${dir}/${file}-${sub}-${w}-normal.woff2)${range ? `;unicode-range:${range}` : ''}}`))).join('\n');
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
}
