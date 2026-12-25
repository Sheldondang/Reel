// Trang dựng của khuôn "Mẹo 30 giây": window.frame(t, scale) vẽ khung tại giây t (không đồng hồ, không ngẫu nhiên) và trả JPEG,
// render.mjs ghi lại. Lớp 3D (three.js): main thật với hai thanh RAM (stage "khe_ram"), hoặc ảnh sản phẩm nổi có chiều dày
// (stage "anh"); máy quay luôn trôi. Lớp chữ vẽ trên canvas 2D. Dữ liệu: schema.json. Cảnh và tiếng: config.js.
import * as THREE from 'three';
import { DROP_AT, KEY_AT, LEAD, LIFT, SECOND, STAMP_AT, TOGGLE_AT, cues, moves, scenesOf } from './config.js';

const W = 1080, H = 1920;
const DATA = JSON.parse((await (await fetch('/__data.json')).text()).normalize('NFC'));
const BOARD = DATA.stage === 'khe_ram';
const scenes = scenesOf(DATA);
let total = 0;
for (const s of scenes) { s.t0 = total; total += s.d; }
window.TOTAL = +total.toFixed(3);
window.SCENES = scenes.map((s) => ({ key: s.id, start: +s.t0.toFixed(3), dur: +s.d.toFixed(3) }));
window.CUES = cues(DATA, scenes);
window.VOICE_AT = Object.fromEntries(scenes.map((s) => [s.id, +(s.t0 + LEAD).toFixed(3)]));
const MOVES = moves(DATA, scenes);
const HOOK = scenes[0], POLL = scenes.at(-1);

// ---------- chuyển động: hàm thuần của thời gian ----------
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), P = (t, a, d) => cl((t - a) / d), L = (a, b, p) => a + (b - a) * p;
const eo = (p) => 1 - (1 - p) ** 3, io = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const bk = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);
/** Giá trị tại t của dãy khung chính [[t, ...số, thẳng?]]; khung có `true` ở cuối đi tới bằng tốc độ đều. */
function along(keys, t) {
  const num = (k) => k.slice(1).filter((v) => v !== true);
  if (t <= keys[0][0]) return num(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    if (t >= keys[i][0]) continue;
    const p = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]), a = num(keys[i - 1]), b = num(keys[i]);
    const q = keys[i].at(-1) === true ? p : io(p);
    return a.map((v, n) => L(v, b[n], q));
  }
  return num(keys.at(-1));
}

// ---------- lớp 3D ----------
const PINK = '#ff3da6', YELLOW = '#ffd84a', GREEN = '#2ee6a0', RED = '#ff4d5e', WHITE = '#fff', INK = '#14041f', NIGHT = '#12051d';
const Q = +(new URLSearchParams(location.search).get('q') || 1);
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
gl.setSize(Math.round(W * Q), Math.round(H * Q), false);
const stage = new THREE.Scene();
stage.background = new THREE.Color(NIGHT);
stage.fog = new THREE.Fog(NIGHT, 21, 48);
const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 120);
const loader = new THREE.TextureLoader();
const texture = async (url) => { const t = await loader.loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
function painted(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glow = (color) => painted(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, color); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
const flat = (color) => new THREE.MeshBasicMaterial({ color });
const add = (extra) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...extra });

const tile = painted(1024, 1024, (g, w) => { g.fillStyle = '#1d0830'; g.fillRect(0, 0, w, w); g.strokeStyle = '#c2359a'; g.lineWidth = 5; g.strokeRect(0, 0, w, w); });
tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(34, 34); tile.anisotropy = 8;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ map: tile }));
const pool = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), add({ map: glow('rgba(255,61,166,.75)') }));
for (const [m, y] of [[floor, -1.3], [pool, -1.25]]) { m.rotation.x = -Math.PI / 2; m.position.y = y; stage.add(m); }
const DUST = 160, dust = new Float32Array(DUST * 3);
for (let i = 0, seed = 7; i < DUST * 3; i++) { seed = (seed * 16807) % 2147483647; dust[i] = (seed / 2147483647) * [30, 14, 26][i % 3] - [15, 1, 15][i % 3]; }
const dustBox = new THREE.BufferGeometry(); dustBox.setAttribute('position', new THREE.BufferAttribute(dust, 3));
const specks = new THREE.Points(dustBox, new THREE.PointsMaterial({ color: '#ff9ad2', size: 0.09, map: glow('#fff'), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
stage.add(specks);

// main và RAM: 1 đơn vị = 100 px của main.webp; số đo ở parts/main.json
const geo = BOARD ? await (await fetch('/parts/main.json')).json() : null;
const CM = BOARD ? geo.px_per_cm / 100 : 0;
const spot = (x, y) => [(x - geo.center[0]) / 100, (y - geo.center[1]) / 100];
const SLOT = BOARD ? geo.slots.map((x) => spot(x, 0)[0]) : [], ROW = BOARD ? spot(0, geo.slot_mid)[1] : 0, SEAT = 1.12;
const board = new THREE.Group(), sticks = [], halos = [], photos = {};
if (BOARD) {
  const [main, ram, cpu] = await Promise.all(['main', 'ram', 'cpu'].map((n) => texture(`/parts/${n}.webp`)));
  const px = main.image.width, py = main.image.height;
  const lit = new THREE.MeshBasicMaterial({ map: main, transparent: true, alphaTest: 0.5, color: new THREE.Color(1.5, 1.45, 1.5) });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(px / 100, py / 100), lit);
  face.rotation.x = -Math.PI / 2; [face.position.x, face.position.z] = spot(px / 2, py / 2); board.add(face);
  const base = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.16, 13.2), flat('#2a2333')); base.position.set(0, -0.1, 0.05); board.add(base);
  const side = flat('#26222c');
  for (const r of geo.reliefs) { // khối nổi: mặt trên lấy đúng chỗ đó của ảnh
    const ring = r.poly || [[r.rect[0], r.rect[1]], [r.rect[2], r.rect[1]], [r.rect[2], r.rect[3]], [r.rect[0], r.rect[3]]];
    const solid = new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, -y))), { depth: r.h * CM * 100, bevelEnabled: false });
    const p = solid.attributes.position, uv = solid.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / px, 1 + p.getY(i) / py);
    const m = new THREE.Mesh(solid, [lit, side]);
    m.rotation.x = -Math.PI / 2; m.scale.setScalar(0.01); [m.position.x, m.position.z] = spot(0, 0); board.add(m);
  }
  const chip = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.47), new THREE.MeshBasicMaterial({ map: cpu, transparent: true, alphaTest: 0.4 }));
  chip.rotation.x = -Math.PI / 2; chip.position.y = 0.22; [chip.position.x, chip.position.z] = spot(...geo.socket); board.add(chip);
  stage.add(board);
  const skin = new THREE.MeshBasicMaterial({ map: ram, transparent: true, alphaTest: 0.45, color: new THREE.Color(1.6, 1.55, 1.6) });
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group(), front = new THREE.Mesh(new THREE.PlaneGeometry(7.59, 1.95), skin), back = front.clone();
    front.position.z = 0.16; back.rotation.y = Math.PI; back.position.z = -0.16;
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.36, 0.3), flat('#24212a')); body.position.y = 0.12;
    const halo = add({ color: RED, opacity: 0 });
    g.add(front, back, body, new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.88, 0.36), halo));
    for (let k = 0; k < 15; k++) { if (k > 5 && k < 9) continue; const fin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.32), flat('#5a5563')); fin.position.set(-3.25 + k * 0.465, 0.86, 0); g.add(fin); }
    sticks.push(g); halos.push(halo); stage.add(g);
  }
} else {
  const refs = [DATA.image, ...DATA.causes.map((c) => c.image), ...DATA.fixes.map((f) => f.image)].filter(Boolean);
  for (const ref of new Set(refs)) { // nhiều lớp sát nhau cho ảnh có chiều dày khi xoay
    const t = await texture(ref), g = new THREE.Group(), w = 7.4, h = (w * t.image.height) / t.image.width;
    for (let k = 0; k < 7; k++) {
      const layer = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide, color: k === 6 ? new THREE.Color(1.12, 1.1, 1.12) : new THREE.Color('#3b3346') }));
      layer.position.z = k * 0.035; g.add(layer);
    }
    photos[ref] = g; stage.add(g);
  }
}

// ---------- đường đi ----------
const EDGE = -Math.PI / 2, OUT = POLL.t0 - 0.1;
/** Khung chính [t, x, y, z, xoay dọc, xoay nghiêng] của từng thanh RAM: bay vào, về khe, đổi khe, cuối cùng bay ra. */
const PATHS = !BOARD ? [] : [0, 1].map((i) => {
  const float = i ? [[0.25, 9, -3, -2, -1.6, -0.5], [0.95, 0.3, 1.5, 1.4, -0.3, -0.05]] : [[0, -9, 5, 2, 1.6, 0.5], [0.7, 0, 3.6, 0.6, -0.25, 0.07]];
  const keys = [...float, i ? [HOOK.d - 0.1, 0.3, 1.2, 1.4, 0.3, -0.03, true] : [HOOK.d - 0.1, 0, 3.7, 0.6, 0.22, 0.05, true]];
  const set = (t, slot, y) => keys.push([t, SLOT[slot - 1], y, ROW, EDGE, 0]);
  for (const m of MOVES) {
    const at = m.land[i];
    if (at === null) continue;
    if (!m.from) { set(at - 0.45, m.to[i], 5); set(at, m.to[i], SEAT); continue; }
    const start = scenes.find((s) => s.id === m.scene).t0 + LIFT + (i ? 0 : SECOND);
    set(start, m.from[i], SEAT); set(start + 0.4, m.from[i], 3.9); set(at - 0.35, m.to[i], 3.9); set(at, m.to[i], SEAT);
  }
  const last = keys.at(-1).slice(1);
  keys.push([OUT + i * 0.1, ...last]);
  keys.push(i ? [OUT + 0.9, 0.3, 1.5, 1.4, -0.25, -0.05] : [OUT + 0.8, 0, 3.6, 0.6, -0.3, 0.06]);
  keys.push(i ? [total, 0.3, 1.3, 1.4, 0.35, -0.04, true] : [total, 0, 3.8, 0.6, 0.3, 0.06, true]);
  return keys;
});
/** Hai góc máy (đầu, cuối cảnh) của từng loại cảnh: [x, y, z, nhìn x, nhìn y, nhìn z]. */
const VIEWS = BOARD ? {
  hook: [[0, 3.2, 21.5, 0, 2.3, 0], [0, 3.2, 20, 0, 2.35, 0]],
  slots: [[-8.4, 13, 13.6, 4, -0.1, -1.35], [-5.8, 11.4, 12.6, 4.1, 0.1, -1.45]],
  near: [[-9.9, 5.4, 6.8, 3.8, 0.9, -1.95], [-8.4, 5.8, 8.4, 3.8, 0.9, -1.95]],
  move: [[-5.6, 13.4, 14.2, 4.1, 1, -1.35], [-3, 13, 14.6, 4.2, 0.5, -1.15]],
  wide: [[-8.9, 10.5, 16.4, 2, -0.2, -0.25], [-4.4, 11.5, 18, 1.9, 0, -0.25]],
  result: [[1.6, 14, 19, 2, -3.2, -0.45], [5.6, 13, 19.6, 2, -3.2, -0.45]],
  survey: [[0, 3.2, 22, 0, 2.3, 0], [0, 3.2, 20.4, 0, 2.3, 0]],
} : {
  hook: [[-1.5, 3.4, 21.5, 0, 2.7, 0], [1.2, 3.2, 18.6, 0, 2.6, 0]],
  wide: [[2.6, 4.2, 21.5, 0, 1.5, 0], [-2, 3.4, 19.2, 0, 1.5, 0]],
  result: [[-2, 4.6, 27, 0, 0.4, 0], [2.4, 4, 25, 0, 0.4, 0]],
  survey: [[-1.4, 3.4, 22, 0, 2.4, 0], [1.4, 3.2, 20, 0, 2.4, 0]],
};
function viewOf(s) {
  if (!VIEWS[s.kind]) return !BOARD ? 'wide' : s.part.slots ? (s.kind === 'cause' ? 'slots' : 'move') : s.kind === 'cause' ? 'near' : 'wide';
  return s.kind;
}
const TRACK = [];
scenes.forEach((s, n) => {
  const name = viewOf(s), again = n && viewOf(scenes[n - 1]) === name; // hai cảnh cùng góc thì trôi ngược lại
  const [a, b] = again ? [...VIEWS[name]].reverse() : VIEWS[name];
  TRACK.push([n ? s.t0 + Math.min(0.95, s.d / 2) : 0, ...a], [s.t0 + s.d - 0.05, ...b, true]);
});
const LANDS = MOVES.flatMap((m) => m.land.map((t, i) => (t === null ? null : { t, slot: m.to[i], moved: Boolean(m.from) }))).filter(Boolean);
const stateAt = (t) => MOVES.filter((m) => t >= scenes.find((s) => s.id === m.scene).t0).at(-1);

function draw3d(t, s) {
  let sx = 0, sy = 0;
  for (const { t: at } of LANDS) if (t > at && t < at + 0.28) { const k = 1 - (t - at) / 0.28; sx += Math.sin((t - at) * 95) * 0.1 * k; sy += Math.cos((t - at) * 80) * 0.13 * k; }
  const v = along(TRACK, t);
  cam.position.set(v[0] + sx + Math.sin(t * 0.7) * 0.15, v[1] + sy, v[2]);
  cam.lookAt(v[3] + sx, v[4] + sy, v[5]);
  const lone = s === HOOK || s === POLL;
  floor.position.y = lone || !BOARD ? -2.2 : -1.3; pool.position.y = floor.position.y + 0.05;
  specks.rotation.y = t * 0.03; specks.position.y = (t * 0.25) % 1.5;
  if (BOARD) {
    const come = io(P(t, HOOK.d - 0.1, 1)), go = io(P(t, OUT, 0.8));
    board.position.x = L(20, 0, come) - go * 22; board.rotation.y = (1 - come) * -0.5 + go * 0.4; board.visible = come > 0 && go < 1;
    sticks.forEach((g, i) => {
      const k = along(PATHS[i], t), bob = lone && (s === HOOK || t > OUT + 0.9) ? Math.sin(t * 1.9 + i * 1.6) * 0.12 : 0;
      g.position.set(k[0], k[1] + bob, k[2]); g.rotation.set(0, k[3], k[4]);
    });
    const now = stateAt(t), good = now && now.from;
    halos.forEach((m, i) => {
      const at = now ? now.land[i] ?? now.land[1 - i] : Infinity;
      const on = s.kind === 'fix' && s.part.toggle && !s.part.slots ? s.t0 + s.d * TOGGLE_AT : Infinity;
      let o = 0, color = RED;
      if (now && t > at && !lone) { if (good) { color = GREEN; o = 0.1 + 0.55 * Math.exp(-(t - at) * 3); } else o = s.kind === 'cause' ? 0.13 + 0.1 * Math.sin(t * 8) : 0; }
      if (t > on || s.kind === 'result') { color = PINK; o = 0.14 + 0.09 * Math.sin(t * 10 - i * 2) + (t > on ? 0.5 * Math.exp(-(t - on) * 4) : 0); }
      m.color.set(color); m.opacity = cl(o);
    });
  } else {
    const shown = (n) => scenes[n]?.part.image && scenes[n].kind !== 'hook' ? scenes[n].part.image : DATA.image;
    const n = scenes.indexOf(s), u = t - s.t0, was = n ? shown(n - 1) : null, is = shown(n);
    for (const [ref, g] of Object.entries(photos)) {
      const sway = 0.3 * Math.sin(t * 0.9), y = 2.6 + Math.sin(t * 1.7) * 0.12;
      g.visible = ref === is || (ref === was && u < 0.6);
      if (ref === is && ref !== was) { const p = eo(P(u, 0.05, 0.75)); g.position.set(L(n ? 15 : 0, 0, p), L(n ? y : 9, y, p), 0); g.rotation.set(0, L(n ? 1.7 : -2.4, sway, p), L(0.25, 0, p)); }
      else if (ref === is) { const turn = u < 0.9 ? io(P(u, 0, 0.9)) : 1; g.position.set(0, y, 0); g.rotation.set(0, sway + (1 - turn) * -Math.PI * 2, 0); }
      else { const p = io(P(u, 0, 0.55)); g.position.set(-15 * p, y, 0); g.rotation.set(0, sway - 1.4 * p, 0); }
    }
  }
  gl.render(stage, cam);
}
const onScreen = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };

// ---------- lớp chữ ----------
const out = document.createElement('canvas'), small = document.createElement('canvas');
out.width = W; out.height = H; document.body.append(out);
const x = out.getContext('2d'), sg = small.getContext('2d');
const DISPLAY = 'Bungee', TEXT = 'BVP';
let LOG = [];
const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
/** Một dòng chữ, tự thu nhỏ cho vừa `max`. Tuỳ chọn: f phông, w nét, al căn, st viền, sc phóng, rot nghiêng, a mờ, gl phát sáng. */
function T(text, X, Y, size, color, o = {}) {
  text = String(text); if (!text) return;
  const f = o.f || TEXT, w = f === DISPLAY ? 400 : o.w || 800, max = o.max || 940;
  x.save(); x.font = `${w} ${size}px "${f}"`;
  const wide = x.measureText(text).width, z = wide > max ? (size * max) / wide : size;
  x.font = `${w} ${z}px "${f}"`; x.textAlign = o.al || 'center'; x.textBaseline = 'middle';
  if (!o.quiet) { const m = Math.min(wide, max), left = o.al === 'left' ? 0 : o.al === 'right' ? -m : -m / 2, base = x.getTransform().transformPoint(new DOMPoint(X + left, Y)), end = x.getTransform().transformPoint(new DOMPoint(X + left + m, Y)); LOG.push({ text, x0: base.x, x1: end.x, y0: base.y - z * 0.4, y1: base.y + z * 0.4, shrink: z / size }); }
  x.translate(X, Y); if (o.rot) x.rotate(o.rot); if (o.sc != null) x.scale(Math.max(0.001, o.sc), Math.max(0.001, o.sc));
  x.globalAlpha *= o.a ?? 1;
  if (o.st !== 0) { x.lineJoin = 'round'; x.lineWidth = o.st || z * 0.17; x.strokeStyle = INK; x.strokeText(text, 0, 0); }
  if (o.gl) { x.shadowColor = color; x.shadowBlur = 36; }
  x.fillStyle = color; x.fillText(text, 0, 0); x.restore();
}
function pill(text, X, Y, bg, color, z, o = {}) {
  x.save(); x.font = `400 ${z}px "${DISPLAY}"`;
  const w = x.measureText(text).width + 44, s = Math.max(0.001, o.sc ?? 1);
  x.translate(o.al === 'left' ? X + w / 2 : o.al === 'right' ? X - w / 2 : X, Y); if (o.rot) x.rotate(o.rot); x.scale(s, s);
  rr(-w / 2, -z * 0.82, w, z * 1.64, 12); x.fillStyle = bg; x.fill(); T(text, 0, 3, z, color, { f: DISPLAY, st: 0, quiet: s < 0.9 }); x.restore();
}
function card(X, Y, w, h, color) { rr(X, Y, w, h, 24); x.fillStyle = 'rgba(20,8,34,.88)'; x.fill(); x.lineWidth = 4; x.strokeStyle = color; x.stroke(); }
function ring(X, Y, u, color) {
  if (u < 0 || u > 0.6) return;
  const p = eo(u / 0.6); x.save(); x.globalAlpha = 1 - p; x.strokeStyle = color; x.lineWidth = 12 * (1 - p) + 2;
  x.beginPath(); x.arc(X, Y, 40 + p * 230, 0, 7); x.stroke();
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); x.beginPath(); x.moveTo(X + c * (50 + p * 120), Y + s * (50 + p * 120)); x.lineTo(X + c * (80 + p * 220), Y + s * (80 + p * 220)); x.stroke(); }
  x.restore();
}
function mark(X, Y, r, ok, s) {
  x.save(); x.translate(X, Y); x.scale(Math.max(0.001, s), Math.max(0.001, s)); x.beginPath(); x.arc(0, 0, r, 0, 7); x.fillStyle = ok ? GREEN : RED; x.fill();
  x.lineWidth = 7; x.strokeStyle = WHITE; x.stroke(); x.lineWidth = r * 0.24; x.lineCap = x.lineJoin = 'round'; const k = r * 0.42; x.beginPath();
  if (ok) { x.moveTo(-k, 0); x.lineTo(-k * 0.2, k * 0.75); x.lineTo(k, -k * 0.7); } else { x.moveTo(-k, -k); x.lineTo(k, k); x.moveTo(k, -k); x.lineTo(-k, k); }
  x.stroke(); x.restore();
}
const vn = (v, like) => { const d = (String(like).split('.')[1] || '').length; const [a, b] = v.toFixed(d).split('.'); return b ? `${a},${b}` : a; }; // 17.1 → 17,1, không chấm nghìn (3200 là tên gọi)
const BARS = DATA.result.bars || [], UNIT = DATA.result.bar_unit || '';
const TOP = Math.max(1, ...BARS.map((b) => b.value), ...scenes.map((s) => (s.part.stat && s.part.stat.unit === UNIT ? s.part.stat.value : 0)));
function bar(Y, label, value, unit, max, color, p, t, hot) {
  const v = value * eo(p), room = 848;
  card(80, Y, 920, 138, hot ? color : '#ffffff26');
  T(unit, 964, Y + 52, 28, '#d9c3dc', { al: 'right', st: 0, max: 130 }); x.font = `800 28px "${TEXT}"`;
  const right = 948 - Math.min(130, x.measureText(unit).width);
  T(label, 116, Y + 42, 38, WHITE, { al: 'left', st: 0, max: right - 116 - 270 });
  T(vn(v, value), right, Y + 45, 66, color, { f: DISPLAY, al: 'right', st: 0, max: 250 });
  rr(116, Y + 86, room, 32, 10); x.fillStyle = '#ffffff1c'; x.fill();
  const w = (room * v) / max;
  if (w < 12) return;
  x.save(); rr(116, Y + 86, w, 32, 10); x.fillStyle = color; x.fill(); x.clip();
  const s = 116 + ((t * 700) % 1300) - 150, g = x.createLinearGradient(s, 0, s + 130, 0); g.addColorStop(0, '#fff0'); g.addColorStop(0.5, '#ffffff90'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(116, Y + 86, w, 32); x.restore();
}
const LABEL = { hook: 'VẤN ĐỀ', cause: 'VÌ SAO', result: 'KẾT QUẢ', survey: 'KHẢO SÁT' }, TINT = { hook: RED, cause: YELLOW, fix: GREEN, result: PINK, survey: YELLOW };
function topline(t, s) {
  const n = scenes.length, gap = 12, w = (920 - gap * (n - 1)) / n;
  scenes.forEach((one, k) => { const X = 80 + k * (w + gap), p = P(t, one.t0, one.d); rr(X, 206, w, 9, 5); x.fillStyle = '#ffffff3a'; x.fill(); if (p > 0) { rr(X, 206, Math.max(9, w * p), 9, 5); x.fillStyle = PINK; x.fill(); } });
  const fix = s.kind === 'fix' ? `CÁCH SỬA${DATA.fixes.length > 1 ? ` ${s.id.slice(1)}` : ''}` : LABEL[s.kind];
  pill(fix, 80, 270, TINT[s.kind], INK, 38, { al: 'left' });
  T(`MẸO 30 GIÂY #${String(DATA.episode).padStart(2, '0')}`, 1000, 272, 32, WHITE, { f: DISPLAY, al: 'right', st: 6 });
}
function heading(part, u, room) {
  const p = bk(P(u, 0.05, 0.35));
  x.save(); x.globalAlpha = P(u, 0.05, 0.15); T(part.title, 80 - (1 - p) * 140, 398, 88, WHITE, { f: DISPLAY, al: 'left', max: room, quiet: p < 1 }); x.restore();
  T(part.note.slice(0, Math.round(part.note.length * P(u, 0.3, 0.5))), 82, 476, 42, '#f2dff0', { al: 'left', w: 700, max: 916 });
  if (part.warning) T(`⚠ ${part.warning}`, 82, 536, 38, YELLOW, { al: 'left', max: 916, a: P(u, 0.8, 0.3) });
}
function slotNumbers(t) {
  const now = stateAt(t);
  if (!now) return;
  const landed = now.to.filter((_, i) => now.land[i] === null || t > now.land[i]), hot = landed.length ? landed : now.to, color = !now.from ? RED : landed.length ? GREEN : YELLOW;
  for (let i = 0; i < 4; i++) {
    const [X, Y] = onScreen(SLOT[i], 0.45, ROW + 4.55), on = hot.includes(i + 1), s = on ? 1.15 + 0.08 * Math.sin(t * 9) : 0.9;
    x.save(); x.translate(X, Y); x.scale(s, s); x.beginPath(); x.arc(0, 0, 27, 0, 7); x.fillStyle = on ? color : '#2b1a3a'; x.fill(); x.lineWidth = 4; x.strokeStyle = on ? WHITE : '#8f7aa0'; x.stroke();
    T(i + 1, 0, 3, 32, on ? INK : '#cbb8d6', { f: DISPLAY, st: 0, quiet: true }); x.restore();
  }
}
/** Phụ đề: "|" tách cụm, mỗi cụm hiện theo phần lời đọc của nó; *từ khoá* màu vàng. */
function subtitles(t, s) {
  const parts = s.part.caption.split('|').map((c) => c.trim()).filter(Boolean), count = (c) => c.replace(/\*/g, '').split(/\s+/).length;
  const all = parts.reduce((n, c) => n + count(c), 0), spoken = (DATA.voice_seconds || {})[s.id] || s.d - LEAD - 0.2;
  let from = LEAD, now = null, start = 0;
  for (const c of parts) { if (t - s.t0 >= from - 0.001) { now = c; start = from; } from += (spoken * count(c)) / all; }
  if (!now) return;
  const bits = now.split('*'); let z = 56; x.font = `800 ${z}px "${TEXT}"`;
  let widths = bits.map((b) => x.measureText(b).width); const full = widths.reduce((a, b) => a + b, 0);
  if (full > 900) { widths = widths.map((w) => (w * 900) / full); z *= 900 / full; }
  LOG.push({ text: now, x0: 540 - Math.min(full, 900) / 2, x1: 540 + Math.min(full, 900) / 2, y0: 1470, y1: 1470 + z, shrink: z / 56 });
  let X = 540 - Math.min(full, 900) / 2; const p = eo(P(t - s.t0, start, 0.18));
  x.save(); x.globalAlpha = p; x.translate(0, (1 - p) * 24);
  bits.forEach((b, i) => { if (b) T(b, X, 1490, z, i % 2 ? YELLOW : WHITE, { al: 'left', st: 13, max: 2000, quiet: true }); X += widths[i]; });
  x.restore();
}
function shade(a, b, color) { const g = x.createLinearGradient(0, a, 0, b); g.addColorStop(0, color); g.addColorStop(1, 'rgba(18,5,29,0)'); x.fillStyle = g; x.fillRect(0, Math.min(a, b), W, Math.abs(b - a)); }

const PAINT = {
  hook(t, u, s) {
    const p = s.part, falls = p.from != null && p.to != null, at = s.d * DROP_AT, shake = u > at && u < at + 0.5 ? Math.sin((u - at) * 70) * 9 : 0;
    T(p.line1, 540, 430, 150, WHITE, { f: DISPLAY, sc: bk(P(u, -0.25, 0.35)) });
    T(p.line2, 540 + shake, 580, 104, RED, { f: DISPLAY, sc: bk(P(u, at - 0.05, 0.3)), gl: true });
    if (!falls || u < 0.9) return;
    const down = u > at, v = down ? L(p.from, p.to, eo(P(u, at, 0.5))) : p.from, q = bk(P(u, 0.9, 0.3)), worse = down ? RED : GREEN;
    x.save(); x.translate(540, 1335); x.scale(Math.max(0.001, q), Math.max(0.001, q)); card(-280, -85, 560, 170, worse);
    T(vn(v, Number.isInteger(p.from) && Number.isInteger(p.to) ? 1 : 0.1), p.unit ? -40 : 0, -2, 118, worse, { f: DISPLAY, st: 0, max: p.unit ? 370 : 500, quiet: q < 1 });
    T(p.unit || '', 250, 26, 32, '#e6d3ea', { al: 'right', st: 0, max: 90, quiet: q < 1 }); x.restore();
  },
  cause(t, u, s) {
    const c = s.part;
    if (c.slots && BOARD) {
      const now = stateAt(t), at = Math.max(...now.land.filter((v) => v !== null));
      if (t > at - 0.6) slotNumbers(t);
      if (t > at + 0.2) { const [X, Y] = onScreen((SLOT[c.slots[0] - 1] + SLOT[c.slots[1] - 1]) / 2, 2.6, ROW); mark(X, Y, 64, false, bk(P(t, at + 0.2, 0.3))); }
    } else mark(930, 392, 50, false, bk(P(u, 0.5, 0.3)));
    if (c.stat) { const from = c.slots && BOARD ? 1.9 : 0.8; x.save(); x.globalAlpha = P(u, from, 0.25); if (u > from) bar(1272, c.stat.label, c.stat.value, c.stat.unit, c.stat.unit === UNIT ? TOP : c.stat.value * 1.6, RED, P(u, from + 0.05, 0.7), t); x.restore(); }
    (c.specs || []).forEach((r, k) => {
      const from = 0.35 + k * 0.4, p = bk(P(u, from, 0.35)), X = 80 + k * 470, color = k ? GREEN : RED;
      if (u < from) return;
      x.save(); x.globalAlpha = P(u, from, 0.2); x.translate(0, (1 - p) * 90); card(X, 1142, 450, 268, color);
      T(r.label, X + 225, 1194, 36, '#eadcf0', { st: 0, max: 400 });
      x.font = `800 38px "${TEXT}"`; const uw = r.unit ? Math.min(110, x.measureText(r.unit).width) + 14 : 0; x.font = `400 84px "${DISPLAY}"`; const vw = Math.min(400 - uw, x.measureText(r.value).width);
      T(r.value, X + 225 - uw / 2, 1286, 84, color, { f: DISPLAY, st: 0, max: 400 - uw }); if (r.unit) T(r.unit, X + 225 - uw / 2 + vw / 2 + 14, 1300, 38, '#eadcf0', { al: 'left', st: 0, max: 110 });
      T(r.sub || '', X + 225, 1370, 40, WHITE, { st: 0, max: 400 }); x.restore();
    });
  },
  fix(t, u, s) {
    const f = s.part;
    if (f.slots && BOARD) {
      slotNumbers(t);
      const now = stateAt(t);
      now.land.forEach((at, i) => {
        if (at === null) return;
        ring(...onScreen(SLOT[now.to[i] - 1], 1.2, ROW), t - at, GREEN);
        if (t > at + 0.15) mark(...onScreen(SLOT[now.to[i] - 1], 2.75, ROW + (i ? -1.6 : 1.6)), 40, true, bk(P(t, at + 0.15, 0.3)));
      });
    }
    const end = f.slots && BOARD ? 2.75 : 0.8;
    if (f.stat && u > end) { x.save(); x.globalAlpha = P(u, end, 0.25); bar(1272, f.stat.label, f.stat.value, f.stat.unit, f.stat.unit === UNIT ? TOP : f.stat.value * 1.6, YELLOW, P(u, end + 0.05, 0.7), t); x.restore(); }
    if (!f.toggle) { if (!f.slots) mark(930, 392, 50, true, bk(P(u, 0.6, 0.3))); return; }
    const on = s.d * TOGGLE_AT, open = f.key ? Math.min(on - 0.75, 1.65) : 0.4;
    if (f.key) {
      const press = P(u, KEY_AT - 0.08, 0.08) - P(u, KEY_AT + 0.06, 0.14), q = Math.max(0.001, bk(P(u, 0.25, 0.35)));
      x.save(); x.globalAlpha = 1 - P(u, open - 0.05, 0.2); x.translate(540, 1240 + press * 20); x.scale(q, q);
      rr(-175, -65, 350, 190, 30); x.fillStyle = '#7d6a22'; x.fill(); rr(-175, -105, 350, 190, 30); x.fillStyle = '#fff7da'; x.fill(); T(f.key, 0, -6, 100, INK, { f: DISPLAY, st: 0, max: 310, quiet: q < 1 }); x.restore();
      ring(540, 1240, u - KEY_AT, YELLOW);
    }
    if (u > open) {
      const p = eo(P(u, open, 0.35)), k = P(u, on, 0.22), lit = k > 0.5;
      x.save(); x.globalAlpha = p; x.translate(0, (1 - p) * 120); card(80, 1110, 920, 302, lit ? GREEN : '#ffffff40');
      T(f.toggle.label, 130, 1190, 92, WHITE, { f: DISPLAY, al: 'left', st: 0, max: 540 }); T(lit ? f.toggle.on : 'Đang tắt', 132, 1282, 42, lit ? GREEN : '#cdb9d3', { al: 'left', st: 0, max: 545 });
      T(f.toggle.tip || '', 132, 1360, 36, '#eadcf0', { al: 'left', st: 0, w: 700, a: P(u, on + 0.35, 0.3), max: 820 });
      rr(700, 1150, 250, 126, 63); x.fillStyle = lit ? GREEN : '#5b476b'; x.fill(); x.beginPath(); x.arc(L(763, 887, eo(k)), 1213, 50, 0, 7); x.fillStyle = WHITE; x.fill(); x.restore();
      ring(887, 1213, u - on - 0.05, GREEN);
    }
  },
  result(t, u, s) {
    const r = s.part, goal = Number(r.headline), start = DATA.problem.to, counts = Number.isFinite(goal) && start != null && r.unit === DATA.problem.unit;
    const p = eo(P(u, 0.35, 0.8)), done = !counts || p > 0.97;
    x.font = `800 46px "${TEXT}"`; const uw = r.unit ? Math.min(170, x.measureText(r.unit).width) + 24 : 0; x.font = `400 210px "${DISPLAY}"`; const hw = Math.min(900 - uw, x.measureText(r.headline).width), X = 540 - uw / 2;
    T(counts ? vn(L(start, goal, p), r.headline) : r.headline, X, 430, 210, done ? GREEN : RED, { f: DISPLAY, sc: bk(P(u, 0.05, 0.3)), gl: true, max: 900 - uw });
    if (r.unit) T(r.unit, X + hw / 2 + 24, 480, 46, WHITE, { al: 'left', max: 170 });
    const list = r.bars || [], low = 1410 - 150 * list.length, at = s.d * STAMP_AT;
    list.forEach((b, k) => bar(low + k * 150, b.label, b.value, UNIT, TOP, k === list.length - 1 ? GREEN : k ? YELLOW : RED, P(u, 0.5 + k * 0.3, 0.6), t, k === list.length - 1 && u > at));
    const sy = list.length ? low - 58 : 1240;
    if (r.stamp && u > at) { pill(r.stamp, 990, sy, YELLOW, INK, 56, { rot: -0.05, sc: bk(P(u, at, 0.3)), al: 'right' }); ring(800, sy, u - at - 0.05, YELLOW); }
    T(r.note || '', 540, 1434, 26, '#d9c8de', { w: 700, st: 5, a: P(u, 1.2, 0.3), max: 920 });
  },
  survey(t, u, s) {
    const p = s.part;
    T(p.line1, 540, 410, 104, WHITE, { f: DISPLAY, sc: bk(P(u, 0.25, 0.35)) }); T(p.line2, 540, 540, 92, YELLOW, { f: DISPLAY, sc: bk(P(u, 0.5, 0.35)) });
    [[p.yes, RED, 300], [p.no, GREEN, 780]].forEach(([text, color, X], k) => {
      const q = Math.max(0.001, bk(P(u, 0.9 + k * 0.18, 0.35)) * (1 + 0.035 * Math.sin(t * 6 + k * 3.1)));
      x.save(); x.translate(X, 1300); x.rotate(k ? 0.03 : -0.03); x.scale(q, q); rr(-215, -61, 430, 160, 34); x.fillStyle = '#00000070'; x.fill(); rr(-215, -80, 430, 160, 34); x.fillStyle = color; x.fill();
      T(text, 0, 4, 74, WHITE, { f: DISPLAY, st: 9, max: 380, quiet: q < 0.9 }); x.restore();
    });
    T(p.hint || '', 540, 1424, 34, WHITE, { w: 700, a: P(u, 1.4, 0.3), max: 900 });
  },
};

const sceneAt = (t) => scenes.find((s) => t < s.t0 + s.d) || POLL;
function draw(t) {
  const s = sceneAt(t), u = t - s.t0;
  draw3d(t, s);
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(gl.domElement, 0, 0, W, H);
  shade(0, 700, 'rgba(18,5,29,.97)'); shade(H, 1350, 'rgba(18,5,29,.96)');
  topline(t, s);
  if (s.kind === 'cause' || s.kind === 'fix') heading(s.part, u, (s.part.slots && BOARD) || s.part.toggle ? 920 : 780); // chừa chỗ cho dấu ✓ ✕
  PAINT[s.kind](t, u, s);
  subtitles(t, s);
  for (const one of scenes.slice(1)) { const f = 1 - Math.abs(t - one.t0) / 0.1; if (f > 0) { x.globalAlpha = f * 0.35; x.fillStyle = '#ffd9ee'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; } }
}
window.frame = (t, scale = 2, q = 0.92) => {
  draw(t);
  if (scale >= 2) return out.toDataURL('image/jpeg', q);
  small.width = (W * scale) / 2; small.height = (H * scale) / 2; sg.drawImage(out, 0, 0, small.width, small.height);
  return small.toDataURL('image/jpeg', q);
};
/** Chữ ra ngoài lề an toàn, thấp quá sàn phụ đề (1530) thì chặn; bị thu nhỏ quá nhiều thì nhắc. */
window.checkLayout = () => {
  const bad = [], seen = new Set();
  for (const s of scenes) for (const k of [0.45, 0.75, 0.97]) {
    LOG = []; draw(s.t0 + s.d * k);
    for (const e of LOG) {
      const id = s.id + e.text;
      if (seen.has(id)) continue;
      const issue = e.x0 < 40 || e.x1 > 1040 || e.y1 > 1532 || e.y0 < 190 ? ['blocking', 'chữ ra ngoài vùng an toàn'] : e.shrink < 0.5 ? ['warning', `chữ dài, bị thu còn ${Math.round(e.shrink * 100)}%`] : null;
      if (issue) { seen.add(id); bad.push({ scene: s.id, level: issue[0], issue: issue[1], text: e.text }); }
    }
  }
  return bad;
};
await Promise.all([['400', DISPLAY], ['700', TEXT], ['800', TEXT]].map(([w, f]) => document.fonts.load(`${w} 40px "${f}"`, 'Aăạỗđ₫1')));
draw(0);
window.ready = true;
