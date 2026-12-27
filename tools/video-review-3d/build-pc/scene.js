// Trang dựng kiểu hình "3D" của một tập Săn sale Build PC (docs/decisions/2026-12-25-buildpc-3d-look.md). Dữ liệu: /__data.json {ep, model}.
// Mọi thứ là hàm của thời gian: window.frame(t) trả về một khung JPEG. Món hàng là một khối duy nhất suốt video, chỉ đổi góc nhìn:
// mô hình 3D của kho linh kiện Ráp PC khi có, không thì ảnh sản phẩm có bề dày; quạt đã đánh dấu thì quay.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { isCutout } from '../config.js';
import { FLOOR, board, dealAt, phrases, scenesOf } from './config.js';

const W = 1080, H = 1920, { ep: EP, model: MODEL } = await (await fetch('/__data.json')).json();
const Q = +(new URLSearchParams(location.search).get('q') || 0.8);
await Promise.all(['900 40px BVP', '700 40px BVP'].map(f => document.fonts.load(f, 'Ổ đĩa ữ ₫')));

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const eo = x => 1 - Math.pow(1 - cl(x), 4), back = x => { x = cl(x) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
const inout = x => { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const TURN = 2 * Math.PI;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------- thời gian ----------
const SCENES = scenesOf(EP), TOTAL = window.TOTAL = SCENES.reduce((n, s) => n + s.dur, 0), BOARD = board(EP);
window.SCENES = SCENES.map(s => ({ key: s.id, start: s.t, dur: s.dur }));
for (const s of SCENES) { s.phrases = phrases(s); if (s.kind === 'price') s.deal = dealAt(s, EP.dealPrice); if (s.kind === 'outro') s.lock = Math.max(1.1, s.dur * .27); }
const at = t => { let i = SCENES.length - 1; while (i && t < SCENES[i].t) i--; return [SCENES[i], t - SCENES[i].t]; };
const HIT = .95; // giây từ lúc giá chạy tới lúc dừng và nổ hạt
const plain = text => String(text || '').replace(/\*/g, '');

// ---------- sân khấu ----------
const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W * Q, H * Q, false);
const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, W / H, 1, 700); cam.position.z = 100; S.background = new THREE.Color();
S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .55;
for (const [c, power, x, y, z] of [['#fff1dc', 1.7, 25, 40, 60], ['#ff8a2a', .7, -60, 15, -20], ['#7fb6ff', .4, 60, 10, -25]]) { const l = new THREE.DirectionalLight(c, power); l.position.set(x, y, z); S.add(l); }
const sweep = new THREE.PointLight('#fff', 0, 60, 1.2); S.add(sweep);
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const glow = paint(512, 512, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
const halo = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0, 6, -70); halo.renderOrder = -9; S.add(halo);
const DUST = Array.from({ length: 20 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .2, color: '#ffe9c9' })); s.scale.setScalar(.3 + rnd() * .8); s.userData.p = [(rnd() - .5) * 50, rnd() * 66, -25 - rnd() * 20, rnd()]; s.renderOrder = -8; S.add(s); return s; });

// ---------- ảnh ----------
const image = async url => { const im = new Image(); im.src = url; try { await im.decode(); } catch { throw new Error('không mở được ảnh ' + url); } return im; };
const textured = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
/** Ảnh của tập: nền trong thì cắt sát món (`crop` giữ chỗ cho điểm chỉ và quạt theo ảnh gốc), ảnh thường để nguyên, thành thẻ. */
async function photo(url) {
  const im = await image(url), k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'), w = c.width = Math.round(im.width * k), h = c.height = Math.round(im.height * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h).data, a = (i, j) => px[(j * w + i) * 4 + 3], cut = isCutout(a, w, h);
  let out = c, crop = [0, 0, 1, 1];
  if (cut) {
    let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (a(i, j) > 24) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    if (x1 > x0 && y1 > y0) { x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); const cw = Math.min(w, x1 + 3) - x0, ch = Math.min(h, y1 + 3) - y0; out = document.createElement('canvas'); out.width = cw; out.height = ch; out.getContext('2d').drawImage(c, -x0, -y0); crop = [x0 / w, y0 / h, cw / w, ch / h]; }
  }
  return { t: textured(out), ar: out.width / out.height, cut, crop };
}
const rounded = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); const q = new THREE.ShapeGeometry(s, 12), p = q.attributes.position, u = q.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return q; };
let order = 0;
/** Khối của một ảnh, rộng tối đa `room` đơn vị: món nền trong có bề dày (nhiều lớp cùng hình), ảnh thường là thẻ bo góc. */
function slab(ph, room) {
  const G = new THREE.Group(), w = Math.min(room[0], room[1] * ph.ar), h = w / ph.ar;
  const add = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: 2, ...o })); m.renderOrder = ++order; G.add(m); return m; };
  if (ph.cut) { const n = 8, deep = 1.5 * w / 32; for (let i = n; i > 0; i--) add(new THREE.PlaneGeometry(w, h), { map: ph.t, color: new THREE.Color().setScalar(mix(.6, .28, i / n)) }).position.z = -deep * i / n; add(new THREE.PlaneGeometry(w, h), { map: ph.t }); }
  else { add(rounded(w + .5, h + .5, 1.4), { color: '#fff' }).position.z = -.05; add(rounded(w, h, 1.2), { map: ph.t }); }
  Object.assign(G.userData, { w, h, ph }); return G;
}
const spot = (o, x, y) => { const [x0, y0, cw, ch] = o.userData.ph.crop; return [((x - x0) / cw - .5) * o.userData.w, (.5 - (y - y0) / ch) * o.userData.h]; };

// ---------- quạt ----------
const SPIN = [], WIND = [];
const wind = (parent, x, y, r, z) => { for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.1, 2.2), new THREE.MeshBasicMaterial({ color: '#bfe2ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: 2, opacity: 0 })); m.rotation.x = Math.PI / 2; m.userData = { x, y, z, r: r * (.35 + .6 * rnd()), a: rnd() * TURN, p: rnd() }; m.renderOrder = 900; parent.add(m); WIND.push(m); } };
/** Quạt trên ảnh: vòng cánh là hình bầu dục (phần trăm của ảnh gốc, như FanPicker lưu); hình đứng yên, ảnh bên trong chạy vòng quanh trục. */
function photoFan(o, f) {
  const RINGS = 10, STEPS = 72, tilt = (f.tilt || 0) * Math.PI / 180, { ar } = o.userData.ph, [, , cw, ch] = o.userData.ph.crop, shape = ar * ch / cw; // rộng/cao của ảnh gốc
  const edge = a => { const x = f.w / 200 * Math.cos(a) * shape, y = f.h / 200 * Math.sin(a); return [f.x / 100 + (x * Math.cos(tilt) - y * Math.sin(tilt)) / shape, f.y / 100 + x * Math.sin(tilt) + y * Math.cos(tilt)]; };
  const hub = [(f.hub_x ?? f.x) / 100, (f.hub_y ?? f.y) / 100], point = (r, a) => { const e = edge(a); return [mix(hub[0], e[0], r), mix(hub[1], e[1], r)]; };
  const pos = [], index = []; for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= STEPS; j++) { const p = spot(o, ...point(i / RINGS, j / STEPS * TURN)); pos.push(p[0], p[1], 0); if (i && j) { const a = i * (STEPS + 1) + j; index.push(a, a - 1, a - STEPS - 1, a - 1, a - STEPS - 2, a - STEPS - 1); } }
  for (let lag = 0; lag < 3; lag++) {
    const geo = new THREE.BufferGeometry(), uv = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (STEPS + 1) * 2), 2); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', uv); geo.setIndex(index);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: o.userData.ph.t, transparent: true, depthWrite: false, opacity: 1 / (lag + 1), side: 2 })); m.position.z = .06 + lag * .01; m.renderOrder = ++order; o.add(m);
    const [x0, y0, w0, h0] = o.userData.ph.crop; SPIN.push(n => { const turn = n - lag * .05; for (let i = 0, k = 0; i <= RINGS; i++) for (let j = 0; j <= STEPS; j++) { const p = point(i / RINGS, j / STEPS * TURN + turn); uv.setXY(k++, (p[0] - x0) / w0, 1 - (p[1] - y0) / h0); } uv.needsUpdate = true; });
  }
  const c = spot(o, ...hub), e = spot(o, ...edge(0)); wind(o, c[0], c[1], Math.hypot(e[0] - c[0], e[1] - c[1]), .3);
}
/** Card đồ họa của kho Ráp PC (parts/<id>, số đo ở part.json): cùng cách dựng với tools/video-rap-pc/scene.js. */
async function card3d() {
  const G = new THREE.Group(), geo = (await (await fetch('/__part/part.json')).json()).geo, TX = {};
  for (const n of ['gpu', 'gpub', 'gput']) { const t = await new THREE.TextureLoader().loadAsync(`/__part/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; TX[n] = t; }
  const mat = (n, o = {}) => new THREE.MeshStandardMaterial({ map: TX[n], emissive: '#fff', emissiveMap: TX[n], emissiveIntensity: .1, roughness: .5, metalness: .3, alphaTest: .4, side: 2, ...o });
  const ph = (n, w, h, x, y, z, rx, ry, rz, uv) => { const q = new THREE.PlaneGeometry(w, h), a = q.attributes.uv; if (uv) for (let i = 0; i < 4; i++) a.setXY(i, a.getX(i) ? uv[2] : uv[0], a.getY(i) ? 1 - uv[1] : 1 - uv[3]); const m = new THREE.Mesh(q, mat(n)); m.rotation.set(rx, ry, rz); m.position.set(x, y, z); G.add(m); };
  const block = (w, h, d, x, y, z, c, me, r) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, metalness: me, roughness: r })); m.position.set(x, y, z); G.add(m); };
  const k = geo.px_per_cm, [GW, GH] = geo.size, SY = geo.shroud_y, [x0, x1, by] = geo.body, mid = (x0 + x1) / 2, long = (x1 - x0) / k, ix = x => (x - geo.contact[0]) / k, iy = y => (geo.contact[1] - y) / k, cx = ix(GW / 2), cy = iy(GH / 2), cut = SY / GH, T = geo.thick_cm;
  ph('gpu', GW / k, GH / k * cut, cx, iy(SY / 2), T - .4, 0, 0, 0, [0, 0, 1, cut]); ph('gpu', GW / k, GH / k, cx, cy, .02, 0, 0, 0);
  block(long - .4, SY / k - .6, T - .8, ix(mid), iy(SY / 2), (T - .4) / 2, '#1b1c20', .4, .45); block(long - 1.5, 1.1, .14, ix(mid), 1.1, 0, '#0f1113', .1, .6);
  const b = geo.back, kb = b.px_per_cm; ph('gpub', b.size[0] / kb, b.size[1] / kb, (b.size[0] / 2 - b.contact[0]) / kb, (b.size[1] / 2 - b.contact[1]) / kb, -.28, 0, Math.PI, Math.PI);
  ph('gput', long, T, ix(mid), iy(by) + .02, T / 2 - .25, -Math.PI / 2, 0, 0); block(.12, GH / k * .84, T - .3, ix(x0 - 15), cy, T / 2 - .25, '#3a3c42', .5, .6);
  for (const [fx, fy, r] of geo.fans) {
    const q = new THREE.CircleGeometry(r, 72), a = q.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, (fx + (a.getX(i) - .5) * 2 * r * k) / GW, 1 - (fy - (a.getY(i) - .5) * 2 * r * k) / GH);
    for (let lag = 0; lag < 4; lag++) { const m = new THREE.Mesh(q, mat('gpu', { alphaTest: 0, side: 0, emissiveIntensity: .16, transparent: lag > 0, opacity: 1 / (lag + 1), depthWrite: !lag })); m.position.set(ix(fx), iy(fy), T - .36 + lag * .012); m.renderOrder = 800 + lag; G.add(m); SPIN.push(n => { m.rotation.z = -(n - lag * .03); }); }
    wind(G, ix(fx), iy(fy), r, T);
  }
  G.children.forEach(m => m.position.add(new THREE.Vector3(-cx, -cy, -T / 2 + .25)));
  WIND.forEach(m => { m.userData.x -= cx; m.userData.y -= cy; m.userData.z -= T / 2; }); const out = new THREE.Group(); G.scale.setScalar(29 / (GW / k)); out.add(G); return out;
}

// ---------- món hàng: một khối, góc nhìn theo cảnh ----------
const HERO = MODEL ? await card3d() : EP.photo ? slab(await photo('/__file/' + EP.photo), [31, 19.5]) : null;
if (HERO) { S.add(HERO); if (!MODEL) (EP.fans || []).forEach(f => photoFan(HERO, f)); }
for (const s of SCENES) if (s.feature?.photo) { // ảnh hoặc clip riêng của cảnh Tính năng
  const f = s.feature, n = f.video ? f.frames : 0, first = await photo(n ? `/__clip/${s.id}/0` : '/__file/' + f.photo); s.own = slab(first, [31, 21]); s.own.visible = false; S.add(s.own);
  if (n) { s.film = await Promise.all(Array.from({ length: n }, (_, i) => image(`/__clip/${s.id}/${i}`))); const c = document.createElement('canvas'); c.width = s.film[0].width; c.height = s.film[0].height; s.screen = { g: c.getContext('2d'), t: textured(c) }; s.own.children.at(-1).material.map = s.screen.t; }
}
// [cỡ, nghiêng x, xoay y, nghiêng z]; khối 3D xoay ra được mặt lưng và cạnh trên, ảnh phẳng chỉ xoay nhẹ
const VIEWS = MODEL
  ? { front: [1.1, .08, -.42, .03], angle: [1.08, -.1, .3, -.04], top: [1.1, .98, -.3, .05], back: [1.08, .05, Math.PI + .38, 0] }
  : { front: [1, .05, -.32, .02], angle: [1.05, -.08, .34, -.03], top: [1, .3, -.3, .04], back: [1, .06, .42, .02] };
const KEYS = []; { // mỗi mốc là một góc nhìn mới; xoay luôn tiến về phía trước
  const heights = { hook: 6.5, product: 8.3, price: 9.4, feature: 8.2, fit: 8.5, outro: 5, intro: 5 }; let last = 0;
  const push = (t, view, s) => { const v = VIEWS[view]; let ry = v[2]; while (MODEL && ry < last - 1.2) ry += TURN; last = ry; KEYS.push({ t, s, v: [v[0] * (s.kind === 'price' ? .82 : .9), v[1], ry, v[3], 0, heights[s.kind]] }); };
  for (const s of SCENES) {
    if (s.kind === 'intro') continue;
    if (s.kind === 'hook') { push(s.t, 'front', s); if (s.dur > 2.8) push(s.t + s.dur * .55, 'top', s); } else if (s.kind === 'product') { push(s.t, 'angle', s); if (s.dur > 3) push(s.t + s.dur * .55, 'back', s); }
    else if (s.kind === 'price') { push(s.t, 'front', s); push(s.t + s.deal, 'angle', s); } else if (s.kind === 'feature') { if (!s.own) push(s.t, ['top', 'back', 'angle'][+s.id.slice(1) % 3], s); } else push(s.t, s.kind === 'fit' ? 'angle' : 'front', s);
  }
}
/** Cỡ để cả khối nằm trong ô 460 × 190 trên bảng, dưới dòng tên ô: món cao như mainboard thì nhỏ lại hơn card. */
const FIT = MODEL ? .24 : HERO ? Math.min(.24, 3.7 / HERO.userData.h) : 0;
const tile = i => [70 + (i % 2) * 480, 410 + (i >> 1) * 206]; // góc trái-trên ô thứ i trên bảng
const SEAT = (([x, y]) => [(x + 262 - 540) / 30.4, (960 - y - 124) / 30.4])(tile(BOARD.step));
const fanTurn = t => SCENES.reduce((n, s) => { const a = s.kind === 'price' ? s.t + s.deal : s.kind === 'outro' ? s.t + s.lock : s.kind === 'hook' ? s.t : 1e9; return n + 11 * ss(a, a + 1.6, t); }, t * 5.5);
function hero(t) {
  let i = KEYS.length - 1; while (i && t < KEYS[i].t) i--; const K = KEYS[i], prev = KEYS[i - 1], [scene, l] = at(t), w = t - K.t, u = inout(w / .95);
  HERO.visible = t >= KEYS[0].t && !(scene.kind === 'feature' && scene.own);
  let v = K.v.map((x, j) => prev ? mix(prev.v[j], x, u) : x);
  if (!prev) { const e = eo((w + .5) / 1.5); v[0] *= mix(.15, 1, e); v[2] -= (1 - e) * (MODEL ? 8 : 2.4); v[5] -= (1 - e) * 10; }
  v[2] += (MODEL ? .34 : .16) * Math.sin(w * .95) * Math.min(1, w / 1.2); v[1] += .06 * Math.sin(t * 1.3); v[5] += .5 * Math.sin(t * 1.7); v[3] += .025 * Math.sin(t * 1.1); v[0] *= 1 + .05 * ss(0, 5, w) + (prev && u < 1 ? .1 * Math.sin(Math.PI * u) : 0);
  if (scene.kind === 'outro') { const k = inout((l - scene.lock + .3) / .9), spin = MODEL ? Math.ceil(v[2] / TURN) * TURN + TURN : 0, seat = [FIT, .1, spin + .3 * Math.sin((l - scene.lock) * 1.6), 0, ...SEAT]; v = v.map((x, j) => mix(x, seat[j], k)); }
  if (scene.kind === 'price') { const d = l - scene.deal - HIT; if (d > 0 && d < .5) { const e = Math.exp(-d * 8); v[0] *= 1 + .12 * e; v[3] += .05 * Math.sin(d * 60) * e; } }
  HERO.scale.setScalar(v[0]); HERO.rotation.set(v[1], v[2], v[3]); HERO.position.set(v[4], v[5], 0);
  const n = fanTurn(t); if (HERO.visible) SPIN.forEach(f => f(n));
  for (const m of WIND) { const d = m.userData, k = (t * 1.5 + d.p) % 1, a = d.a - t * 1.6; m.visible = scene.kind !== 'outro'; m.position.set(d.x + Math.cos(a) * d.r * (1 + k * .35), d.y + Math.sin(a) * d.r * (1 + k * .35), d.z + k * 9); m.material.opacity = .5 * Math.sin(Math.PI * k); }
}
function world(t) {
  const [s, l] = at(t), warm = { hook: .75, price: 1, outro: 1, intro: 1 }[s.kind] ?? .25;
  S.background.set('#131418'); halo.material.color.set('#666a76').lerp(new THREE.Color('#b4581a'), warm); halo.scale.setScalar(1 + .05 * Math.sin(t * 1.3));
  DUST.forEach(q => { const [x, y, z, e] = q.userData.p; q.position.set(x + Math.sin(t + e * 9), -33 + ((y + t * (1 + e * 2)) % 66), z); });
  const w = (t * .55) % 1.6; sweep.position.set(mix(-30, 30, w), 14, 24); sweep.intensity = 230 * Math.sin(Math.PI * cl(w));
  if (HERO) hero(t);
  for (const o of SCENES) if (o.own) { const on = o === s; o.own.visible = on; if (!on) continue; const u = eo(l / .6), x = Math.pow(cl((l - s.dur + .3) / .3), 3), side = +s.id.slice(1) % 2 ? 1 : -1; o.own.position.set(side * (46 * (1 - u) - 46 * x), 8.2 + .3 * Math.sin(t * 1.6), 0); o.own.rotation.set(.04 * Math.sin(t * 1.2), side * (.22 - .3 * l / s.dur) - side * (1 - u), .015 * side); o.own.scale.setScalar(1 + .05 * l / s.dur); if (s.film) { const im = s.film[Math.floor(l * 30) % s.film.length]; s.screen.g.drawImage(im, 0, 0); s.screen.t.needsUpdate = true; } }
  S.updateMatrixWorld(true); R.render(S, cam);
}

// ---------- chữ ----------
const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
const SUB = '#b9bcc6', PANEL = 'rgba(16,17,21,.86)', LINE = 'rgba(255,255,255,.16)', INK = '#15161a', AMBER = '#ffbe5c', HOT = '#ffb02e', GREEN = '#62e59a', RED = '#ff4a35', GOLD = '#ffd23e', flat = { shadow: false };
let LOG = null;
const vnd = v => Math.round(v).toLocaleString('vi-VN') + 'đ';
function font(z, w) { g.font = `${w} ${z}px BVP`; g.letterSpacing = (z > 70 ? -z * .03 : 0) + 'px'; g.fontKerning = 'none'; g.wordSpacing = (z > 70 ? z * .05 : 0) + 'px'; }
function txt(s, x, y, z, o = {}) {
  s = String(s ?? ''); if (!s) return;
  g.save(); const max = o.max || 960, w = o.w || 900, full = z; font(z, w); const need = g.measureText(s).width; if (need > max) { z *= max / need; font(z, w); }
  if (LOG) LOG.push({ text: s, share: Math.min(1, z / (o.base || full)), low: y + z * .25 });
  g.textAlign = o.al || 'center'; if (o.shadow !== false) { g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = z * .35; g.shadowOffsetY = 2; } g.fillStyle = o.c || '#fff'; g.fillText(s, x, y); g.restore();
}
/** Chữ dài xuống hai dòng cân nhau quanh y. */
function two(s, x, y, z, o) { s = String(s ?? ''); font(z, o.w || 900); if (g.measureText(s).width <= o.max) return txt(s, x, y, z, o); const w = s.split(' '); let cut = 1, best = 1e9; for (let i = 1; i < w.length; i++) { const e = Math.abs(g.measureText(w.slice(0, i).join(' ')).width - g.measureText(w.slice(i).join(' ')).width); if (e < best) { best = e; cut = i; } } txt(w.slice(0, cut).join(' '), x, y - z * .62, z, o); txt(w.slice(cut).join(' '), x, y + z * .62, z, o); }
const box = (x, y, w, h, r, c, s, lw = 2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
const pop = (l, a, x, y, f) => { const u = (l - a) / .3; if (u <= 0) return; const s = back(u); g.save(); g.globalAlpha *= cl(u * 2.5); g.translate(x, y); g.scale(s, s); g.translate(-x, -y); f(); g.restore(); };
const pill = (text, y) => { box(170, y - 62, 740, 92, 46, RED); txt(text, 540, y, 46, { ...flat, max: 690 }); };
const tick = (x, y) => { g.strokeStyle = GREEN; g.lineWidth = 10; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y + 18); g.lineTo(x + 50, y - 18); g.stroke(); };
const EPISODE = `TẬP ${EP.tap}/8`;

function heading(l, label, title) {
  const u = eo((l - .05) / .4), v = eo((l - .12) / .45); g.save(); g.globalAlpha = u; g.fillStyle = AMBER; g.fillRect(70, 190, 10, 150); txt(`${EPISODE} · ${label}`, 106, 226, 38, { al: 'left', w: 700, c: AMBER, max: 880 }); g.restore();
  g.save(); g.beginPath(); g.rect(0, 236, W, 150); g.clip(); g.globalAlpha = v; txt(title, 104, 326 + 90 * (1 - v), 78, { al: 'left', max: 900 }); g.restore();
}
function strip(l) { // 8 món: đã săn, tập này, còn lại
  BOARD.slots.forEach((x, i) => { const c = 540 + (i - 3.5) * 118, done = x.state === 'done', now = x.state === 'now'; pop(l, .25 + i * .07, c, 1110, () => { if (now) { g.save(); g.shadowColor = '#ff8a1f'; g.shadowBlur = 34 + 14 * Math.sin(l * 6); } box(c - 53, 1060, 106, 100, 20, done ? 'rgba(20,60,42,.95)' : now ? HOT : 'rgba(30,31,38,.9)', done ? GREEN : now ? '#fff' : LINE, 3); if (now) g.restore(); const k = now ? INK : done ? '#fff' : '#7d818d'; txt(x.short, c, 1102, 28, { ...flat, c: k, max: 94 }); txt(done ? '✓' : now ? 'NAY' : '?', c, 1144, 32, { ...flat, c: done ? GREEN : k }); }); });
}
function rows(l, list, y, dur) { list.forEach((x, i) => pop(l, .35 + i * Math.min(.45, dur * .14), 540, y + i * 112 + 48, () => { box(70, y + i * 112, 940, 96, 26, PANEL, LINE); g.save(); g.translate(104, y + i * 112 + 50); g.scale(.72, .72); tick(0, 0); g.restore(); txt(x, 176, y + i * 112 + 64, 46, { al: 'left', ...flat, max: 800 }); })); }
function price(s, l) {
  const y = 990, b = s.deal, end = b + HIT, o = EP.oldPrice, d = EP.dealPrice;
  pop(l, .25, 540, y + 215, () => { box(60, y, 960, 430, 36, 'rgba(18,12,10,.9)', 'rgba(255,150,60,.55)', 3); txt('GIÁ THAM KHẢO', 540, y + 48, 32, { ...flat, w: 700, c: SUB }); txt(vnd(o), 540, y + 118, 62, { ...flat, w: 700, c: '#d6d8de' }); });
  const k = eo((l - b + .35) / .3); if (k > 0) { font(62, 700); const w = g.measureText(vnd(o)).width + 40; g.strokeStyle = RED; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(540 - w / 2, y + 104); g.lineTo(540 - w / 2 + w * k, y + 90); g.stroke(); }
  if (l <= b) return;
  const u = ss(b, end, l), v = mix(o, d, 1 - Math.pow(1 - u, 3)), z = 138 * (1 + .16 * Math.sin(Math.PI * cl((l - end) / .35))); g.save(); g.shadowColor = '#ff7a1a'; g.shadowBlur = 44; font(z, 900); g.textAlign = 'center'; g.fillStyle = GOLD; const text = vnd(u >= 1 ? d : Math.round(v / 1000) * 1000), need = g.measureText(text).width; if (need > 900) font(z * 900 / need, 900); g.fillText(text, 540, y + 270); g.restore();
  pop(l, end + .1, 540, y + 355, () => { g.save(); g.translate(540, y + 355); g.rotate(-.02); box(-330, -44, 660, 88, 20, RED); txt('GIẢM ' + vnd(o - d), 0, 20, 58, { ...flat, max: 600 }); g.restore(); });
  const q = l - end; if (q > 0 && q < 1.3) for (let i = 0; i < 70; i++) { const h1 = Math.sin(i * 127.1) * 43758.5, r1 = h1 - Math.floor(h1), h2 = Math.sin(i * 311.7) * 24634.6, r2 = h2 - Math.floor(h2), an = r1 * TURN, e = (380 + r2 * 900) * (1 - Math.exp(-q * 3)); g.save(); g.globalAlpha = 1 - q / 1.3; g.translate(540 + Math.cos(an) * e, y + 225 + Math.sin(an) * .75 * e + 420 * q * q); g.rotate(q * 9 + i); g.fillStyle = [GOLD, '#ff7a1a', RED, '#fff'][i % 4]; g.fillRect(-9, -4, 18, 8); g.restore(); }
  if (EP.stamp) pop(l, end + .35, 860, y - 40, () => { g.save(); g.translate(860, y - 6); g.rotate(-.12); box(-190, -44, 380, 84, 16, INK, HOT, 5); txt(EP.stamp, 0, 18, 44, { ...flat, c: HOT, max: 340, base: 34 }); g.restore(); });
}
function finale(s, l) { // bảng bộ máy: món tập này bay vào ô của nó, tổng tiền cộng thêm, ô tập sau sáng
  const lit = l > s.lock + .55, late = s.lock + Math.max(1.2, (s.dur - s.lock) * .4);
  BOARD.slots.forEach((x, i) => {
    const [tx, ty] = tile(i), now = x.state === 'now', done = x.state === 'done';
    pop(l, Math.max(.1, s.lock - .85) + i * .05, tx + 230, ty + 95, () => {
      if (now && lit) { g.save(); g.shadowColor = '#ff8a1f'; g.shadowBlur = 50 + 18 * Math.sin(l * 6); box(tx, ty, 460, 190, 28, HERO ? null : 'rgba(16,17,21,.78)', HOT, 7); g.restore(); } else box(tx, ty, 460, 190, 28, done ? 'rgba(20,40,32,.88)' : 'rgba(16,17,21,.78)', done ? 'rgba(98,229,154,.5)' : LINE, 3);
      const c = done ? GREEN : now && lit ? HOT : '#7d818d'; box(tx + 22, ty + 16, 50, 50, 14, c); txt(i + 1, tx + 47, ty + 54, 34, { ...flat, c: '#111317' }); txt(x.slot, tx + 88, ty + 53, 34, { al: 'left', ...flat, c, max: 260 });
      if (done) { txt(x.name, tx + 26, ty + 122, 46, { al: 'left', ...flat, max: 400, base: 30 }); tick(tx + 384, ty + 42); txt('Đã săn', tx + 26, ty + 166, 28, { al: 'left', ...flat, w: 700, c: GREEN }); }
      else if (now) { if (!HERO && lit) txt(x.name, tx + 26, ty + 132, 46, { al: 'left', ...flat, max: 400, base: 30 }); }
      else if (x.state === 'next' && l > late) txt('TẬP SAU', tx + 230, ty + 144, 56, { ...flat, c: HOT }); else txt('?', tx + 230, ty + 150, 74, { ...flat, c: '#565a66' });
    });
  });
  const a = s.lock + .6, u = ss(a, a + .8, l); pop(l, s.lock - .3, 540, 1290, () => { box(70, 1240, 940, 96, 30, 'rgba(18,12,10,.92)', 'rgba(255,176,46,.6)', 3); txt('Bộ máy tới giờ', 110, 1301, 38, { al: 'left', ...flat, w: 700, c: SUB }); txt(vnd(u >= 1 ? BOARD.after : Math.round(mix(BOARD.before, BOARD.after, u) / 1000) * 1000), 970, 1308, 58, { al: 'right', ...flat, c: GOLD, max: 520 }); });
  const [p, q] = EP.poll || [], ask = EP.variants?.outro === 'poll' && p && q && p !== q ? `${p} hay ${q}?` : EP.next ? `Tập sau: ${EP.next}` : ''; pop(l, late + .3, 540, 1390, () => txt(ask, 540, 1408, 54, { c: HOT }));
}
function intro(s, l) { // tập 1: tên series và tám ô trống hiện dần
  const all = s.id === 'intro', n = all || s.beat === 2 ? 8 : s.beat === 1 ? 4 : 0; pop(l, .05, 540, 620, () => { txt('SĂN SALE', 540, 600, 190, { max: 960 }); txt('BUILD PC', 540, 800, 190, { max: 960, c: HOT }); }); pop(l, .4, 540, 340, () => pill(EP.intro.header, 350));
  BOARD.slots.slice(0, n).forEach((x, i) => { const c = 180 + (i % 4) * 240, y = 1010 + (i >> 2) * 210; pop(l, .6 + i * .1, c, y + 90, () => { box(c - 105, y, 210, 180, 26, PANEL, x.state === 'now' ? HOT : LINE, x.state === 'now' ? 6 : 2); txt(x.short, c, y + 76, 44, { ...flat, max: 180 }); txt('?', c, y + 148, 60, { ...flat, c: '#7d818d' }); }); });
}
function pointer(o, p, label, l) { if (!p || !label || !o?.visible) return; const a = ss(.8, 1.1, l); if (!a) return; const v = new THREE.Vector3(...spot(o, p.x, p.y), .1); o.localToWorld(v); v.project(cam); const x = (v.x + 1) * W / 2, y = (1 - v.y) * H / 2; g.save(); g.globalAlpha = a; font(36, 700); const bw = Math.min(520, g.measureText(label).width + 56), lx = cl(x, bw / 2 + 50, W - bw / 2 - 50), ly = 1040; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.stroke(); g.fillStyle = HOT; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); box(lx - bw / 2, ly - 34, bw, 68, 16, 'rgba(16,17,21,.95)', HOT); txt(label, lx, ly + 13, 36, { ...flat, w: 700, max: 470 }); g.restore(); }
/** Vẽ lại riêng món hàng lên trên bảng, để lúc bay nó luôn nằm trước các ô. */
function front() { if (!HERO) return; const bg = S.background; S.background = null; R.setClearColor(0, 0); halo.visible = false; DUST.forEach(q => { q.visible = false; }); R.render(S, cam); g.drawImage(R.domElement, 0, 0, W, H); S.background = bg; halo.visible = true; DUST.forEach(q => { q.visible = true; }); }
function hud(s, l) {
  const slot = BOARD.slots[BOARD.step].slot;
  if (s.kind === 'intro') intro(s, l);
  else if (s.kind === 'hook') { pop(l, -.4, 540, 300, () => txt(EP.hook[0], 540, 330, 170, { max: 940, base: 110 })); pop(l, .1, 540, 420, () => txt(plain(EP.brand), 540, 420, 50, { c: AMBER, base: 34 })); strip(l); pop(l, .02, 540, 1220, () => pill(`SĂN SALE BUILD PC · ${EPISODE}`, 1252)); pop(l, Math.min(1.1, s.dur * .4), 540, 1360, () => txt(`${EP.hook[1]} ${EP.hook[2]}`, 540, 1402, 110, { base: 80 })); }
  else if (s.kind === 'product') { heading(l, slot, EP.shortName || plain(EP.brand)); rows(l, EP.specs.slice(0, 3), 1070, s.dur); if (!MODEL) pointer(HERO, EP.point, EP.callout?.label, l); }
  else if (s.kind === 'price') { heading(l, 'Giá deal', EP.shortName || plain(EP.brand)); price(s, l); }
  else if (s.kind === 'feature') { const f = s.feature; heading(l, f.star ? 'Tính năng ăn tiền' : 'Tính năng', f.label); if (f.sub) pop(l, .5, 540, 1190, () => { box(70, 1080, 940, f.star ? 260 : 220, 32, PANEL, f.star ? HOT : LINE, f.star ? 5 : 2); two(f.sub, 540, f.star ? 1240 : 1216, f.star ? 88 : 74, { ...flat, max: 860, c: GREEN }); }); if (s.own) pointer(s.own, f.point, f.sub, l); }
  else if (s.kind === 'fit') { heading(l, 'Hợp với ai', 'Dành cho anh em'); rows(l, EP.fit.tags, 1050, s.dur); if (EP.fit.note) pop(l, .9, 540, 1410, () => txt(EP.fit.note, 540, 1424, 42, { w: 700, c: AMBER, max: 900 })); }
  else { heading(l, 'Tiến độ bộ máy', EP.tap === 8 ? 'Đủ bộ 8 món' : `Mở khóa món thứ ${EP.tap}`); finale(s, l); front(); }
  // bên phải logo góc trái (tools/video-styles/logo)
  SCENES.forEach((x, i) => { const w = 730 / SCENES.length; box(290 + i * w, 112, w - 8, 5, 2, LINE); if (i <= s.i) box(290 + i * w, 112, (w - 8) * (i < s.i ? 1 : cl(l / s.dur)), 5, 2, '#fff'); });
  let text = null, from = 0; for (const [t, x] of s.phrases) if (l >= t - .05) { text = x; from = t; } if (text) { const u = cl((l - from + .05) * 8); g.save(); g.globalAlpha = u; txt(text, 540, FLOOR - 16 - 10 * (1 - u), 50, { w: 700, base: 50 }); g.restore(); }
}

// ---------- một khung ----------
const small = document.createElement('canvas'), mg = small.getContext('2d');
function draw(t) {
  g.imageSmoothingQuality = 'high'; world(t); g.drawImage(R.domElement, 0, 0, W, H);
  let q = g.createLinearGradient(0, 0, 0, 460); q.addColorStop(0, 'rgba(0,0,0,.72)'); q.addColorStop(.75, 'rgba(0,0,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 460);
  q = g.createLinearGradient(0, 1240, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = q; g.fillRect(0, 1240, W, 680);
  hud(...at(t)); const f = cl((TOTAL - t) / .3); if (f < 1) { g.fillStyle = `rgba(0,0,0,${1 - f})`; g.fillRect(0, 0, W, H); }
}
window.frame = (t, scale = 2, q = .92) => { draw(t); if (scale >= 2) return out.toDataURL('image/jpeg', q); small.width = W * scale / 2; small.height = H * scale / 2; mg.drawImage(out, 0, 0, small.width, small.height); return small.toDataURL('image/jpeg', q); };

// ---------- tiếng động theo mốc hình (tên file trong ../sfx, giây, dB) ----------
const SOUND = [];
for (const s of SCENES) {
  SOUND.push(['gio_dai', Math.max(0, s.t - .1), -21]);
  if (s.kind === 'price') { for (let i = 0; i < 8; i++) SOUND.push(['tach', s.t + s.deal + i * .11, -25]); SOUND.push(['tram', s.t + s.deal + HIT, -9], ['go1', s.t + s.deal + HIT, -13]); }
  if (s.kind === 'outro') SOUND.push(['gio', s.t + s.lock - .3, -17], ['tram', s.t + s.lock + .5, -11], ['go2', s.t + s.lock + .52, -14]);
  if (s.kind === 'product') EP.specs.slice(0, 3).forEach((_, i) => SOUND.push(['tach', s.t + .35 + i * Math.min(.45, s.dur * .14), -23]));
}
KEYS.slice(1).forEach(k => SOUND.push(['gio', k.t, -23]));
window.CUES = SOUND.filter(c => c[1] < TOTAL - .2).map(([name, t, gain]) => ({ name, t, gain }));

/** Chữ bị thu dưới 62% cỡ của nó là lỗi, dưới 78% là cảnh báo. */
window.checkLayout = () => { const found = [], seen = new Set(); for (const s of SCENES) for (let k = .1; k < 1; k += .08) { LOG = []; world(s.t + s.dur * k); hud(s, s.dur * k); for (const x of LOG) { const id = s.id + x.text; if (seen.has(id)) continue; if (x.low > FLOOR) { seen.add(id); found.push({ scene: s.id, level: 'blocking', issue: `Chữ thấp hơn y ${FLOOR}, bị chú thích của Reels, TikTok che`, text: x.text }); continue; } if (x.share >= .78) continue; seen.add(id); found.push({ scene: s.id, level: x.share < .62 ? 'blocking' : 'warning', issue: `Chữ dài quá, bị thu còn ${Math.round(x.share * 100)}%`, text: x.text }); } LOG = null; } return found; };
window.STILLS = SCENES.flatMap(s => [s.t + s.dur * .35, s.t + s.dur * .85]).map(t => +t.toFixed(2));
window.ready = true;
