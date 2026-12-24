// Trang dựng của khuôn "Deal tuần": window.render(t) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên), render.mjs chụp lại.
// Một gian hàng treo dây đèn: máy quay trượt ngang theo dây, mỗi món đung đưa trên dây rồi tem giá đập xuống đúng lúc đọc giá;
// cuối cùng là bảng giá cả tuần. Dữ liệu: schema.json. Cảnh và tiếng: config.js.
import { SLAM, chipAt, cues, scenesOf } from './config.js';

const DATA = await (await fetch('/__data.json')).json();
const esc = (v) => String(v).normalize('NFC').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.') + 'đ';
const day = DATA.valid_until.split('-').slice(1).reverse().join('/');
const scenes = scenesOf(DATA), items = scenes.filter((s) => s.item);
let total = 0;
for (const s of scenes) { s.t0 = total; total += s.d; }
window.TOTAL = +total.toFixed(3);
window.SCENES = scenes.map((s) => ({ key: s.id, start: +s.t0.toFixed(3), dur: +s.d.toFixed(3) }));
window.CUES = cues(scenes);
window.VOICE_AT = Object.assign({}, ...scenes.map((s) => Object.fromEntries(Object.entries(s.voice).map(([k, at]) => [k, +(s.t0 + at).toFixed(3)]))));

// ---------- chuyển động: hàm thuần của thời gian ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out = (u) => 1 - (1 - cl(u)) ** 3;
const inOut = (u) => { u = cl(u); return u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; };
const back = (u) => { u = cl(u); return 1 + 3 * (u - 1) ** 3 + 2 * (u - 1) ** 2; };
const MOVE = 0.6, EARLY = 0.35; // máy quay trượt tới cảnh sau, bắt đầu sớm hơn lúc cảnh vào

/** Đập xuống: từ to và mờ về đúng cỡ trong SLAM giây. */
function slam(e, u, tail = '') {
  const k = cl(u / SLAM) ** 4;
  e.style.opacity = u <= 0 ? 0 : k;
  e.style.transform = `scale(${2.6 - 1.6 * k}) ${tail}`;
}
/** Nảy ra: từ 0 về đúng cỡ, quá đà một chút. */
function pop(e, u, tail = '') {
  e.style.opacity = u <= 0 ? 0 : 1;
  e.style.transform = `scale(${Math.max(0, back(u / 0.42))}) ${tail}`;
}
function rise(e, u) { e.style.opacity = out(u / 0.35); e.style.transform = `translateY(${(1 - out(u / 0.35)) * 45}px)`; }

// ---------- dựng khung một lần ----------
const pen = document.createElement('canvas').getContext('2d');
await Promise.all([['400', 'Anton'], ['400', 'Dela'], ['700', 'Be Vietnam Pro'], ['800', 'Be Vietnam Pro']].map(([w, f]) => document.fonts.load(`${w} 40px "${f}"`, 'Aăđ₫ệ')));
/** Cỡ chữ lớn nhất, tối đa px, để chữ nằm gọn trong `room`. */
function fit(text, px, room, weight = 800, font = 'Be Vietnam Pro') {
  pen.font = `${weight} 100px "${font}"`;
  return Math.floor(Math.min(px, (room * 100) / (pen.measureText(String(text).normalize('NFC')).width + 1)));
}
const W = document.getElementById('w'), N = items.length;
const BULBS = ['#ffd23f', '#ff8c42', '#fff1c1'], DUST = 26, bulbs = 6 * (N + 1) + 3;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const itemHtml = (s, i) => {
  const it = s.item, x = 1080 * (i + 1);
  const ref = it.price_ref ? `<span class="ref">Giá tham khảo <s>${money(it.price_ref)}</s></span>` : '';
  const style = it.price_ref ? 'font-size:84px;line-height:100px' : 'font-size:106px;line-height:162px';
  return `<div class="sc" id="${s.id}" style="left:${x}px"><div class="a hang"><div class="a wire"></div><div class="a card"><img src="${esc(it.image)}" alt=""><div class="a shine"></div></div><div class="a num c">${i + 1}</div></div>
<div class="a kind c">${esc(it.kind)}</div><div class="a name c" style="font-size:${fit(it.name, 76, 960)}px">${esc(it.name)}</div>
<div class="a chips">${it.chips.map((c) => `<div class="chip">${esc(c)}</div>`).join('')}</div><div class="a price c" style="${style}">${ref}<span>${money(it.price)}</span></div></div>`;
};
const rowHtml = (s, i) => {
  const it = s.item, price = money(it.price);
  pen.font = '400 60px Anton';
  const room = 920 - 226 - 28 - pen.measureText(price).width - 18;
  const top = 412 + (5 - N) * 40 + i * (164 + (5 - N) * 14);
  return `<div class="a row" style="top:${top}px"><img src="${esc(it.image)}" alt=""><div class="a r1" style="font-size:${fit(it.kind, 32, room, 700)}px">${esc(it.kind)}</div><div class="a r2" style="font-size:${fit(it.name, 38, room)}px">${esc(it.name)}</div><div class="a r3">${price}</div></div>`;
};
const series = `DEAL TUẦN #${String(DATA.episode).padStart(2, '0')}`;
W.innerHTML = `<div class="a" id="rays"></div>
${range(DUST, (i) => `<div class="a dust" style="left:${(i * 137) % 1080}px;top:0;width:${6 + (i % 4) * 4}px;height:${6 + (i % 4) * 4}px;background:${i % 2 ? '#ffd23f' : '#fff1c1'}"></div>`)}
<div id="world"><div class="a rope" style="left:-200px;width:${1080 * (N + 1) + 400}px"></div>
${range(bulbs, (i) => `<div class="a bulb" style="left:${i * 190 - 130}px;top:${318 + Math.sin(i) * 16}px;background:${BULBS[i % 3]};box-shadow:0 0 44px 12px ${BULBS[i % 3]}88"></div>`)}
<div class="sc" id="hook"><div class="a t1 c" style="font-size:${fit(series, 92, 960, 400, 'Dela')}px">${series}</div><div class="a t2 c">${N} MÓN</div><div class="a t3 c">ĐẾN HẾT ${day}</div></div>
${items.map(itemHtml).join('')}</div>
<div class="sc" id="end"><div class="a e1 c">CHỐT ${N} MÓN</div><div class="a e2 c">Đến hết ${day} · giá có thể thay đổi</div>${items.map(rowHtml).join('')}
<div class="a ask c" style="font-size:${fit(DATA.end.question, 56, 800)}px">${esc(DATA.end.question)}</div></div><div class="a cap" style="white-space:normal"><b></b></div>`;
const $ = (q, from = W) => from.querySelector(q), $$ = (q, from = W) => [...from.querySelectorAll(q)];
const E = { rays: $('#rays'), dust: $$('.dust'), world: $('#world'), bulbs: $$('.bulb'), end: $('#end'), cap: $('.cap b'), t: ['.t1', '.t2', '.t3'].map((q) => $(q)), rows: $$('.row'), ask: $('.ask') };
const parts = items.map((s) => { const g = document.getElementById(s.id); return { g, hang: $('.hang', g), img: $('img', g), shine: $('.shine', g), num: $('.num', g), kind: $('.kind', g), name: $('.name', g), chips: $$('.chip', g), price: $('.price', g) }; });
await Promise.all([...document.images].filter((i) => i.getAttribute('src')).map((i) => i.decode()));
if (DATA.brand_logo) { const logo = document.getElementById('logo'); logo.src = DATA.brand_logo; await logo.decode(); logo.style.display = 'block'; }

// ---------- vẽ khung tại giây t ----------
const caption = (s) => (s.item || DATA[s.id]).caption;
function drawItem(s, p, t) {
  const u = t - s.t0, near = u > -MOVE && u < s.d + MOVE;
  p.g.style.display = near ? 'block' : 'none';
  if (!near) return;
  const hit = u - s.price - SLAM, bump = hit > 0 && hit < 0.16 ? Math.sin((hit / 0.16) * Math.PI) * 12 : 0;
  p.hang.style.transform = `translateY(${bump}px) rotate(${u < 0 ? 10 : 10 * Math.exp(-2.6 * u) * Math.cos(7 * u) + 0.7 * Math.sin(1.7 * u) * cl(u / 2)}deg)`;
  p.img.style.transform = `scale(${0.92 + 0.1 * cl(u / s.d)})`;
  p.shine.style.transform = `translateX(${1200 * cl((u - 0.7) / 0.8)}px) rotate(18deg)`;
  pop(p.num, u - 0.3); rise(p.kind, u - 0.2); rise(p.name, u - 0.3);
  p.chips.forEach((c, n) => pop(c, u - chipAt(s, n)));
  slam(p.price, u - s.price, `rotate(-3deg) scale(${1 + (hit > 0.3 ? 0.025 * (1 - Math.cos((hit - 0.3) * 9)) : 0)})`);
}
window.render = (t) => {
  t = cl(t, 0, total);
  E.rays.style.transform = `rotate(${t * 4}deg)`;
  E.dust.forEach((d, i) => { const y = 1960 - ((t * (150 + (i % 5) * 26) + i * 173) % 2040); d.style.transform = `translate(${((i % 5) - 2) * 30 * Math.sin(t * 0.5 + i)}px,${y}px)`; });
  E.bulbs.forEach((b, i) => { b.style.opacity = 0.68 + 0.32 * Math.sin(t * 7.5 + (i % 4) * 1.6); });
  let x = 0;
  items.forEach((s) => { x += 1080 * inOut((t - s.t0 + EARLY) / MOVE); });
  const hook = scenes[0], a = t - hook.t0, shake = a > 0.62 && a < 0.94 ? Math.sin((a - 0.62) * 60) * 14 * (1 - (a - 0.62) / 0.32) : 0;
  E.world.style.transform = `translateX(${shake - x}px)`;
  slam(E.t[0], a - 0.02); slam(E.t[1], a - 0.36, `scale(${1 + 0.05 * cl((a - 0.8) / 3)})`); pop(E.t[2], a - Math.min(2.1, hook.d * 0.6));
  items.forEach((s, i) => drawItem(s, parts[i], t));
  const end = scenes.at(-1), e = t - end.t0;
  E.end.style.display = e > -EARLY ? 'block' : 'none';
  E.end.style.transform = `translateY(${1920 * (1 - inOut((e + EARLY) / 0.5))}px)`;
  E.rows.forEach((r, i) => { r.style.transform = `translateX(${(i % 2 ? 1 : -1) * 1100 * (1 - out((e - 0.05 - i * 0.12) / 0.45))}px)`; });
  const ask = e - end.d * 0.42;
  slam(E.ask, ask, `scale(${1 + (ask > 0.4 ? 0.025 * (1 - Math.cos((ask - 0.4) * 8)) : 0)})`);
  const now = scenes.findLast((s) => t >= s.t0) || hook;
  if (E.cap.textContent !== caption(now).normalize('NFC')) E.cap.textContent = caption(now).normalize('NFC');
};

// ---------- kiểm bố cục cho render.mjs: chữ ra khỏi khung, chữ chồng nhau, phông thiếu ký tự ----------
const SAFE = [24, 1056], CAPTION_LINES = 2;
window.checkLayout = async () => {
  const bad = [], range = document.createRange();
  const boxes = (node) => { range.selectNodeContents(node); return [...range.getClientRects()].filter((r) => r.width); };
  for (const s of scenes) {
    render(s.t0 + s.d - EARLY - 0.05);
    const say = (issue, text) => bad.push({ scene: s.id, level: 'blocking', issue, text });
    const cap = E.cap.parentElement;
    for (const e of [...document.getElementById(s.id).querySelectorAll('*'), E.cap]) {
      const nodes = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      if (!nodes.length) continue;
      const text = nodes.map((n) => n.textContent).join('').trim(), cs = getComputedStyle(e);
      if (nodes.some((n) => boxes(n).some((r) => r.left < SAFE[0] || r.right > SAFE[1]))) say('Chữ tràn khung', text);
      const family = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const wide = (ch, other) => { pen.font = `${cs.fontWeight} 40px "${family}", ${other}`; return pen.measureText(ch).width; };
      await document.fonts.load(`${cs.fontWeight} 40px "${family}"`, text);
      const miss = [...new Set([...text])].filter((ch) => ch.trim() && Math.abs(wide(ch, 'monospace') - wide(ch, 'serif')) > 0.01);
      if (miss.length) say('Phông thiếu ký tự ' + miss.join(' '), text);
    }
    if (cap.offsetHeight > CAPTION_LINES * 48 * 1.56 + 4) say('Phụ đề quá 2 dòng', E.cap.textContent);
    if (s.item) { const chips = parts[items.indexOf(s)].chips.map((c) => c.getBoundingClientRect()); if (chips[0].left < SAFE[0] || chips.at(-1).right > SAFE[1]) say('Nhãn quá dài', s.item.chips.join(' · ')); }
  }
  render(0);
  return bad;
};
render(0);
window.ready = true;
