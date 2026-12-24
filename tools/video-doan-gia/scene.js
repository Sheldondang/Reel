// Trang dựng của khuôn "Đoán giá linh kiện": window.render(t) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên), render.mjs
// chụp lại. Món đứng trên bục, ba lựa chọn hiện theo lời đọc, đếm ngược 3-2-1, rồi số giá quay và dừng; cuối cùng là bảng đáp án.
// Ảnh nền trong nổi thẳng trên sân khấu; ít chuyển động, chỉ quạt (`fans`) quay. Dữ liệu: schema.json. Cảnh và tiếng: config.js.
import { COUNT, ROLL, cues, optionAt, scenesOf } from './config.js';

const DATA = await (await fetch('/__data.json')).json();
const esc = (v) => String(v).normalize('NFC').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.') + 'đ';
/** Lựa chọn viết gọn: 17 TRIỆU, 1,2 TRIỆU, 800 NGHÌN. */
const short = (n) => (n >= 1e6 ? `${String(+(n / 1e6).toFixed(2)).replace('.', ',')} TRIỆU` : `${String(+(n / 1e3).toFixed(1)).replace('.', ',')} NGHÌN`);
const scenes = scenesOf(DATA), items = scenes.filter((s) => s.item), N = items.length;
let total = 0;
for (const s of scenes) { s.t0 = total; total += s.d; }
window.TOTAL = +total.toFixed(3);
window.SCENES = scenes.map((s) => ({ key: s.id, start: +s.t0.toFixed(3), dur: +s.d.toFixed(3) }));
window.CUES = cues(scenes);
window.VOICE_AT = Object.assign({}, ...scenes.map((s) => Object.fromEntries(Object.entries(s.voice).map(([k, at]) => [k, +(s.t0 + at).toFixed(3)]))));

// ---------- chuyển động: hàm thuần của thời gian ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out = (u) => 1 - (1 - cl(u)) ** 3;
const back = (u) => { u = cl(u); return 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2; };
const FADE = 0.25; // cảnh đổi bằng cách mờ chồng, không trượt
/** Nảy ra: từ nhỏ về đúng cỡ, quá đà một chút. */
function pop(e, u) { e.style.opacity = cl(u / 0.12); e.style.transform = `scale(${0.6 + 0.4 * back(u / 0.35)})`; }

// ---------- dựng khung một lần ----------
const pen = document.createElement('canvas').getContext('2d');
await Promise.all([['400', 'Bungee'], ['400', 'Anton'], ['700', 'Be Vietnam Pro'], ['800', 'Be Vietnam Pro']].map(([w, f]) => document.fonts.load(`${w} 40px "${f}"`, 'Aăđ₫ệ')));
/** Cỡ chữ lớn nhất, tối đa px, để chữ nằm gọn trong `room`. */
function fit(text, px, room, font = 'Be Vietnam Pro', weight = 800) {
  pen.font = `${weight} 100px "${font}"`;
  return Math.floor(Math.min(px, (room * 100) / (pen.measureText(String(text).normalize('NFC')).width + 1)));
}
const DISC = 720; // cạnh của đĩa quạt đã nắn thẳng
const LETTERS = ['A', 'B', 'C'];
const W = document.getElementById('w');
const picHtml = (it) => `<div class="a pic"><img src="${esc(it.image)}" alt="">${(it.fans || []).map(() => `<canvas class="fan" width="${DISC}" height="${DISC}"></canvas>`).join('')}</div>`;
/** Số giá: mỗi chữ số là một cột quay mười mấy số rồi dừng ở số thật. */
const REEL = 12;
const plateHtml = (price) => {
  const text = money(price), size = fit(text, 126, 760, 'Anton', 400);
  pen.font = `400 ${size}px Anton`;
  const digit = Math.max(...[...'0123456789'].map((d) => pen.measureText(d).width));
  return `<div class="a plate" style="font-size:${size}px">${[...text].map((ch, i) => (/\d/.test(ch)
    ? `<i style="width:${digit}px" data-reel="${i}">${Array.from({ length: REEL }, (_, k) => `<span>${k === REEL - 1 ? ch : (+ch + 3 + k * 7 + i * 3) % 10}</span>`).join('')}</i>` : `<i><span>${ch}</span></i>`)).join('')}</div>`;
};
const itemHtml = ({ item: it }) => `<div class="a sc item"><div class="a name c" style="font-size:${fit(it.name, 76, 980)}px">${esc(it.name)}</div><div class="a hint c">${esc(it.hint)}</div>
${picHtml(it)}<div class="a count c"></div>${plateHtml(it.price)}${it.choices.map((c, n) => `<div class="a opt" style="left:${70 + n * 320}px"><b>${LETTERS[n]}</b><span style="font-size:${fit(short(c), 54, 272)}px">${short(c)}</span></div>`).join('')}</div>`;
const RH = Math.min(230, 900 / N), rowHtml = (s, i) => {
  const it = s.item, h = RH - 20, w = Math.min(200, (h - 20) * 1.4), top = 350 + (900 - RH * N) / 2 + i * RH;
  return `<div class="a row" style="top:${top}px;height:${h}px"><img src="${esc(it.image)}" alt="" style="width:${w}px;top:${(h - w / 1.4) / 2}px"><div class="a rn" style="top:${h / 2 - 72}px;font-size:${fit(it.name, 44, 560)}px">${esc(it.name)}</div><div class="a rp" style="top:${h / 2 - 20}px">${money(it.price)}</div><div class="a rk" style="top:${(h - 112) / 2}px">${LETTERS[s.answer]}</div></div>`;
};
const rule = `${N} MÓN · A, B HAY C?`;
W.innerHTML = `<div class="a beam" style="left:-90px;transform:rotate(-14deg)"></div><div class="a beam" style="left:610px;transform:rotate(14deg)"></div><div class="a stage"></div>
<div class="a ser c"></div>
<div class="a sc" id="hook"><div class="a t1 c" style="font-size:${fit('ĐOÁN GIÁ', 176, 980, 'Bungee', 400)}px">ĐOÁN GIÁ</div>${picHtml(items[0].item)}<div class="a plate" id="secret"><i><span>?.???.???đ</span></i></div><div class="a rule c" style="font-size:${fit(rule, 82, 860)}px">${rule}</div></div>
${items.map(itemHtml).join('')}
<div class="a sc" id="end"><div class="a e1 c" style="font-size:${fit(DATA.end.question, 116, 980, 'Bungee', 400)}px">${esc(DATA.end.question)}</div>${items.map(rowHtml).join('')}</div>
<div class="a cap" style="white-space:normal"><b></b></div>`;
const $ = (q, from = W) => from.querySelector(q), $$ = (q, from = W) => [...from.querySelectorAll(q)];
const E = { ser: $('.ser'), stage: $('.stage'), rows: $$('.row'), cap: $('.cap b'), secret: $('#secret') };
const parts = $$('.item').map((g) => ({ count: $('.count', g), plate: $('.plate', g), reels: $$('[data-reel]', g), opts: $$('.opt', g) }));
const sections = [$('#hook'), ...$$('.item'), $('#end')];
await Promise.all([...document.images].filter((i) => i.getAttribute('src')).map((i) => i.decode()));
if (DATA.brand_logo) { const logo = document.getElementById('logo'); logo.src = DATA.brand_logo; await logo.decode(); logo.style.display = 'block'; }

// ---------- quạt quay ngay trên ảnh ----------
const TURN = -420, SMEAR = 14, COPIES = 7; // độ mỗi giây (quạt PC nhìn từ mặt trước quay ngược chiều kim đồng hồ), độ nhoè của một khung
/** `fan` là vòng cánh quạt trên ảnh: tâm x, y và w, h (% của ảnh), nghiêng `tilt` độ, trục quạt ở hub_x, hub_y (bỏ trống: giữa vòng).
 * Nắn vòng đó thành hình tròn theo đúng phối cảnh một lần, rồi mỗi khung xoay hình tròn và đặt lại lên ảnh. */
function spinner(img, canvas, fan) {
  const iw = img.naturalWidth, ih = img.naturalHeight, turn = ((fan.tilt || 0) * Math.PI) / 180;
  const a = (fan.w / 200) * iw, b = (fan.h / 200) * ih, x = (fan.x / 100) * iw, y = (fan.y / 100) * ih, c = Math.cos(turn), s = Math.sin(turn);
  const dx = ((fan.hub_x ?? fan.x) / 100) * iw - x, dy = ((fan.hub_y ?? fan.y) / 100) * ih - y;
  const p = [(c * dx + s * dy) / a, (c * dy - s * dx) / b], q = p[0] ** 2 + p[1] ** 2;
  if (q > 0.5) return null; // trục nằm sát mép vòng: số nhập sai, để ảnh đứng yên
  // phép chiếu giữ nguyên hình tròn đơn vị và đưa tâm tới trục quạt, rồi tới vòng elip trên ảnh
  const g = 1 / Math.sqrt(1 - q), k = q ? (g - 1) / q : 0;
  const B = [[1 + k * p[0] ** 2, k * p[0] * p[1], g * p[0]], [k * p[0] * p[1], 1 + k * p[1] ** 2, g * p[1]], [g * p[0], g * p[1], g]];
  const A = [[a * c, -b * s, x], [a * s, b * c, y], [0, 0, 1]];
  const H = A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
  const from = new OffscreenCanvas(iw, ih).getContext('2d'); from.drawImage(img, 0, 0);
  const src = from.getImageData(0, 0, iw, ih).data, disc = new OffscreenCanvas(DISC, DISC), to = disc.getContext('2d'), made = to.createImageData(DISC, DISC), R = DISC / 2;
  for (let v = 0; v < DISC; v++) for (let u = 0; u < DISC; u++) {
    const X = (u + 0.5 - R) / R, Y = (v + 0.5 - R) / R, d = Math.hypot(X, Y);
    if (d > 1) continue;
    const w = H[2][0] * X + H[2][1] * Y + H[2][2], sx = cl((H[0][0] * X + H[0][1] * Y + H[0][2]) / w, 0, iw - 1.01), sy = cl((H[1][0] * X + H[1][1] * Y + H[1][2]) / w, 0, ih - 1.01);
    const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0, i = (y0 * iw + x0) * 4, o = (v * DISC + u) * 4;
    for (let ch = 0; ch < 4; ch++) made.data[o + ch] = (src[i + ch] * (1 - fx) + src[i + 4 + ch] * fx) * (1 - fy) + (src[i + iw * 4 + ch] * (1 - fx) + src[i + iw * 4 + 4 + ch] * fx) * fy;
    made.data[o + 3] *= cl((1 - d) / 0.025);
  }
  to.putImageData(made, 0, 0);
  // đĩa DISC×DISC trên trang → hình tròn đơn vị → ảnh gốc → ảnh đang hiện
  const z = img.clientWidth / iw, M = H.map((r, i) => { const f = i < 2 ? z : 1; return [(r[0] / R) * f, (r[1] / R) * f, (r[2] - r[0] - r[1]) * f]; });
  canvas.style.transform = `matrix3d(${[M[0][0], M[1][0], 0, M[2][0], M[0][1], M[1][1], 0, M[2][1], 0, 0, 1, 0, M[0][2], M[1][2], 0, M[2][2]].join()})`;
  const pen2 = canvas.getContext('2d');
  return (t) => {
    pen2.setTransform(1, 0, 0, 1, 0, 0); pen2.clearRect(0, 0, DISC, DISC);
    for (let n = 0; n < COPIES; n++) {
      pen2.globalAlpha = 1 / (n + 1);
      pen2.setTransform(1, 0, 0, 1, R, R); pen2.rotate(((TURN * t - (SMEAR * n) / COPIES) * Math.PI) / 180);
      pen2.drawImage(disc, -R, -R);
    }
  };
}
/** Quạt của món trong mỗi cảnh (cảnh mở đầu dùng món thứ nhất). */
const fans = sections.map((g, i) => (g.id === 'end' ? [] : (items[Math.max(0, i - 1)].item.fans || []).map((fan, n) => spinner($('.pic img', g), $$('.fan', g)[n], fan)).filter(Boolean)));

// ---------- vẽ khung tại giây t ----------
const ASK = 'Chọn A, B hay C? Bình luận trước khi hết giờ';
function captionAt(s, u) {
  if (!s.item) return DATA[s.id].caption;
  return u < s.choices ? s.item.caption : u < s.reveal ? ASK : u < s.reveal + ROLL ? 'Mở giá!' : s.item.reveal.caption;
}
function drawItem(s, p, u) {
  p.opts.forEach((o, n) => {
    pop(o, u - optionAt(s, n));
    const k = cl((u - s.reveal - ROLL) / 0.25), right = n === s.answer;
    if (k > 0) o.style.opacity = right ? 1 : 1 - 0.7 * k;
    o.style.background = right && k > 0 ? '#19c37d' : '#fff';
    $('b', o).style.color = right && k > 0 ? '#fff' : '#8b3dff';
    o.style.color = right && k > 0 ? '#fff' : '#260a5e';
  });
  const c = (u - s.count) / (COUNT / 3), n = Math.floor(c);
  p.count.style.opacity = c >= 0 && c < 3 ? 1 : 0;
  if (c >= 0 && c < 3) { p.count.textContent = 3 - n; p.count.style.transform = `scale(${1.18 - 0.18 * out((c - n) / 0.3)})`; }
  const r = u - s.reveal;
  p.plate.style.opacity = cl(r / 0.1);
  p.reels.forEach((reel, i) => {
    const at = out(r / (ROLL * (0.6 + (0.4 * (i + 1)) / p.reels.length))) * (REEL - 1);
    for (const span of reel.children) span.style.transform = `translateY(${-154 * at}px)`;
  });
}
window.render = (t) => {
  t = cl(t, 0, total);
  const n = scenes.findLastIndex((s) => t >= s.t0), s = scenes[n], u = t - s.t0, k = n ? cl(u / FADE) : 1;
  sections.forEach((g, i) => { const o = i === n ? k : i === n - 1 ? 1 - k : 0; g.style.opacity = o; g.style.visibility = o ? 'visible' : 'hidden'; if (o) fans[i].forEach((spin) => spin(t)); });
  scenes.forEach((x, i) => { if (x.item && (i === n || i === n - 1)) drawItem(x, parts[i - 1], t - x.t0); });
  const last = s.id === 'end';
  E.stage.style.opacity = last ? 1 - k : 1;
  E.ser.textContent = s.item ? `MÓN ${n}/${N}` : `${last ? 'ĐÁP ÁN' : 'LINH KIỆN'} #${String(DATA.episode).padStart(2, '0')}`;
  if (last) E.rows.forEach((r, i) => { r.style.opacity = out((u - 0.2 - i * 0.2) / 0.3); });
  const text = captionAt(s, u).normalize('NFC');
  if (E.cap.textContent !== text) E.cap.textContent = text;
};

// ---------- kiểm bố cục cho render.mjs: chữ ra khỏi khung, chữ chồng nhau, phông thiếu ký tự ----------
const SAFE = [24, 1056], CAPTION_LINES = 2;
window.checkLayout = async () => {
  const bad = [], range = document.createRange();
  const boxes = (node) => { range.selectNodeContents(node); return [...range.getClientRects()].filter((r) => r.width); };
  for (const s of scenes) {
    render(s.t0 + s.d - 0.05);
    const say = (issue, text) => bad.push({ scene: s.id, level: 'blocking', issue, text });
    for (const e of W.querySelectorAll('*')) {
      const nodes = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      const cs = getComputedStyle(e);
      if (!nodes.length || cs.visibility === 'hidden' || e.closest('[data-reel]')) continue;
      const text = nodes.map((n) => n.textContent).join('').trim(), right = e.closest('.row') && !e.matches('.rk') ? 870 : SAFE[1];
      if (nodes.some((n) => boxes(n).some((r) => r.left < SAFE[0] || r.right > right))) say('Chữ tràn khung', text);
      const family = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const wide = (ch, other) => { pen.font = `${cs.fontWeight} 40px "${family}", ${other}`; return pen.measureText(ch).width; };
      await document.fonts.load(`${cs.fontWeight} 40px "${family}"`, text);
      const miss = [...new Set([...text])].filter((ch) => ch.trim() && Math.abs(wide(ch, 'monospace') - wide(ch, 'serif')) > 0.01);
      if (miss.length) say('Phông thiếu ký tự ' + miss.join(' '), text);
    }
    if (E.cap.parentElement.offsetHeight > CAPTION_LINES * 48 * 1.56 + 4) say('Phụ đề quá 2 dòng', E.cap.textContent);
  }
  render(0);
  return bad;
};
render(0);
window.ready = true;
