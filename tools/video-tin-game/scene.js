// Trang dựng của khuôn "Tin game": window.render(t) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên), render.mjs chụp lại.
// Mỗi tin: ảnh phóng chậm, vệt màu quét kèm số thứ tự, tiêu đề hai dòng, một hình minh hoạ (số lớn, mốc thời gian, danh sách hoặc câu
// chốt), nguồn. Chữ chạy theo lời, băng tin chạy dưới cùng. Dữ liệu: schema.json. Cảnh và tiếng: config.js.
import { COUNT, FLOOR, STEP, TONES, cues, graphicAt, scenesOf } from './config.js';

const DATA = await (await fetch('/__data.json')).json();
const esc = (v) => String(v).normalize('NFC').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const scenes = scenesOf(DATA), stories = scenes.filter((s) => s.story);
let total = 0;
for (const s of scenes) { s.t0 = total; total += s.d; }
window.TOTAL = +total.toFixed(3);
window.SCENES = scenes.map((s) => ({ key: s.id, start: +s.t0.toFixed(3), dur: +s.d.toFixed(3) }));
window.CUES = cues(scenes);
window.VOICE_AT = Object.assign({}, ...scenes.map((s) => Object.fromEntries(s.lines.map((l) => [l.key, +(s.t0 + l.at).toFixed(3)]))));
const LINES = scenes.flatMap((s) => s.lines.map((l) => ({ ...l, t: s.t0 + l.at })));

// ---------- chuyển động: hàm thuần của thời gian ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const out = (u) => 1 - (1 - cl(u)) ** 4;
const io = (u) => { u = cl(u); return u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; };
const back = (u) => { u = cl(u); return 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; };
const BAR = (60 / 124) * 4; // một ô nhịp của nhạc hiệu: ảnh giật nhẹ theo

// ---------- dựng khung một lần ----------
await Promise.all([['400', 'Saira'], ['700', 'Be Vietnam Pro'], ['800', 'Be Vietnam Pro']].map(([w, f]) => document.fonts.load(`${w} 40px "${f}"`, 'Aăđ₫ệ')));
const pen = document.createElement('canvas').getContext('2d');
/** Cỡ chữ lớn nhất, tối đa px, để chữ nằm gọn trong `room`. */
function fit(text, px, room, font = 'Saira', weight = 400) {
  pen.font = `${weight} 100px "${font}"`;
  return Math.floor(Math.min(px, (room * 100) / (pen.measureText(String(text).normalize('NFC')).width + 1)));
}
const dark = (tone) => tone === 'su_kien';
const BRIGHT = { canh_bao: '#ff6b76', tin_vui: '#3fe59b', su_kien: '#ffc933', cap_nhat: '#7fa8ff' }; // chữ trên nền tối
/** Một dòng chữ lớn trồi lên từ mép dưới của chính nó. */
const line = (text, y, px, room, color = '#fff') => {
  const f = fit(text, px, room);
  return `<div class="a ln" style="top:${y}px;width:${room}px;height:${Math.round(f * 1.3)}px"><span style="font-size:${f}px;line-height:${Math.round(f * 1.3)}px;color:${color}">${esc(text)}</span></div>`;
};
const sign = (mark) => `<svg class="a sg" style="left:0;top:6px" width="50" height="50" viewBox="0 0 84 84"><circle cx="42" cy="42" r="42" fill="${{ ok: '#19c37d', bad: '#ff2f3f', none: '#5b6480' }[mark]}"/><path d="${{ ok: 'M22 44 37 58 63 28', bad: 'M27 27 57 57M57 27 27 57', none: 'M26 42H58' }[mark]}" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const GRAPHICS = {
  number: (g, tone) => {
    const text = money(g.value), px = fit(text, 230, g.value > 9999 ? 852 : 520), wide = Math.ceil((pen.measureText(text).width * px) / 100);
    const beside = 852 - wide - 36 > 260; // số ngắn: đơn vị nằm bên phải; số dài: nằm dưới
    const words = g.unit.split(' '), half = Math.ceil(words.length / 2), rows = beside && words.length > 1 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [g.unit];
    const room = beside ? 852 - wide - 36 : 852, u = Math.min(...rows.map((r) => fit(r, 74, room)));
    const h = beside ? 226 : 150;
    return `<div class="a s nb" style="left:0;top:0;height:${h}px;line-height:${h}px;font-size:${beside ? px : Math.min(px, 150)}px;color:${BRIGHT[tone]};transform-origin:0 60%">${text}</div>
<div class="a un" style="left:${beside ? wide + 36 : 0}px;top:${beside ? (226 - rows.length * u * 1.24) / 2 : 152}px">${rows.map((r) => `<div class="s" style="font-size:${u}px;line-height:${Math.round(u * 1.24)}px">${esc(r)}</div>`).join('')}</div>`;
  },
  timeline: (g, tone) => {
    const n = g.points.length, w = 852 / n;
    return `<div class="a" style="left:0;top:40px;width:852px;height:8px;background:#ffffff33"></div><div class="a run" style="left:0;top:40px;width:852px;height:8px;background:${TONES[tone]};transform-origin:0 0"></div>
${g.points.map((p, i) => `<div class="a pt" style="left:${i * w}px;top:0;width:${w}px;height:226px"><div class="a dot" style="left:4px;top:22px;width:44px;height:44px;background:${TONES[tone]}"></div><div class="a s" style="left:0;top:74px;font-size:${fit(p.label, 64, w - 24)}px;line-height:66px">${esc(p.label)}</div><div class="a s" style="left:0;top:140px;width:${w - 24}px;white-space:normal;font-size:36px;line-height:42px;color:${BRIGHT[tone]}">${esc(p.text)}</div></div>`).join('')}`;
  },
  list: (g) => g.rows.map((r, i) => `<div class="a rw" style="left:0;top:${(226 - g.rows.length * 74) / 2 + i * 74}px;width:852px;height:66px">${sign(r.mark)}<div class="a s" style="left:72px;top:0;font-size:${fit(r.text, 54, 772)}px;line-height:62px">${esc(r.text)}</div></div>`).join(''),
  note: (g, tone) => `<div class="a vb" style="left:0;top:14px;width:12px;height:198px;background:${TONES[tone]};transform-origin:0 0"></div><div class="a nt" style="left:44px;top:14px;width:800px;height:198px;display:flex;align-items:center;white-space:normal;font-weight:800;font-size:46px;line-height:64px;text-wrap:balance">${esc(g.text)}</div>`,
};
const W = document.getElementById('w');
const [year, month, day] = DATA.date.split('-'), DAY = `${day}.${month}.${year}`;
const news = stories.map((s) => `${esc(s.story.headline1)} ${esc(s.story.headline2)}  •  `).join('');
const pictures = (s) => (s.story ? [s.story.image, s.story.image2].filter(Boolean) : s.id === 'hook' ? stories.map((x) => x.story.image) : [stories[0].story.image]);
const rowH = Math.min(196, Math.floor(880 / stories.length));
const vote = (s, i) => {
  const h = rowH - 16, pic = Math.round(h * 1.35), tone = s.story.tone, room = 984 - pic - 150, px = Math.min(56, Math.floor(h / 2.7));
  return `<div class="a vote" style="top:${404 + i * rowH}px;height:${h}px"><img src="${esc(s.story.image)}" style="width:${pic}px" alt=""><div class="a s" style="left:${pic}px;top:0;width:96px;height:${h}px;background:${TONES[tone]};color:${dark(tone) ? '#070b16' : '#fff'};text-align:center;font-size:${Math.min(100, h * 0.7)}px;line-height:${h}px">${s.n}</div>
${[s.story.headline1, s.story.headline2].map((x, k) => `<div class="a s" style="left:${pic + 124}px;top:${h / 2 + (k - 1) * px * 1.26}px;font-size:${fit(x, px, room)}px;line-height:${px * 1.26}px;color:${k ? BRIGHT[tone] : '#fff'}">${esc(x)}</div>`).join('')}</div>`;
};
W.innerHTML = scenes.map((s) => {
  const st = s.story;
  return `<div class="sc" id="${s.id}">${pictures(s).map((p) => `<div class="ph"><img src="${esc(p)}" alt=""></div>`).join('')}<div class="a shade"></div><div class="a grid"></div>
${st ? `<div class="a note">${esc(st.photo_note)}</div><div class="a s tag" style="background:${TONES[st.tone]};color:${dark(st.tone) ? '#070b16' : '#fff'}">${esc(st.tag)}</div>${line(st.headline1, 742, 118, 984)}${line(st.headline2, 884, 118, 852, BRIGHT[st.tone])}
<div class="a g">${GRAPHICS[st.graphic.kind](st.graphic, st.tone)}</div><div class="a src">Nguồn: ${esc(st.source.name)}, ${+st.source.date.slice(8)}/${+st.source.date.slice(5, 7)}</div>` : ''}
${s.id === 'hook' ? `${line('BẢN TIN', 660, 230, 984)}${line('GAME', 900, 290, 852, '#ff4d5a')}<div class="a ln" style="top:1244px;width:852px;height:80px"><span style="font-size:58px;line-height:80px">${DAY} · ${stories.length} TIN NÓNG</span></div>` : ''}
${s.id === 'end' ? `<div class="a" style="inset:0;background:#070b16b8"></div>${line(DATA.end.question, 246, 118, 984, '#ffd400')}${stories.map(vote).join('')}` : ''}</div>`;
}).join('')
  + `<div class="a s bar"><b>TIN GAME</b><i>${DAY}</i></div><div class="a prog">${stories.map((s) => `<u><s style="background:${TONES[s.story.tone]}"></s></u>`).join('')}</div><div class="a cap"></div>
<div class="a tick"><div></div></div><div class="a wipe" style="background:#fff"></div><div class="a wipe"></div><div class="a s big"></div><div class="a" id="flash" style="inset:0;background:#fff"></div>`;
const $ = (q, from = W) => from.querySelector(q), $$ = (q, from = W) => [...from.querySelectorAll(q)];
await Promise.all([...document.images].map((i) => i.decode()));
const cap = $('.cap'), bars = $$('.prog s'), [w2, w1] = $$('.wipe'), big = $('.big'), flash = $('#flash'), tick = $('.tick div');
tick.innerHTML = `<b style="font-weight:400">${news}</b>`;
const loop = tick.firstChild.getBoundingClientRect().width; // băng tin lặp đúng một vòng nội dung
tick.innerHTML = news.repeat(Math.ceil(1080 / loop) + 1);
const E = scenes.map((s) => {
  const e = document.getElementById(s.id);
  // ảnh phủ kín khung, giữ phần giữa; ảnh hẹp hơn khung (dọc) thì phóng cho vừa ngang
  const ph = $$('.ph', e).map((p) => { const w = $('img', p).offsetWidth; p.style.left = `${540 - w / 2}px`; p.style.width = `${w}px`; return { p, base: Math.max(1, 1240 / w), slack: Math.max(0, Math.min(90, (w - 1240) / 2)) }; });
  return { e, ph, ln: $$('.ln span', e), tag: $('.tag', e), src: $('.src', e), g: $('.g', e), votes: $$('.vote', e) };
});

// ---------- vẽ khung tại giây t ----------
/** Từ giây nào (trong cảnh) mỗi ảnh hiện: mở đầu lướt nhanh ảnh các tin; tin có hai ảnh thì đổi ở giữa lời. */
function photoAt(s, i) {
  if (s.id === 'hook') return (i * (s.d * 0.62)) / Math.max(1, stories.length - 1);
  return i ? s.lines[Math.floor(s.lines.length / 2)].at - 0.1 : 0;
}
function drawGraphic(s, g, u) {
  const v = u - graphicAt(s), G = s.story.graphic;
  g.style.visibility = v > 0 ? 'visible' : 'hidden';
  if (G.kind === 'number') {
    $('.nb', g).textContent = money(Math.round(G.value * out(v / COUNT)));
    $('.nb', g).style.transform = `scale(${v > 0 ? mix(0.6, 1, back(v / 0.4)) + 0.05 * Math.exp(-(((v - COUNT * 0.75) / 0.09) ** 2)) : 0})`;
    const k = out((v - 0.25) / 0.4); $('.un', g).style.opacity = k; $('.un', g).style.transform = `translateX(${(1 - k) * 60}px)`;
  }
  if (G.kind === 'timeline') {
    const n = G.points.length;
    $('.run', g).style.transform = `scaleX(${io(v / (n * STEP + 0.4))})`;
    $$('.pt', g).forEach((p, i) => { const k = out((v - i * STEP) / 0.4); p.style.opacity = k; p.style.transform = `translateY(${(1 - k) * 34}px)`; $('.dot', p).style.transform = `rotate(45deg) scale(${mix(0.3, 1, back((v - i * STEP) / 0.4))})`; });
  }
  if (G.kind === 'list') $$('.rw', g).forEach((r, i) => {
    const q = v - i * STEP, k = out(q / 0.35), bad = G.rows[i].mark === 'bad' && q > 0.1 && q < 0.5;
    r.style.opacity = k; r.style.transform = `translateX(${(1 - k) * -70 + (bad ? Math.sin(q * 90) * 8 * (0.5 - q) * 2.5 : 0)}px)`;
    $('.sg', r).style.transform = `scale(${mix(0.2, 1, back((q - 0.1) / 0.35))})`;
  });
  if (G.kind === 'note') { $('.vb', g).style.transform = `scaleY(${out(v / 0.4)})`; const k = out((v - 0.1) / 0.45); $('.nt', g).style.opacity = k; $('.nt', g).style.transform = `translateX(${(1 - k) * 50}px)`; }
}
let shown = -1;
window.render = (t) => {
  t = cl(t, 0, total - 1e-6);
  const n = scenes.findLastIndex((s) => t >= s.t0), s = scenes[n], u = t - s.t0, x = E[n];
  E.forEach((other, i) => { other.e.style.display = i === n ? 'block' : 'none'; });
  x.ph.forEach(({ p, base, slack }, i) => {
    const v = u - photoAt(s, i), way = (n + i) % 2 ? 1 : -1, c = io(v / 0.4), kick = 0.012 * Math.exp(-((t % BAR) / 0.12));
    p.style.display = v >= 0 ? 'block' : 'none';
    p.style.transform = `translate(${way * (slack + 30) * (1 - (2 * v) / Math.max(5, s.d))}px,${-6 * v}px) scale(${base * (mix(1.18, 1.05, out(v / 1.1)) + (0.09 * v) / Math.max(5, s.d) + kick)})`;
    p.style.clipPath = i ? `polygon(-20% 0,${c * 150 - 20}% 0,${c * 150 - 45}% 100%,-20% 100%)` : 'none';
    const glitch = v > 0 && v < 0.2 ? 1 - v / 0.2 : 0;
    p.style.filter = `saturate(1.1) contrast(1.05)${glitch ? ` hue-rotate(${glitch * 40}deg) brightness(${1 + glitch * 0.5})` : ''}`;
  });
  x.ln.forEach((l, i) => { l.style.transform = `translateY(${(1 - out((u - 0.2 - i * 0.13) / 0.55)) * 110}%)`; });
  if (x.tag) { x.tag.style.transform = `scaleX(${out((u - 0.12) / 0.4)})`; x.src.style.opacity = cl((u - 0.9) / 0.4); drawGraphic(s, x.g, u); }
  x.votes.forEach((v, i) => { const k = out((u - 0.5 - i * 0.16) / 0.45); v.style.opacity = k; v.style.transform = `translateX(${(1 - k) * 220}px)`; });
  // chữ chạy theo lời
  const li = Math.max(0, LINES.findLastIndex((l) => t >= l.t - 0.05)), l = LINES[li];
  if (shown !== li) { cap.innerHTML = l.caption.normalize('NFC').split(' ').map((w) => `<em>${esc(w)}</em>`).join(' '); shown = li; }
  const at = ((t - l.t) / l.d) * l.caption.length;
  let passed = 0;
  for (const word of cap.children) { const from = passed; passed += word.textContent.length + 1; word.className = at >= passed ? 'on' : at >= from ? 'now' : ''; }
  cap.style.opacity = cl((t - l.t + 0.05) / 0.1);
  bars.forEach((b, i) => { const q = stories[i]; b.style.transform = `scaleX(${cl((t - q.t0) / q.d)})`; });
  tick.style.transform = `translateX(${-((t * 130) % loop)}px)`;
  // vệt màu quét khi đổi cảnh, kèm số thứ tự tin
  const next = scenes.slice(1).find((q) => Math.abs(t - q.t0) < 0.45);
  w1.style.display = w2.style.display = big.style.display = 'none';
  if (next) {
    const v = (t - next.t0 + 0.38) / 0.76, tone = next.story?.tone ?? 'canh_bao';
    w1.style.background = TONES[tone];
    [[w1, 0], [w2, 0.09]].forEach(([w, late]) => {
      const q = (v - late) / 0.91;
      if (q <= 0 || q >= 1) return;
      w.style.display = 'block'; w.style.transform = `translateX(${mix(-1700, 1700, q < 0.5 ? 0.5 * out(q * 2) : 0.5 + 0.5 * (q * 2 - 1) ** 3)}px) skewX(-12deg)`;
    });
    const z = t - next.t0 + 0.2;
    if (next.n && z > 0 && z < 0.42) { big.style.display = 'block'; big.textContent = next.n; big.style.color = dark(tone) ? '#070b16' : '#fff'; big.style.opacity = Math.min(1, z / 0.06, (0.42 - z) / 0.1); big.style.transform = `scale(${mix(1.7, 1, out(z / 0.3))})`; }
  }
  flash.style.opacity = t < 0.25 ? 1 - t / 0.25 : 0;
};

// ---------- kiểm bố cục cho render.mjs: chữ ra khỏi khung, thấp hơn FLOOR, đè phụ đề, phông thiếu ký tự ----------
window.checkLayout = async () => {
  const bad = [], range = document.createRange();
  for (const s of scenes) {
    for (const [i, l] of s.lines.entries()) {
      render(i === s.lines.length - 1 ? s.t0 + s.d - 0.5 : s.t0 + l.at + l.d);
      if (cap.scrollHeight > cap.offsetHeight + 4) bad.push({ scene: s.id, level: 'blocking', issue: 'Phụ đề quá 2 dòng', text: l.caption });
    }
    const say = (issue, text) => bad.push({ scene: s.id, level: 'blocking', issue, text });
    for (const e of W.querySelectorAll('*')) {
      const nodes = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      if (!nodes.length || !e.offsetParent || e.closest('.tick') || e.closest('.big') || getComputedStyle(e).visibility === 'hidden') continue;
      const cs = getComputedStyle(e), text = nodes.map((n) => n.textContent).join('').trim();
      range.selectNodeContents(e);
      const boxes = [...range.getClientRects()].filter((r) => r.width);
      if (boxes.some((r) => r.left < 24 || r.right > 1056)) say('Chữ tràn khung', text);
      if (boxes.some((r) => r.bottom > FLOOR)) say('Chữ nằm quá thấp', text);
      if (e.classList.contains('nt') && e.scrollHeight > e.offsetHeight + 4) say('Câu chốt quá 3 dòng', text);
      const family = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      const wide = (ch, other) => { pen.font = `${cs.fontWeight} 40px "${family}", ${other}`; return pen.measureText(ch).width; };
      await document.fonts.load(`${cs.fontWeight} 40px "${family}"`, text);
      const miss = [...new Set([...text])].filter((ch) => ch.trim() && Math.abs(wide(ch, 'monospace') - wide(ch, 'serif')) > 0.01);
      if (miss.length) say('Phông thiếu ký tự ' + miss.join(' '), text);
    }
  }
  if ($('.tick').getBoundingClientRect().bottom > FLOOR) bad.push({ scene: 'hook', level: 'blocking', issue: 'Chữ nằm quá thấp', text: 'băng tin' });
  render(0);
  return bad;
};
render(0);
window.ready = true;
