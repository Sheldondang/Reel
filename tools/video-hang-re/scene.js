// Trang dựng của khuôn "Hàng rẻ có dùng được không": window.render(t) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên),
// render.mjs chụp lại. Món đặt trên bàn kiểm, ảnh nền trong nổi thẳng trên nền vàng; bảng dưới hiện dần từng mục kèm dấu ✓/✕ đúng
// lúc đọc, cuối cùng là dấu lớn. Cố ý ít chuyển động để người xem nhìn món. Dữ liệu: schema.json. Cảnh và tiếng: config.js.
import { SLAM, cues, scenesOf } from './config.js';

const DATA = await (await fetch('/__data.json')).json();
const esc = (v) => String(v).normalize('NFC').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.') + 'đ';
const scenes = scenesOf(DATA), checks = scenes.filter((s) => s.check);
let total = 0;
for (const s of scenes) { s.t0 = total; total += s.d; }
window.TOTAL = +total.toFixed(3);
window.SCENES = scenes.map((s) => ({ key: s.id, start: +s.t0.toFixed(3), dur: +s.d.toFixed(3) }));
window.CUES = cues(scenes);
window.VOICE_AT = Object.assign({}, ...scenes.map((s) => Object.fromEntries(Object.entries(s.voice).map(([k, at]) => [k, +(s.t0 + at).toFixed(3)]))));

// ---------- chuyển động: hàm thuần của thời gian ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out = (u) => 1 - (1 - cl(u)) ** 3;
const FADE = 0.25; // ảnh, bảng đổi bằng cách mờ chồng, không trượt

/** Đóng xuống: từ to hơn một chút và mờ về đúng cỡ trong SLAM giây. */
function slam(e, u, tail = '') {
  const k = cl(u / SLAM) ** 3;
  e.style.opacity = u <= 0 ? 0 : k;
  e.style.transform = `scale(${1.3 - 0.3 * k}) ${tail}`;
}

// ---------- dựng khung một lần ----------
const pen = document.createElement('canvas').getContext('2d');
await Promise.all([['400', 'Saira'], ['700', 'Be Vietnam Pro'], ['800', 'Be Vietnam Pro']].map(([w, f]) => document.fonts.load(`${w} 40px "${f}"`, 'Aăđ₫ệ')));
/** Cỡ chữ lớn nhất, tối đa px, để chữ nằm gọn trong `room`. */
function fit(text, px, room, font = 'Saira', weight = 400) {
  pen.font = `${weight} 100px "${font}"`;
  return Math.floor(Math.min(px, (room * 100) / (pen.measureText(String(text).normalize('NFC')).width + 1)));
}
const GOOD = '#1fae4b', BAD = '#e01b1b';
const COLOR = { 'ĐÁNG MUA': GOOD, 'TẠM ĐƯỢC': '#e8590c', 'BỎ QUA': BAD };
const mark = (ok) => `<svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="42" fill="${ok ? GOOD : BAD}"/><path d="${ok ? 'M22 44 37 58 63 28' : 'M27 27 57 57M57 27 27 57'}" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const W = document.getElementById('w'), P = DATA.product, N = checks.length, H = 446 / N;
const passed = checks.filter((s) => s.check.verdict === 'pass').length;
const heads = ['DÙNG ĐƯỢC KHÔNG?', `${passed} ĐẠT · ${N - passed} KHÔNG ĐẠT`, DATA.end.question];
const photos = [P.image, ...checks.map((s) => s.check.image || P.image)];
const rowHtml = (s, i) => {
  const c = s.check, y = 12 + i * H, top = (H - 102) / 2;
  return `<div class="a row" style="top:${y}px;height:${H}px"><div class="a no" style="top:${(H - 76) / 2}px">${i + 1}</div><div class="a lb" style="top:${top}px;font-size:${fit(c.label, 52, 730)}px">${esc(c.label)}</div>
<div class="a dt" style="top:${top + 58}px;font-size:${fit(c.detail, 36, 730, 'Be Vietnam Pro', 700)}px">${esc(c.detail)}</div><div class="a mk" style="top:${(H - 84) / 2}px">${mark(c.verdict === 'pass')}</div></div>`;
};
const forHtml = (label, text, color, top) => `<div class="a for" style="top:${top}px;font-size:${fit(text, 42, 680, 'Be Vietnam Pro', 700)}px"><b style="background:${color}">${label}</b>${esc(text)}</div>`;
W.innerHTML = `<div class="a hz" style="top:0"></div><div class="a ser c">HÀNG RẺ #${String(DATA.episode).padStart(2, '0')}</div>
${heads.map((h) => `<div class="a ask c" style="font-size:${fit(h, 136, 980)}px">${esc(h)}</div>`).join('')}
${photos.map((src) => `<img class="a pic" src="${esc(src)}" alt="">`).join('')}<div class="a scan"></div>
<div class="a" id="desk"><div class="a" id="hook"><div class="a kind c">${esc(P.kind)}</div><div class="a name c" style="font-size:${fit(P.name, 136, 980)}px">${esc(P.name)}</div><div class="a price c" style="font-size:${fit(money(P.price), 124, 550)}px">${money(P.price)}</div></div>
<div class="a" id="checks">${checks.map(rowHtml).join('')}</div>
<div class="a" id="final"><div class="a big c" style="background:${COLOR[DATA.final.verdict]};font-size:170px">${esc(DATA.final.verdict)}</div>${forHtml('HỢP', DATA.final.who_for, GOOD, 262)}${forHtml('KHÔNG HỢP', DATA.final.not_for, BAD, 358)}</div></div>
<div class="a edge"></div><div class="a hz" style="top:1410px;height:22px"></div><div class="a cap" style="white-space:normal"><b></b></div>`;
const $ = (q, from = W) => from.querySelector(q), $$ = (q, from = W) => [...from.querySelectorAll(q)];
const E = { asks: $$('.ask'), pics: $$('.pic'), scan: $('.scan'), hook: $('#hook'), checks: $('#checks'), final: $('#final'), price: $('.price'), big: $('.big'), fors: $$('.for'), cap: $('.cap b') };
const rows = $$('.row').map((r) => ({ r, lb: $('.lb', r), dt: $('.dt', r), mk: $('.mk', r) }));
await Promise.all([...document.images].filter((i) => i.getAttribute('src')).map((i) => i.decode()));
if (DATA.brand_logo) { const logo = document.getElementById('logo'); logo.src = DATA.brand_logo; await logo.decode(); logo.style.display = 'block'; }

// ---------- vẽ khung tại giây t ----------
const [hook, final, end] = [scenes[0], scenes.at(-2), scenes.at(-1)];
const caption = (s) => (s.check || DATA[s.id]).caption;
/** Chỉ một phần tử của `list` đứng rõ; phần tử mới hiện dần lên trên phần tử cũ từ giây `since`. */
function show(list, now, before, t, since) {
  const k = cl((t - since) / FADE);
  list.forEach((e, i) => { const o = i === now ? (now === before ? 1 : k) : i === before ? 1 - k : 0; e.style.opacity = o; e.style.visibility = o ? 'visible' : 'hidden'; });
}
window.render = (t) => {
  t = cl(t, 0, total);
  const n = scenes.findLastIndex((s) => t >= s.t0), s = scenes[n], u = t - s.t0;
  const head = (i) => (scenes[i] === end ? 2 : scenes[i] === final ? 1 : 0), prev = Math.max(0, n - 1);
  show(E.asks, head(n), head(prev), t, s.t0);
  const photo = (i) => { const k = scenes[i].check ? i : 0; return photos.indexOf(photos[k]); };
  show(E.pics, photo(n), photo(prev), t, s.t0);
  const desk = (i) => (scenes[i] === hook ? 0 : scenes[i].check ? 1 : 2);
  show([E.hook, E.checks, E.final], desk(n), desk(prev), t, s.t0);
  slam(E.price, t - hook.mark);
  rows.forEach(({ r, lb, dt, mk }, i) => {
    const c = checks[i], v = t - c.t0;
    r.style.opacity = v < 0 ? 0.42 : 0.42 + 0.58 * cl(v / FADE);
    r.style.background = s === c ? `rgba(255,255,255,${0.14 * cl(v / FADE)})` : 'transparent';
    lb.style.transform = `translateY(${24 * (1 - out(v / 0.3))}px)`; // chưa tới lượt: tên mục nằm giữa hàng
    dt.style.opacity = out((v - 0.2) / 0.3);
    slam(mk, v - c.mark);
  });
  // một vệt quét chậm qua món lúc bắt đầu mỗi mục
  const k = s.check ? cl((u - 0.15) / 0.9) : 0;
  E.scan.style.opacity = k > 0 && k < 1 ? Math.min(1, 6 * k, 6 * (1 - k)) : 0;
  E.scan.style.transform = `translateY(${590 * k}px)`;
  slam(E.big, t - final.t0 - final.mark, 'rotate(-2deg)');
  E.fors.forEach((e, i) => { e.style.opacity = out((t - final.t0 - final.voice.final - i * 0.5) / 0.35); });
  const text = caption(s).normalize('NFC');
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
      if (!nodes.length || cs.visibility === 'hidden') continue;
      const text = nodes.map((n) => n.textContent).join('').trim(), right = e.className === 'a dt' || e.className === 'a lb' ? 1040 - 108 : SAFE[1];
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
