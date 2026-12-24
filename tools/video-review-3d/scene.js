// Trang dựng của khuôn "Review 3D": ảnh thật của một sản phẩm bay vào, nghiêng, đổi góc trong studio tối; chữ vẽ trên canvas 2D.
// Mọi thứ là hàm của thời gian: window.frame(t) trả về một khung JPEG. Không có gì riêng cho một loại sản phẩm.
import * as THREE from 'three';
import { FLOOR, isCutout, scenesOf, shotTimes, timing } from './config.js';

const W = 1080, H = 1920, D = await (await fetch('__data.json')).json();
const QS = new URLSearchParams(location.search), Q = +(QS.get('q') || 1.5);
await Promise.all(['900 40px BVP', '700 40px BVP'].map(f => document.fonts.load(f, 'Ổ đĩa ữ ₫')));

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const eo = x => 1 - Math.pow(1 - cl(x), 4), back = x => { x = cl(x) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };

// ---------- thời gian ----------
const SCENES = scenesOf(D); let total = 0;
for (const [i, s] of SCENES.entries()) {
  const v = (D.voice_seconds || {})[s.id];
  Object.assign(s, timing(s, v, (D.voice_rests || {})[s.id] || [])); s.i = i; s.t = total; total += s.dur;
}
const TOTAL = window.TOTAL = Math.round(total * 100) / 100;
window.SCENES = SCENES.map(s => ({ key: s.id, start: s.t, dur: s.dur, lead: s.lead }));
const at = t => { let i = SCENES.length - 1; while (i && t < SCENES[i].t) i--; return [SCENES[i], t - SCENES[i].t]; };
const HOOK = SCENES[0], END = SCENES.at(-1), WALL = (D.colors || []).slice(0, 6);
const wallAt = HOOK.phrases[1] ?? HOOK.dur * 0.55, askAt = END.phrases[3] ?? Math.max(END.phrases.at(-1), END.dur - 4);

// ---------- sân khấu ----------
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setSize(W * Q, H * Q, false);
const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, W / H, 1, 700); cam.position.z = 100; S.background = new THREE.Color();
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const glow = paint(512, 512, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
const shade = paint(512, 256, (g, w, h) => { g.filter = 'blur(26px)'; g.fillStyle = '#000'; g.beginPath(); g.roundRect(60, 60, w - 120, h - 120, 30); g.fill(); });
const halo = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0, 6, -70); halo.renderOrder = -9; S.add(halo);
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const DUST = Array.from({ length: 20 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .2 })); s.scale.setScalar(.3 + rnd() * .8); s.userData.p = [(rnd() - .5) * 50, rnd() * 66, -25 - rnd() * 20, rnd()]; s.renderOrder = -8; S.add(s); return s; });

// ---------- ảnh ----------
// Ảnh nền trong đứng riêng; ảnh thường thành thẻ bo góc. Mép ảnh nền trong bị cắt ngang sản phẩm thì mờ dần.
const PH = {};
async function load(url) {
  if (PH[url]) return PH[url];
  const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('không mở được ảnh ' + url)); im.src = url; });
  const k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas'), w = c.width = Math.round(im.width * k), h = c.height = Math.round(im.height * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, a = (x, y) => px[(y * w + x) * 4 + 3];
  const cut = isCutout(a, w, h);
  if (cut) {
    const share = [[...Array(w).keys()].filter(x => a(x, 0) > 200).length / w, [...Array(w).keys()].filter(x => a(x, h - 1) > 200).length / w, [...Array(h).keys()].filter(y => a(0, y) > 200).length / h, [...Array(h).keys()].filter(y => a(w - 1, y) > 200).length / h];
    const edge = share.map(v => v > .12 && v < .8); // từ 80% là cạnh thật của món hình chữ nhật cắt sát
    g.globalCompositeOperation = 'destination-in';
    [[0, 0, 0, h * .14], [0, h, 0, h * .86], [0, 0, w * .1, 0], [w, 0, w * .9, 0]].forEach((q, i) => { if (!edge[i]) return; const l = g.createLinearGradient(...q); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, '#000'); g.fillStyle = l; g.fillRect(0, 0, w, h); });
  }
  // ảnh nền trong: bỏ viền trống quanh sản phẩm, để ảnh nào cũng to bằng nhau; `crop` giữ chỗ cho điểm chỉ theo ảnh gốc
  let out = c, crop = [0, 0, 1, 1];
  if (cut) {
    let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (a(x, y) > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 > x0 && y1 > y0) { x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); const cw = Math.min(w, x1 + 3) - x0, ch = Math.min(h, y1 + 3) - y0; out = document.createElement('canvas'); out.width = cw; out.height = ch; out.getContext('2d').drawImage(c, -x0, -y0); crop = [x0 / w, y0 / h, cw / w, ch / h]; }
  }
  const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.minFilter = THREE.LinearMipmapLinearFilter;
  return PH[url] = { t, ar: out.width / out.height, cut, crop };
}
const rounded = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); const g = new THREE.ShapeGeometry(s, 12), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };

const ITEMS = []; let order = 0;
/** Một ảnh trong khoảng [a, b]: bay vào từ `from`, trôi từ P sang Q, bay ra `to`. Vị trí [x, y, z, rx, ry, rz]. */
async function put(shot, box, a, b, P, Qp, from, to, extra = {}) {
  const ph = await load(shot.photo), G = new THREE.Group(), all = [];
  const card = !ph.cut, ar = card ? cl(ph.ar, .95, 2.35) : ph.ar, w = Math.min(box[0], box[1] * ar), h = w / ar;
  const add = (geo, opt, k = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...opt })); m.renderOrder = ++order; m.userData.k = k; all.push(m); G.add(m); return m; };
  if (card || shot.thick) add(new THREE.PlaneGeometry(w * 1.35, h * 1.5), { map: shade }, .75).position.set(.8, -2.2, -2.8);
  let pan = null;
  if (card) {
    add(rounded(w + .36, h + .36, 1.35), { color: '#fff' }, .9).position.z = -.05;
    const t = ph.t.clone(); t.needsUpdate = true; add(rounded(w, h, 1.2), { map: t }); pan = t;
  } else {
    // khối 3D: chồng nhiều lớp cùng hình dáng, tối dần về sau, nên món hình gì cũng có bề dày
    const deep = shot.thick ? 1.7 * w / 34 : 0, layers = deep ? 9 : 0;
    for (let i = layers; i > 0; i--) add(new THREE.PlaneGeometry(w, h), { map: ph.t, color: new THREE.Color().setScalar(mix(.62, .3, i / layers)) }).position.z = -deep * i / layers;
    add(new THREE.PlaneGeometry(w, h), { map: ph.t }).position.z = .03;
  }
  G.visible = false; S.add(G);
  const item = { G, all, a, b, P, Q: Qp, from, to, w, h, ph, pan, shot, ar, ...extra }; ITEMS.push(item); return item;
}
const LEFT = [-46, 2, -10, 0, .9, .1], RIGHT = [46, 2, -10, 0, -.9, -.1], UP = [0, 52, -10, -.9, 0, .1], DOWN = [0, -56, 0, .9, 0, -.1], FAR = [0, -6, -190, .5, 1.6, .6], NEAR = [0, 0, 62, -.2, .3, 0];
// Nhịp chuyển động xoay vòng: [vào, ra, tư thế khối 3D đầu, cuối, tư thế thẻ và ảnh tách nền đầu, cuối]
const MOVES = [
  [RIGHT, LEFT, [-.42, .38, .06], [-.24, -.16, 0], [0, .27, -.02], [0, -.1, .01]],
  [DOWN, UP, [-.5, -.34, .1], [-.28, .26, .04], [0, -.27, .02], [0, .09, 0]],
  [LEFT, RIGHT, [-.4, .3, -.05], [-.2, -.2, 0], [.05, .25, 0], [0, -.08, 0]],
  [FAR, UP, [-.55, .4, .12], [-.34, -.24, .04], [0, -.35, -.08], [0, .22, .03]],
];
const ROW = 96, BAR = 112, CHIP = 92, PANEL_Y = 1030;
function panelHeight(p) { const n = p.items.length; return p.kind === 'numbers' ? 250 : p.kind === 'big' ? 200 : p.kind === 'bars' ? n * BAR + 36 : p.kind === 'steps' ? Math.ceil(n / 2) * CHIP : n * ROW + 36; }
function panelY(p) { return Math.min(PANEL_Y, 1350 - panelHeight(p)); }
function panelTop(p) { return (960 - panelY(p)) / 30.4 + .4; }
const TOP = 19.2; // mép trên vùng ảnh, dưới tiêu đề
const OPEN = .4; // giây sản phẩm đã bay trước khung đầu: video mở ra là thấy ngay, không có nền trống
let turn = 0;
for (const s of SCENES) {
  const wallEnds = s === HOOK && WALL.length > 1 ? wallAt : s === END && WALL.length > 1 ? askAt : s.dur;
  const shots = (s.shots || []).filter(x => x.photo), panel = s.panel?.items?.length ? s.panel : null;
  const floor = s === HOOK ? -11 : s === END ? .8 : panel ? panelTop(panel) : -11, room = [32.4, TOP - floor - .6], mid = (TOP + floor) / 2;
  const times = shotTimes(shots, s.phrases.filter(p => p < wallEnds - .2 || p === s.phrases[0]), wallEnds);
  for (const [i, shot] of shots.entries()) {
    const [from, to, p0, p1, c0, c1] = MOVES[turn++ % MOVES.length], thick = shot.thick && (await load(shot.photo)).cut;
    const a = s.t + times[i] - (i ? .1 : s === HOOK ? OPEN : 0), b = s.t + (times[i + 1] ?? wallEnds) + .08, y = mid - (s === HOOK ? 1.5 : 0);
    await put(shot, room, a, b, [0, y, 0, ...(thick ? p0 : c0)], [0, y, 2.5, ...(thick ? p1 : c1)], s === HOOK && !i ? FAR : from, s === HOOK && i === shots.length - 1 && WALL.length > 1 ? NEAR : to, { s });
  }
  if ((s === HOOK || s === END) && WALL.length > 1) {
    const rows = Math.ceil(WALL.length / 2), top = s === HOOK ? 15.5 : 18.5, low = s === HOOK ? -9.2 : -10.2, cell = (top - low) / rows, tag = s === END ? 2.6 : .6;
    for (const [i, c] of WALL.entries()) {
      const col = i % 2, alone = i === WALL.length - 1 && !col, x = alone ? 0 : col ? 8.7 : -8.7, y = top - cell * ((i >> 1) + .5) + (s === END ? 1.1 : 0), side = col ? RIGHT : LEFT;
      await put(c, [16.6, cell - tag], s.t + wallEnds - .05 + i * .12, s === END ? 1e9 : s.t + s.dur + .05 - (WALL.length - i) * .02, [x, y, -2, -.28, col ? -.28 : .28, 0], [x * .975, y, 0, -.14, col ? -.08 : .08, 0], side, side, { s, no: s === END ? i + 1 : 0 });
    }
  }
}
function place(o, t) {
  const l = t - o.a, u = eo(l / .62), v = cl((t - o.b + .42) / .42), x = v * v * v, d = cl(l / Math.min(o.b - o.a, 14));
  return [o.P.map((p, i) => mix(p, o.Q[i], d) + o.from[i] * (1 - u) + (x ? o.to[i] * x : 0)), u, x];
}

// ---------- chữ ----------
const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
const TXT = '#fff', SUB = '#b9bcc6', PANEL = 'rgba(16,17,21,.86)', LINE = 'rgba(255,255,255,.16)', TONE = { good: '#62e59a', bad: '#ff6553', neutral: '#ffbe5c' };
let LOG = null;
function font(z, w) { g.font = `${w} ${z}px BVP`; g.letterSpacing = (z > 70 ? -z * .03 : 0) + 'px'; g.fontKerning = 'none'; g.wordSpacing = (z > 70 ? z * .05 : 0) + 'px'; }
function txt(s, x, y, z, o = {}) {
  s = String(s ?? ''); if (!s) return;
  g.save(); const max = o.max || 960, w = o.w || 900, full = z; font(z, w); const need = g.measureText(s).width;
  if (need > max) { z *= max / need; font(z, w); }
  if (LOG) LOG.push({ text: s, share: Math.min(1, z / (o.base || full)), size: z, low: y + z * .25 });
  g.textAlign = o.al || 'center'; if (o.shadow !== false) { g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = z * .35; g.shadowOffsetY = 2; }
  g.fillStyle = o.c || TXT; g.fillText(s, x, y); g.restore();
}
const box = (x, y, w, h, r, c, s, lw = 2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
const pop = (l, a, x, y, f) => { const u = (l - a) / .3; if (u <= 0) return; const s = back(u); g.save(); g.globalAlpha *= cl(u * 2.5); g.translate(x, y); g.scale(s, s); g.translate(-x, -y); f(); g.restore(); };
const flat = { shadow: false };
/** Chữ của thanh số: bỏ số lẻ thừa, dấu phẩy thập phân. */
const num = v => typeof v === 'number' ? v.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) : String(v ?? '');

// ---------- bảng dưới ảnh ----------
function itemTimes(s, p) { // món có `at` hiện ở cụm đó, không thì lần lượt theo cụm; cùng cụm thì cách nhau một chút
  const n = s.phrases.length, seen = {};
  return p.items.map((x, i) => { const k = Math.min(n, x.at || (p.items.length <= n ? i + 1 : 1)); seen[k] = (seen[k] ?? -1) + 1; return s.phrases[k - 1] + (k === 1 ? .7 : .15) + seen[k] * .28; });
}
function panel(s, l) {
  const p = s.panel; if (!p?.items?.length) return; const T = itemTimes(s, p), y0 = panelY(p), hh = panelHeight(p), n = p.items.length;
  const grow = p.items.reduce((v, _, i) => v + (i ? eo((l - T[i] + .1) / .35) : 1), 0), color = x => TONE[x.tone] || TXT;
  if (p.kind === 'numbers') p.items.slice(0, 3).forEach((x, i) => pop(l, T[i], 540 + (i - (n - 1) / 2) * 313, y0 + 125, () => {
    const c = 540 + (i - (n - 1) / 2) * 313; box(c - 145, y0, 290, 250, 28, PANEL, LINE); const v = num(x.value), u = x.unit || '';
    font(96, 900); let z = 96, nw = g.measureText(v).width; font(36, 700); const uw = u ? g.measureText(u).width + 8 : 0; const k = Math.min(1, 262 / (nw + uw)); z *= k; nw *= k;
    if (LOG) LOG.push({ text: v + u, share: k, size: z }); const a = c - (nw + uw * k) / 2; txt(v, a, y0 + 135, z, { al: 'left', ...flat, c: color(x) }); txt(u, a + nw + 8 * k, y0 + 135, 36 * k, { al: 'left', ...flat, w: 700, c: SUB }); txt(x.label, c, y0 + 208, 36, { ...flat, w: 700, max: 262 });
  }));
  else if (p.kind === 'big') pop(l, T[0], 540, y0 + 95, () => { const x = p.items[0]; box(70, y0, 940, 190, 28, PANEL, LINE); txt(x.label, 540, y0 + 72, 42, { ...flat, w: 700, c: SUB, max: 860 }); txt(num(x.value) + (x.unit ? ' ' + x.unit : ''), 540, y0 + 150, 68, { ...flat, c: color(x), max: 860 }); });
  else if (p.kind === 'steps') p.items.forEach((x, i) => { const last = i === n - 1 && i % 2 === 0, c = last ? 540 : 300 + (i % 2) * 480, y = y0 + 38 + (i >> 1) * CHIP; pop(l, T[i], c, y, () => { box(c - 225, y - 38, 450, 76, 22, PANEL, LINE); g.fillStyle = TONE.neutral; g.beginPath(); g.arc(c - 178, y, 24, 0, 7); g.fill(); txt(i + 1, c - 178, y + 12, 32, { ...flat, c: '#15161a' }); txt(x.label, c - 135, y + 14, 38, { al: 'left', ...flat, w: 700, max: 340 }); }); });
  else {
    const step = p.kind === 'bars' ? BAR : ROW, h = step * grow + 36; pop(l, T[0], 540, y0 + h / 2, () => { box(70, y0, 940, h, 28, PANEL, LINE); for (let q = 1; q < grow; q++) { g.fillStyle = LINE; g.fillRect(110, y0 + 18 + q * step, 860, 1.5); } });
    const top = Math.max(...p.items.map(x => +x.value || 0), 1e-9);
    p.items.forEach((x, i) => pop(l, T[i], 540, y0 + 18 + (i + .5) * step, () => {
      const y = y0 + 18 + i * step;
      if (p.kind === 'bars') { txt(x.label, 110, y + 46, 36, { al: 'left', ...flat, w: 700, c: SUB, max: 600 }); const u = eo((l - T[i]) / 1); txt(num(typeof x.value === 'number' ? (Number.isInteger(x.value) ? Math.round(x.value * u) : x.value) : x.value) + (x.unit ? ' ' + x.unit : ''), 970, y + 74, 48, { al: 'right', ...flat, c: color(x), max: 250 }); box(110, y + 66, 580, 22, 11, 'rgba(255,255,255,.1)'); box(110, y + 66, Math.max(22, 580 * u * (+x.value || 0) / top), 22, 11, color(x)); }
      else { txt(x.label, 110, y + 64, 42, { al: 'left', ...flat, w: 700, c: SUB, max: 420 }); txt(num(x.value) + (x.unit ? ' ' + x.unit : ''), 970, y + 66, 46, { al: 'right', ...flat, c: color(x), max: 480 }); }
    }));
  }
}

// ---------- nhãn trên ảnh ----------
const project = (o, x, y) => { const v = new THREE.Vector3(x, y, .1); o.G.localToWorld(v); v.project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };
/** Điểm (x, y phần trăm trên ảnh gốc) → pixel màn hình, tính cả phần ảnh đang phóng trong thẻ. */
function spot(o, x, y) { const [x0, y0, cw, ch] = o.ph.crop; let u = (x / 100 - x0) / cw, v = (y / 100 - y0) / ch; if (o.view) { const [cx, cy, rx, ry] = o.view; u = (u - cx) / rx + .5; v = (v - cy) / ry + .5; } return project(o, (u - .5) * o.w, (.5 - v) * o.h); }
function points(o, t) {
  const list = o.shot.points || []; if (!list.length) return; const gone = 1 - ss(o.b - .45, o.b - .25, t), labels = list.filter(p => p.style !== 'box' && p.style !== 'ring');
  list.forEach((p, i) => {
    const a = o.a + .75 + i * .3, al = ss(a, a + .25, t) * gone; if (al <= 0) return; const [x, y] = spot(o, p.x, p.y); g.save(); g.globalAlpha = al;
    if (p.style === 'box') { const w = (p.w || 10) / 2, h = (p.h || 10) / 2, q = [[-w, -h], [w, -h], [w, h], [-w, h]].map(([dx, dy]) => spot(o, p.x + dx, p.y + dy)); g.globalAlpha = al * (.5 + .16 * Math.sin(t * 7)); g.fillStyle = '#ff3b2a'; g.beginPath(); q.forEach((c, j) => j ? g.lineTo(...c) : g.moveTo(...c)); g.closePath(); g.fill(); }
    else if (p.style === 'ring') { const e = spot(o, p.x + (p.w || 12) / 2, p.y), r = Math.hypot(e[0] - x, e[1] - y), s = -2.2 + (t - o.a) * 1.5; g.strokeStyle = TONE.neutral; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, s, s + 2.4); g.stroke(); g.translate(x + r * Math.cos(s + 2.4), y + r * Math.sin(s + 2.4)); g.rotate(s + 2.4 + Math.PI / 2); g.beginPath(); g.moveTo(-14, -14); g.lineTo(8, 0); g.lineTo(-14, 14); g.stroke(); }
    else { // nhãn nằm dưới ảnh, so le hai hàng để không đè nhau
      const k = labels.indexOf(p), n = labels.length, low = project(o, 0, -o.h / 2)[1]; g.font = '700 34px BVP'; const bw = Math.min(460, g.measureText(p.text || '').width + 48), lx = cl(n === 1 ? x : 540 + (k - (n - 1) / 2) * 320, bw / 2 + 40, W - bw / 2 - 40), ly = Math.min(low + 62 + (n > 2 && k % 2 ? 84 : 0), 1330);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); box(lx - bw / 2, ly - 32, bw, 64, 16, 'rgba(16,17,21,.94)', LINE); txt(p.text, lx, ly + 12, 34, { ...flat, w: 700, max: 412 });
    }
    g.restore();
  });
}

// ---------- lớp chữ của một khung ----------
const LOGO = D.brand_logo ? await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = D.brand_logo; }) : null;
function caption(s, l) {
  let j = -1; s.captions.forEach(([t], i) => { if (l >= t - .05) j = i; }); if (j < 0 || l >= s.dur - .1 && s !== END) return;
  const text = s.captions[j][1].replace(/,$/, ''); if (!text) return; const u = cl((l - s.captions[j][0] + .05) * 8), dy = -10 * (1 - u); g.save(); g.globalAlpha = u; font(48, 700);
  if (g.measureText(text).width <= 790) txt(text, 540, 1500 + dy, 48, { w: 700 });
  else { const w = text.split(' '); let cut = 1, best = 1e9; for (let i = 1; i < w.length; i++) { const e = Math.abs(g.measureText(w.slice(0, i).join(' ')).width - g.measureText(w.slice(i).join(' ')).width) - (/[,:]$/.test(w[i - 1]) ? 260 : 0); if (e < best) { best = e; cut = i; } } txt(w.slice(0, cut).join(' '), 540, 1462 + dy, 48, { w: 700, max: 790 }); txt(w.slice(cut).join(' '), 540, 1518 + dy, 48, { w: 700, max: 790 }); }
  g.restore();
}
function hud(s, l, t) {
  const c = TONE[s.tone] || TONE.neutral, p = D.product;
  if (s === HOOK) {
    pop(l, -OPEN, 540, 300, () => txt(p.name, 540, 340, 200, { max: LOGO ? 700 : 940, base: 130 })); pop(l, .1, 540, 420, () => txt(p.ask, 540, 425, 56, { c: TONE.neutral }));
    pop(l, Math.max(wallAt + 1, s.dur - 2.6), 540, 1335, () => txt(s.big, 540, 1375, 120));
  } else {
    const u = eo((l - .05) / .4), v = eo((l - .12) / .45); g.save(); g.globalAlpha = u; g.fillStyle = c; g.fillRect(70, 190, 10, 150); txt(s.label, 106, 226, 38, { al: 'left', w: 700, c, max: 880 }); g.restore();
    g.save(); g.beginPath(); g.rect(0, 236, W, 150); g.clip(); g.globalAlpha = v; txt(s.title, 104, 326 + 90 * (1 - v), 78, { al: 'left', max: LOGO ? 800 : 900 }); g.restore();
  }
  SCENES.forEach((_, i) => { const w = 940 / SCENES.length; box(70 + i * w, 112, w - 8, 5, 2, LINE); if (i <= s.i) box(70 + i * w, 112, (w - 8) * (i < s.i ? 1 : cl(l / s.dur)), 5, 2, TXT); });
  if (LOGO) g.drawImage(LOGO, 930, 176, 84, 84);
  for (const o of ITEMS) if (o.G.visible && o.s === s && !o.no) points(o, t);
  panel(s, l);
  if (s.source) { const a = ss(.8, 1.1, l); g.save(); g.globalAlpha = a; txt('Nguồn: ' + s.source, 540, 1380, 28, { w: 700, c: SUB, max: 940 }); g.restore(); }
  if (s === END) {
    const f = 1 - ss(askAt - .35, askAt - .1, l); if (f > 0) { g.save(); g.globalAlpha = f; [[s.phrases[1] ?? .8, 70, TONE.good, 'Nên xem nếu', s.yes], [s.phrases[2] ?? 1.6, 550, TONE.bad, 'Tìm món khác nếu', s.no]].forEach(([a, x, cc, head, list]) => { pop(l, a, x + 230, 1130, () => { box(x, 950, 460, 372, 28, PANEL, LINE); box(x + 36, 1026, 60, 6, 3, cc); txt(head, x + 36, 1010, 44, { al: 'left', ...flat, c: cc, max: 400 }); }); (list || []).slice(0, 3).forEach((q, i) => { const u = eo((l - a - .25 - i * .25) / .4); if (u <= 0) return; g.save(); g.globalAlpha *= u; txt(q, x + 36 + 24 * (1 - u), 1095 + i * 80, 40, { al: 'left', ...flat, w: 700, max: 396 }); g.restore(); }); }); g.restore(); }
    for (const o of ITEMS) if (o.no && o.G.visible) { const [x, y] = project(o, 0, -o.h / 2); pop(t, o.a + .5, x, y + 46, () => { g.fillStyle = TONE.neutral; g.beginPath(); g.arc(x, y + 46, 36, 0, 7); g.fill(); txt(o.no, x, y + 62, 46, { ...flat, c: '#15161a' }); }); }
    pop(l, askAt + (WALL.length > 1 ? .8 : .2), 540, 1355, () => txt(s.ask, 540, WALL.length > 1 ? 1372 : 1250, 90));
  }
  caption(s, l);
}

// ---------- một khung ----------
let fast = false;
const warm = t => SCENES.reduce((v, s) => s.tone === 'bad' ? Math.max(v, ss(s.t, s.t + .4, t) * (1 - ss(s.t + s.dur - .1, s.t + s.dur + .4, t))) : v, 0);
function world(t) {
  const red = warm(t); S.background.set('#131418').lerp(new THREE.Color('#1a0c0c'), red); halo.material.color.set('#666a76').lerp(new THREE.Color('#8a2218'), red); halo.scale.setScalar(1 + .05 * Math.sin(t * 1.3)); fast = false;
  for (const o of ITEMS) {
    const on = t >= o.a && t < o.b; o.G.visible = on; if (!on) continue; if (t - o.a < .42 || o.b - t < .36) fast = true;
    const [p, u, x] = place(o, t); o.G.position.set(p[0], p[1] + .25 * Math.sin(t * 1.6 + o.a), p[2]); o.G.rotation.set(p[3], p[4], p[5]); o.all.forEach(m => { m.material.opacity = m.userData.k * cl(u * 3) * (1 - x * x); });
    if (o.pan) { const z = mix(1.02, 1.12, ss(0, 1, (t - o.a) / (o.b - o.a))); let rx = 1, ry = 1; if (o.ph.ar > o.ar) rx = o.ar / o.ph.ar; else ry = o.ph.ar / o.ar; rx /= z; ry /= z; o.view = [.5, .5, rx, ry]; o.pan.repeat.set(rx, ry); o.pan.offset.set(.5 - rx / 2, .5 - ry / 2); }
  }
  DUST.forEach(q => { const [x, y, z, e] = q.userData.p; q.position.set(x + Math.sin(t + e * 9), -33 + ((y + t * (1 + e * 2)) % 66), z); q.material.color.set(red > .5 ? '#ff8a70' : '#ffe9c9'); });
  S.updateMatrixWorld(true); R.render(S, cam);
}
const soft = document.createElement('canvas'); soft.width = W / 4 + 80; soft.height = H / 4 + 80; const sg = soft.getContext('2d'), pad = document.createElement('canvas'); pad.width = soft.width; pad.height = soft.height; const pg = pad.getContext('2d');
const small = document.createElement('canvas'), mg = small.getContext('2d');
function draw(t) {
  g.imageSmoothingQuality = 'high'; world(t); const n = fast ? (Q < 1 ? 4 : 11) : 1; // vệt mờ lúc ảnh bay
  for (let i = 0; i < n; i++) { if (i) world(t - i / n / 65); g.globalAlpha = 1 / (i + 1); g.drawImage(R.domElement, 0, 0, W, H); } g.globalAlpha = 1; if (n > 1) world(t);
  pg.drawImage(out, 0, 0, pad.width, pad.height); pg.drawImage(out, 40, 40, W / 4, H / 4); sg.filter = 'contrast(1.7) brightness(.62) blur(9px)'; sg.drawImage(pad, 0, 0); g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = .1; g.drawImage(soft, 40, 40, W / 4, H / 4, 0, 0, W, H); g.restore();
  let q = g.createLinearGradient(0, 0, 0, 460); q.addColorStop(0, 'rgba(0,0,0,.72)'); q.addColorStop(.75, 'rgba(0,0,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 460);
  q = g.createLinearGradient(0, 1220, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = q; g.fillRect(0, 1220, W, 700);
  const [s, l] = at(t); hud(s, l, t); const f = cl((TOTAL - t) / .35); if (f < 1) { g.fillStyle = `rgba(0,0,0,${1 - f})`; g.fillRect(0, 0, W, H); }
}
window.frame = (t, scale = 2, q = .94) => { draw(t); if (scale >= 2) return out.toDataURL('image/jpeg', q); small.width = W * scale / 2; small.height = H * scale / 2; mg.drawImage(out, 0, 0, small.width, small.height); return small.toDataURL('image/jpeg', q); };

// ---------- tiếng động theo mốc hình (tên file trong sfx/, giây, dB) ----------
const SOUND = [];
for (const s of SCENES) {
  SOUND.push(['gio_dai', Math.max(0, s.t - .1), -23]);
  for (const o of ITEMS) if (o.s === s && o.a > s.t + .3 && !(o.shot && WALL.includes(o.shot))) SOUND.push(['gio', o.a - .2, -27]);
  if (s.panel?.items?.length) itemTimes(s, s.panel).forEach(t => SOUND.push([s.tone === 'bad' ? 'tram' : 'tach', s.t + t, s.tone === 'bad' ? -20 : -24]));
}
for (const o of ITEMS) if (WALL.includes(o.shot)) SOUND.push(['go' + (1 + ITEMS.indexOf(o) % 3), o.a + .35, -24]);
window.CUES = SOUND.filter(c => c[1] < TOTAL - .2).map(([name, t, gain]) => ({ name, t, gain }));

/** Chữ nào phải thu nhỏ quá mức thì báo: dưới 62% cỡ gốc là lỗi, dưới 78% là cảnh báo. Chữ thấp hơn vùng an toàn là lỗi. */
window.checkLayout = () => {
  const found = [], seen = new Set();
  for (const s of SCENES) for (let k = .12; k <= .96; k += .07) { LOG = []; world(s.t + s.dur * k); hud(s, s.dur * k, s.t + s.dur * k); for (const x of LOG) { const id = s.id + x.text; if (seen.has(id)) continue; if (x.low > FLOOR) { seen.add(id); found.push({ scene: s.id, level: 'blocking', issue: `Chữ nằm dưới vùng an toàn (y ${Math.round(x.low)} > ${FLOOR})`, text: x.text }); continue; } if (x.share >= .78) continue; seen.add(id); found.push({ scene: s.id, level: x.share < .62 ? 'blocking' : 'warning', issue: `Chữ dài quá, bị thu còn ${Math.round(x.share * 100)}%`, text: x.text }); } LOG = null; }
  return found;
};
// Ảnh tĩnh để duyệt: mỗi ảnh sản phẩm một khung, lúc bảng và nhãn của nó đã hiện; thêm bức tường màu.
window.STILLS = [...ITEMS.filter(o => !WALL.includes(o.shot)).map(o => o.a + (o.b - o.a) * .8), ...(WALL.length > 1 ? [HOOK.dur - .5, TOTAL - .6] : [])].map(t => +Math.min(t, TOTAL - .4).toFixed(2)).sort((a, b) => a - b);
window.ready = true;
