// ============================================================
// KHUÔN VIDEO MẶT CẮT 2D — engine dựng hình theo kịch bản JSON
// Toạ độ thế giới: x sang phải, y xuống dưới, đơn vị px ở zoom 1.
// Mỗi vật thể neo ở (x, y) = giữa-đáy, vẽ hướng lên (y âm).
// ============================================================
(function () {
  const W = 1080, H = 1920;
  const C = {
    red: '#ff3b30', yellow: '#ffc21a', green: '#5be35b', white: '#ffffff',
    soil: '#7a4a2b', soilDark: '#5e3820', grass: '#5fae3c', grassDark: '#3f8a2a',
    concrete: '#d9d6cf', steel: '#8b949c', wood: '#a0703f', woodDark: '#6e4824',
    water: '#5aa9e6', mud: '#7b5a3a', sky1: '#5f9fd8', sky2: '#cfe6f5'
  };
  const INSTANT = { face: 1, pose: 1, mouth: 1, lid: 1, lemon: 1, tool: 1, toolBack: 1, holding: 1, hat: 1 };
  const MARK = { '*': C.red, '^': C.yellow, '~': C.green };

  // ---------- tiện ích ----------
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = {
    linear: t => t,
    out: t => 1 - Math.pow(1 - t, 3),
    inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    bounce: t => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; }
  };
  function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mixColor(a, b, t) { const x = hexToRgb(a), y = hexToRgb(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); }
  function shade(hex, k) { return k >= 0 ? mixColor(hex, '#ffffff', k) : mixColor(hex, '#000000', -k); }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }
  function rr(ctx, x, y, w, h, r) { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  const OUT = 'rgba(40,25,15,0.55)';
  function fillStroke(ctx, fill, lw = 3, stroke) { ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw * .85; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.strokeStyle = stroke || (typeof fill === 'string' && fill[0] === '#' ? hexA(shade(fill, -.5), .8) : 'rgba(55,32,18,.45)'); ctx.stroke(); } }
  function hexA(hex, a) { const n = parseInt(hex.slice(1, 7), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }

  // ---------- texture vẽ sẵn ----------
  const TEX = {};
  function makeTex(name, w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); TEX[name] = c; return c; }
  function buildTextures() {
    makeTex('soil', 512, 512, (g, w, h) => {
      g.fillStyle = C.soil; g.fillRect(0, 0, w, h); const r = rng(7);
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < .5 ? '60,35,18' : '150,105,70'},${.15 + r() * .25})`; g.beginPath(); g.ellipse(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2.5, 0, 0, 7); g.fill(); }
      for (let i = 0; i < 22; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 7; g.fillStyle = ['#9c8f84', '#b7aa9c', '#6f655d', '#a1856a'][i % 4]; g.beginPath(); g.ellipse(x, y, s, s * .7, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.stroke(); }
    });
    makeTex('concrete', 256, 256, (g, w, h) => { g.fillStyle = C.concrete; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${r() * .06})`; g.fillRect(r() * w, r() * h, 2, 2); } });
    makeTex('sand', 256, 256, (g, w, h) => { g.fillStyle = '#e3c58a'; g.fillRect(0, 0, w, h); const r = rng(11); for (let i = 0; i < 1600; i++) { g.fillStyle = ['#c9a86a', '#f2dba8', '#b99257'][i % 3]; g.fillRect(r() * w, r() * h, 2, 2); } });
    makeTex('gravel', 256, 256, (g, w, h) => { g.fillStyle = '#8c8279'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 260; i++) { const s = 5 + r() * 6; g.fillStyle = ['#a89d92', '#77706a', '#c2b8ad', '#968a7c'][i % 4]; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * .75, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1.2; g.stroke(); } });
    makeTex('bigGravel', 256, 256, (g, w, h) => { g.fillStyle = '#6f675f'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 70; i++) { const s = 12 + r() * 12; g.fillStyle = ['#a39686', '#857a6e', '#b9ad9e', '#6e655c'][i % 4]; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * .7, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.stroke(); } });
    makeTex('charcoal', 256, 256, (g, w, h) => { g.fillStyle = '#2b2b2e'; g.fillRect(0, 0, w, h); const r = rng(13); for (let i = 0; i < 160; i++) { const s = 4 + r() * 8; g.fillStyle = ['#3d3d42', '#1b1b1d', '#4a4a50'][i % 3]; g.beginPath(); g.moveTo(r() * w, r() * h); const x = r() * w, y = r() * h; g.rect(x, y, s, s * .8); g.fill(); } });
    makeTex('mud', 256, 256, (g, w, h) => { g.fillStyle = C.mud; g.fillRect(0, 0, w, h); const r = rng(17); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < .5 ? '50,30,15' : '160,120,80'},.35)`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 2.5, 0, 7); g.fill(); } });
    makeTex('wood', 256, 64, (g, w, h) => { g.fillStyle = C.wood; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,45,15,.35)'; g.lineWidth = 2; for (let y = 6; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * .05 + y) * 2); g.stroke(); } });
  }
  function pat(ctx, name, scale = 1, ox = 0, oy = 0) { const p = ctx.createPattern(TEX[name], 'repeat'); p.setTransform(new DOMMatrix().translate(ox, oy).scale(scale)); return p; }

  // ---------- tiền xử lý kịch bản ----------
  let S = null, OBJS = [], SENT = [], CHUNKS = [], DURATION = 0, CAMKEYS = [], FX = [];
  function parseText(raw) {
    // trả về danh sách từ: {w, color}
    const out = []; let color = null; let buf = '';
    const push = () => { if (buf.trim()) buf.trim().split(/\s+/).forEach(w => out.push({ w, color })); buf = ''; };
    for (const ch of raw) {
      if (MARK[ch] !== undefined) { push(); color = color ? null : MARK[ch]; continue; }
      buf += ch;
    }
    push(); return out;
  }
  function syl(w) { let n = 1; if (/[,;:]$/.test(w)) n += 1.2; if (/[.!?…]$/.test(w)) n += 1.6; if (/\d/.test(w)) n += w.replace(/\D/g, '').length * .6; return n; }
  const norm = s => s.toLowerCase().normalize('NFC').replace(/[.,!?;:…"“”()]/g, '');

  function buildTimeline(spec, timing) {
    const rate = (spec.meta && spec.meta.syllablesPerSec) || 4.6;
    const gap = (spec.meta && spec.meta.gap) || 0.25;
    let t = (spec.meta && spec.meta.lead) || 0.3;
    SENT = spec.sentences.map((s, i) => {
      const words = parseText(s.text);
      const weights = words.map(w => syl(w.w));
      const tot = weights.reduce((a, b) => a + b, 0);
      let t0, t1;
      if (timing && timing[i]) { t0 = timing[i][0]; t1 = timing[i][1]; }
      else { t0 = t; t1 = t + tot / rate; t = t1 + gap; }
      let acc = 0;
      words.forEach((w, k) => { w.t = t0 + (acc / tot) * (t1 - t0); acc += weights[k]; w.te = t0 + (acc / tot) * (t1 - t0); });
      return { i, t0, t1, words, src: s };
    });
    const tail = (spec.meta && spec.meta.tail) || 3.2;
    DURATION = SENT[SENT.length - 1].t1 + tail;
    // các cụm phụ đề 1-3 từ
    CHUNKS = [];
    const maxW = (spec.meta && spec.meta.wordsPerChunk) || 3;
    SENT.forEach(s => {
      let cur = [];
      const flush = () => { if (cur.length) { CHUNKS.push({ words: cur, t: cur[0].t, sent: s.i }); cur = []; } };
      s.words.forEach((w, k) => {
        const prevNum = cur.length && /^\d+([.,]\d+)?$/.test(cur[cur.length - 1].w);
        if (cur.length && ((cur.length >= maxW && !prevNum) || cur.length > maxW || (cur[0].color !== w.color))) flush();
        cur.push(w);
        if (/[,.;:!?…]$/.test(w.w)) flush();
      });
      flush();
    });
    CHUNKS.forEach((c, k) => { const n = CHUNKS[k + 1]; const last = c.words[c.words.length - 1]; c.te = n && n.sent === c.sent ? n.t : last.te + 0.25; });
  }
  // thời điểm: số giây từ đầu câu | "@từ khóa" | "@từ khóa+0.3" | "end-0.5" | {abs: 12.3}
  function resolveTime(v, sIdx) {
    const s = SENT[sIdx];
    if (v == null) return s.t0;
    if (typeof v === 'number') return s.t0 + v;
    if (typeof v === 'object' && v.abs != null) return v.abs;
    let off = 0; let str = String(v);
    const m = str.match(/^(.*?)([+-]\d+(\.\d+)?)$/); if (m && m[1]) { str = m[1]; off = parseFloat(m[2]); }
    if (str === 'end') return s.t1 + off;
    if (str === 'start') return s.t0 + off;
    if (str[0] === '@') {
      const key = norm(str.slice(1)).split(/\s+/);
      const ws = s.words.map(w => norm(w.w));
      for (let k = 0; k < ws.length; k++) {
        let ok = true; for (let j = 0; j < key.length; j++) if (ws[k + j] !== key[j]) { ok = false; break; }
        if (ok) return s.words[k].t + off;
      }
      console.warn('Không thấy từ khóa', str, 'trong câu', sIdx + 1);
      return s.t0 + off;
    }
    return s.t0 + (parseFloat(str) || 0);
  }

  function buildObjects(spec) {
    OBJS = []; CAMKEYS = []; FX = [];
    const byId = {};
    const add = (o, sIdx) => {
      const ob = Object.assign({ x: 0, y: 0, z: 0, scale: 1, alpha: 1, rot: 0 }, o);
      ob.tIn = sIdx == null ? -1 : resolveTime(o.at, sIdx);
      ob.dur = o.dur != null ? o.dur : (o.anim === 'none' || sIdx == null ? 0 : 0.45);
      ob.tOut = Infinity; ob.tweens = [];
      ob.sIdx = sIdx;
      if (o.id) byId[o.id] = ob;
      OBJS.push(ob); return ob;
    };
    (spec.world.objects || []).forEach(o => add(Object.assign({ anim: 'none' }, o), null));
    spec.sentences.forEach((s, i) => {
      (s.add || []).forEach(o => add(o, i));
      (s.remove || []).forEach(r => { const id = typeof r === 'string' ? r : r.id; const ob = byId[id]; if (ob) { ob.tOut = resolveTime(typeof r === 'string' ? null : r.at, i); ob.outDur = (r.dur != null ? r.dur : 0.35); } });
      (s.tween || []).forEach(tw => { const ob = byId[tw.id]; if (!ob) { console.warn('tween: không có id', tw.id); return; } const t0 = resolveTime(tw.at, i); ob.tweens.push({ t0, t1: t0 + (tw.dur != null ? tw.dur : 0.8), set: tw.set, ease: tw.ease || 'inOut' }); });
      if (s.cam) { const arr = Array.isArray(s.cam) ? s.cam : [s.cam]; arr.forEach(c => CAMKEYS.push({ t: resolveTime(c.at, i), dur: c.dur != null ? c.dur : 0.9, x: c.x, y: c.y, zoom: c.zoom, ease: c.ease || 'inOut' })); }
      (s.fx || []).forEach(f => FX.push(Object.assign({}, f, { t: resolveTime(f.at, i) })));
    });
    OBJS.forEach(o => o.tweens.sort((a, b) => a.t0 - b.t0));
    OBJS.sort((a, b) => a.z - b.z);
    CAMKEYS.sort((a, b) => a.t - b.t);
  }
  function propsAt(o, t) {
    const p = Object.assign({}, o);
    for (const tw of o.tweens) {
      if (t < tw.t0) break;
      const k = ease[tw.ease](clamp((t - tw.t0) / Math.max(1e-6, tw.t1 - tw.t0)));
      for (const key in tw.set) {
        const from = p[key], to = tw.set[key];
        if (INSTANT[key]) p[key] = to;
        else if (typeof to === 'number' && typeof from === 'number') p[key] = lerp(from, to, k);
        else if (typeof to === 'string' && typeof from === 'string' && to[0] === '#' && from[0] === '#') p[key] = mixColor(from, to, k);
        else p[key] = k >= 1 ? to : from;
      }
      p['_tw_' + Object.keys(tw.set).join('_')] = (t >= tw.t0 && t <= tw.t1);
      if (tw.set.x !== undefined && t >= tw.t0 && t <= tw.t1) p._moving = true, p._dir = Math.sign(tw.set.x - (from_x(o, tw)));
    }
    return p;
  }
  function from_x(o, tw) { let x = o.x; for (const q of o.tweens) { if (q === tw) break; if (q.set.x !== undefined) x = q.set.x; } return x; }

  function camAt(t) {
    const c0 = S.world.camera || { x: 540, y: 900, zoom: 1 };
    let cam = { x: c0.x, y: c0.y, zoom: c0.zoom || 1 };
    for (const k of CAMKEYS) {
      if (t < k.t) break;
      const e = ease[k.ease](clamp((t - k.t) / Math.max(1e-6, k.dur)));
      const tgt = { x: k.x != null ? k.x : cam.x, y: k.y != null ? k.y : cam.y, zoom: k.zoom != null ? k.zoom : cam.zoom };
      cam = { x: lerp(cam.x, tgt.x, e), y: lerp(cam.y, tgt.y, e), zoom: lerp(cam.zoom, tgt.zoom, e) };
    }
    // rung lắc
    for (const f of FX) if (f.type === 'shake' && t >= f.t && t < f.t + (f.dur || .6)) { const a = (f.amp || 18) * (1 - (t - f.t) / (f.dur || .6)); cam.x += Math.sin(t * 90) * a; cam.y += Math.cos(t * 77) * a; }
    // trôi nhẹ cho đỡ khô
    cam.zoom *= 1 + 0.012 * Math.sin(t * 0.35);
    return cam;
  }

  // ================= THƯ VIỆN HÌNH =================
  const D = {};
  // --- nền ---
  D.sky = (ctx, o, t, cam) => { /* vẽ ở screen space trong renderAt */ };
  D.ground = (ctx, o) => {
    const x0 = -(o.w || 8000) / 2, w = o.w || 8000, depth = o.depth || 3000;
    ctx.fillStyle = pat(ctx, 'soil', 1.4); ctx.fillRect(x0, 0, w, depth);
    // lớp đất mặt sẫm, các tầng đất có vân
    let g = ctx.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, 'rgba(45,25,12,.75)'); g.addColorStop(1, 'rgba(45,25,12,0)'); ctx.fillStyle = g; ctx.fillRect(x0, 0, w, 160);
    for (let k = 1; k < 7; k++) { const y = k * 330; ctx.beginPath(); ctx.moveTo(x0, y); for (let x = x0; x <= x0 + w; x += 60) ctx.lineTo(x, y + Math.sin(x * .004 + k) * 18); ctx.lineTo(x0 + w, y + 120); ctx.lineTo(x0, y + 120); ctx.closePath(); ctx.fillStyle = k % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,220,180,.05)'; ctx.fill(); }
    g = ctx.createLinearGradient(0, 0, 0, depth); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = g; ctx.fillRect(x0, 0, w, depth);
    // rễ cỏ
    ctx.strokeStyle = 'rgba(40,22,10,.45)'; ctx.lineWidth = 2; const r = rng(91); ctx.beginPath(); for (let x = x0; x < x0 + w; x += 26) { const l = 10 + r() * 22; ctx.moveTo(x, 4); ctx.quadraticCurveTo(x + r() * 10 - 5, l * .6, x + r() * 12 - 6, l); } ctx.stroke();
    // thảm cỏ có khối
    g = ctx.createLinearGradient(0, -40, 0, 6); g.addColorStop(0, '#7cc552'); g.addColorStop(.55, '#58a33a'); g.addColorStop(1, '#2f6e22'); ctx.fillStyle = g; ctx.fillRect(x0, -34, w, 40);
    // mép cỏ rủ xuống mặt cắt đất + bóng dưới mép
    g = ctx.createLinearGradient(0, 4, 0, 26); g.addColorStop(0, 'rgba(20,10,4,.55)'); g.addColorStop(1, 'rgba(20,10,4,0)'); ctx.fillStyle = g; ctx.fillRect(x0, 4, w, 24);
    ctx.fillStyle = '#3f8a2c'; ctx.beginPath(); ctx.moveTo(x0, 4); for (let x = x0; x <= x0 + w; x += 18) ctx.lineTo(x, 6 + ((x * 7) % 11)); ctx.lineTo(x0 + w, 0); ctx.lineTo(x0, 0); ctx.closePath(); ctx.fill();
    // ba lớp lá cỏ: lớp sau tối, lớp giữa, lớp trước sáng và cao
    const blades = (col, y0, step, hMin, hVar, lw, sd) => { const rb = rng(sd); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.beginPath(); for (let x = x0; x < x0 + w; x += step * (.6 + rb() * .8)) { const hh = hMin + rb() * hVar, lean = (rb() - .5) * hh * .6; ctx.moveTo(x, y0); ctx.quadraticCurveTo(x + lean * .3, y0 - hh * .6, x + lean, y0 - hh); } ctx.stroke(); };
    blades('#2f7424', -30, 6, 10, 14, 2.6, 11); blades('#4f9e35', -28, 7, 12, 16, 2.4, 12); blades('#7cc552', -26, 9, 9, 14, 2.2, 13); blades('#a6e070', -24, 23, 6, 10, 1.8, 14);
    // khóm cỏ cao và hoa dại rải rác
    { const rb = rng(15); for (let x = x0; x < x0 + w; x += 90 + rb() * 160) { for (let k = 0; k < 7; k++) { const hh = 22 + rb() * 22, lean = (k - 3) * 4 + (rb() - .5) * 6; ctx.strokeStyle = k % 2 ? '#5aa93c' : '#3d8a2a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + k * 3, -26); ctx.quadraticCurveTo(x + k * 3 + lean * .4, -26 - hh * .6, x + k * 3 + lean, -26 - hh); ctx.stroke(); }
        if (rb() < .45) { const fx = x + 30 + rb() * 30, fy = -40 - rb() * 10; ctx.strokeStyle = '#4f9e35'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(fx, -26); ctx.lineTo(fx, fy); ctx.stroke(); ctx.fillStyle = ['#fff6d8', '#ffd84a', '#f6a6c9'][Math.floor(rb() * 3)]; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(fx + Math.cos(k * 1.257) * 3.4, fy + Math.sin(k * 1.257) * 3.4, 2.6, 0, 7); ctx.fill(); } ctx.fillStyle = '#e0952a'; ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, 7); ctx.fill(); } } }
    // sỏi trong đất có khối và bóng
    { const rb = rng(27); for (let i = 0; i < w / 55; i++) { const px = x0 + rb() * w, py = 40 + rb() * 900, pr = 5 + rb() * 11; ctx.fillStyle = 'rgba(20,10,5,.35)'; ctx.beginPath(); ctx.ellipse(px + 2, py + 3, pr, pr * .7, 0, 0, 7); ctx.fill(); const pg = ctx.createRadialGradient(px - pr * .35, py - pr * .35, 1, px, py, pr); pg.addColorStop(0, '#d8cfc2'); pg.addColorStop(1, '#8a7f72'); ctx.fillStyle = pg; ctx.beginPath(); ctx.ellipse(px, py, pr, pr * .7, rb(), 0, 7); ctx.fill(); } }
  };
  D.hills = (ctx, o) => { const w = o.w || 6000, H0 = o.h || 260; ctx.beginPath(); ctx.moveTo(-w / 2, 0); for (let x = -w / 2; x <= w / 2; x += 40) ctx.lineTo(x, -H0 * (0.55 + 0.45 * Math.sin(x * 0.0021 + (o.seed || 0)) * Math.cos(x * 0.0013))); ctx.lineTo(w / 2, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, -H0, 0, 0); g.addColorStop(0, shade(o.color || '#8cc58a', .12)); g.addColorStop(1, shade(o.color || '#8cc58a', -.12)); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); { const far = 1 - (o.parallax != null ? o.parallax : 1); const hz = ctx.createLinearGradient(0, -H0, 0, 0); hz.addColorStop(0, `rgba(215,235,250,${.1 + far * .35})`); hz.addColorStop(1, `rgba(215,235,250,${.02 + far * .15})`); ctx.fillStyle = hz; ctx.fillRect(-w / 2, -H0 * 1.1, w, H0 * 1.1); }
    const r = rng(3 + (o.seed || 0)); for (let i = 0; i < 70; i++) { const x = -w / 2 + r() * w, y = -r() * H0 * .7; ctx.fillStyle = `rgba(40,90,40,${.12 + r() * .12})`; ctx.beginPath(); ctx.ellipse(x, y, 20 + r() * 30, 12 + r() * 14, 0, 0, 7); ctx.fill(); } ctx.restore(); };
  function foliage(ctx, x, y, r, base, seed) {
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); g.addColorStop(0, shade(base, .28)); g.addColorStop(.6, base); g.addColorStop(1, shade(base, -.35));
    ctx.beginPath(); const rnd = rng(seed); for (let a = 0; a <= Math.PI * 2 + .01; a += Math.PI / 9) { const rr2 = r * (.9 + rnd() * .14); ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(20,55,20,.45)'; ctx.stroke();
    ctx.save(); ctx.clip();
    const sh = ctx.createLinearGradient(0, y - r, 0, y + r); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,40,10,.35)'); ctx.fillStyle = sh; ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
    const nL = Math.min(60, Math.round(r * .9));
    for (let i = 0; i < nL; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * .95, lx = x + Math.cos(a) * d, ly = y + Math.sin(a) * d, up = (y - ly) / r;
      const ls = r * (.07 + rnd() * .05); ctx.fillStyle = up > .1 ? `rgba(230,255,170,${.18 + rnd() * .14})` : `rgba(15,50,15,${.16 + rnd() * .14})`;
      ctx.beginPath(); ctx.ellipse(lx, ly, ls, ls * .55, rnd() * 3, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,210,.14)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(x - r * .3 + rnd() * r * .5, y - r * .5 + rnd() * r * .35, r * .14, r * .08, -.5, 0, 7); ctx.fill(); }
  }
  D.tree = (ctx, o) => {
    const h = o.h || 380, base = o.color || '#4f9a3a';
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(10, 2, h * .26, 12, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.quadraticCurveTo(-10, -h * .25, -12, -h * .5); ctx.lineTo(12, -h * .5); ctx.quadraticCurveTo(10, -h * .25, 20, 0); ctx.closePath();
    let g = ctx.createLinearGradient(-18, 0, 20, 0); g.addColorStop(0, '#4a321d'); g.addColorStop(.5, '#7a5634'); g.addColorStop(1, '#3e2a18'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(30,18,8,.6)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(30,18,8,.4)'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; { const rb = rng(h | 0); for (let k = 0; k < 7; k++) { const x0 = -10 + rb() * 20, y0 = -rb() * h * .42 - 10; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (rb() - .5) * 6, y0 - 14, x0 + (rb() - .5) * 4, y0 - 26 - rb() * 18); ctx.stroke(); } }
    ctx.fillStyle = '#5a3d24'; [[-1, 1], [1, 1]].forEach(([sd]) => { ctx.beginPath(); ctx.moveTo(sd * 12, -18); ctx.quadraticCurveTo(sd * 22, -4, sd * 34, 1); ctx.lineTo(sd * 14, 1); ctx.closePath(); ctx.fill(); });
    ctx.strokeStyle = '#5e4229'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, -h * .42); ctx.lineTo(-h * .13, -h * .58); ctx.moveTo(2, -h * .45); ctx.lineTo(h * .14, -h * .6); ctx.stroke();
    [[-h * .17, -h * .56, h * .19], [h * .17, -h * .58, h * .19], [0, -h * .5, h * .2], [-h * .06, -h * .74, h * .22], [h * .09, -h * .7, h * .2]].forEach(([x, y, r], i) => foliage(ctx, x, y, r, base, 11 + i));
  };
  D.bush = (ctx, o) => { const w = o.w || 160; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 2, w * .55, 9, 0, 0, 7); ctx.fill(); [[-w * .3, w * .27], [w * .3, w * .26], [0, w * .34]].forEach(([x, r], i) => foliage(ctx, x, -r * .75, r, o.color || '#4c8f36', 31 + i)); };
  D.house = (ctx, o) => { // nhà quê mái ngói
    const w = o.w || 620, h = o.h || 330;
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(-w / 2, -h, w, h); ctx.strokeStyle = OUT; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(-w / 2, -h, w, 30);
    ctx.beginPath(); ctx.moveTo(-w / 2 - 50, -h); ctx.lineTo(-w / 2 + 70, -h - 170); ctx.lineTo(w / 2 - 70, -h - 170); ctx.lineTo(w / 2 + 50, -h); ctx.closePath(); fillStroke(ctx, '#b5502f', 3);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-w / 2 - 50, -h); ctx.lineTo(-w / 2 + 70, -h - 170); ctx.lineTo(w / 2 - 70, -h - 170); ctx.lineTo(w / 2 + 50, -h); ctx.closePath(); ctx.clip();
    for (let y = -h - 170, row = 0; y < -h + 4; y += 20, row++) { for (let x = -w / 2 - 60 + (row % 2) * 13; x < w / 2 + 60; x += 26) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x + 13, y, 13, Math.PI, 0, true); const tg = ctx.createLinearGradient(0, y, 0, y + 14); tg.addColorStop(0, '#c9643c'); tg.addColorStop(1, '#93391f'); ctx.fillStyle = tg; ctx.fill(); ctx.strokeStyle = 'rgba(70,18,8,.55)'; ctx.lineWidth = 1.5; ctx.stroke(); } }
    const rg = ctx.createLinearGradient(0, -h - 170, 0, -h); rg.addColorStop(0, 'rgba(255,220,180,.18)'); rg.addColorStop(1, 'rgba(40,10,0,.25)'); ctx.fillStyle = rg; ctx.fillRect(-w, -h - 180, w * 2, 190); ctx.restore();
    ctx.fillStyle = '#7d2c16'; rr(ctx, -w / 2 + 64, -h - 178, w - 128, 12, 5); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-w / 2, -h, w, 18);
    { const rs = rng(77); for (let i = 0; i < 10; i++) { ctx.fillStyle = `rgba(120,95,60,${.05 + rs() * .07})`; ctx.beginPath(); ctx.ellipse(-w / 2 + rs() * w, -h * (.15 + rs() * .7), 20 + rs() * 50, 10 + rs() * 30, 0, 0, 7); ctx.fill(); } }
    ctx.fillStyle = '#8f8a80'; ctx.fillRect(-w / 2 - 6, -22, w + 12, 22); { const rs = rng(9); for (let x = -w / 2 - 6; x < w / 2 + 6; x += 34 + rs() * 10) { ctx.strokeStyle = 'rgba(40,35,30,.45)'; ctx.lineWidth = 2; ctx.strokeRect(x, -22, 34, 11); ctx.strokeRect(x + 17, -11, 34, 11); } }
    // cửa + cửa sổ
    rr(ctx, -55, -200, 110, 200, 6); fillStroke(ctx, '#6f4a2a', 3); ctx.fillStyle = '#8d6238'; ctx.fillRect(-48, -192, 46, 186); ctx.fillRect(2, -192, 46, 186); ctx.strokeStyle = 'rgba(50,28,12,.5)'; ctx.lineWidth = 1.5; for (let x = -40; x < 48; x += 11) { if (Math.abs(x) < 3) continue; ctx.beginPath(); ctx.moveTo(x, -190); ctx.lineTo(x, -8); ctx.stroke(); } ctx.fillStyle = '#d9b44a'; ctx.beginPath(); ctx.arc(-8, -100, 3.5, 0, 7); ctx.arc(8, -100, 3.5, 0, 7); ctx.fill();
    [-w / 2 + 120, w / 2 - 120].forEach(x => { rr(ctx, x - 55, -230, 110, 100, 4); fillStroke(ctx, '#3d5a73', 3); ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x, -230); ctx.lineTo(x, -130); ctx.moveTo(x - 55, -180); ctx.lineTo(x + 55, -180); ctx.stroke(); ctx.fillStyle = '#2f6b3a'; ctx.fillRect(x - 85, -232, 26, 104); ctx.fillRect(x + 59, -232, 26, 104); });
  };
  D.cloud = (ctx, o) => { const s = o.size || 1; const blobs = [[0, 0, 60], [55, 10, 45], [-55, 12, 42], [25, -30, 45], [-22, -22, 40], [90, 22, 30], [-92, 24, 28]];
    const path = () => { ctx.beginPath(); blobs.forEach(([x, y, r]) => { ctx.moveTo(x * s + r * s, y * s); ctx.arc(x * s, y * s, r * s, 0, 7); }); };
    ctx.save(); path(); ctx.rect(-130 * s, 30 * s, 260 * s, 200 * s); ctx.clip('evenodd'); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(-140 * s, -90 * s, 280 * s, 126 * s); ctx.clip(); path();
    const g = ctx.createLinearGradient(0, -75 * s, 0, 40 * s); g.addColorStop(0, '#ffffff'); g.addColorStop(.55, '#f4f8fc'); g.addColorStop(1, '#c9d6e6'); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(10 * s, -42 * s, 38 * s, 14 * s, 0, 0, 7); ctx.fill(); ctx.restore(); };
  D.sun = (ctx, o, t) => { const r = o.r || 90; { const g = ctx.createRadialGradient(0, 0, r * .8, 0, 0, r * 3.2); g.addColorStop(0, 'rgba(255,240,170,.55)'); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3.2, 0, 7); ctx.fill(); } ctx.save(); ctx.rotate(t * .3); ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 10; ctx.lineCap = 'round'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.25, Math.sin(a) * r * 1.25); ctx.lineTo(Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.6); ctx.stroke(); } ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); { const g = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r); g.addColorStop(0, '#fff6c0'); g.addColorStop(.5, '#ffd54a'); g.addColorStop(1, '#f5a623'); fillStroke(ctx, g, 4, '#f0a500'); } };

  // --- khối chung ---
  D.box = (ctx, o) => {
    const w = o.w || 100, h = o.h || 100; rr(ctx, -w / 2, -h, w, h, o.radius || 0);
    const fill = o.texture ? pat(ctx, o.texture, o.texScale || 1) : (o.fill || '#cccccc');
    fillStroke(ctx, fill, o.lw != null ? o.lw : 3, o.stroke || OUT);
    if (o.rivets) { ctx.fillStyle = o.rivetColor || '#c0573e'; const step = 26; for (let x = -w / 2 + 12; x < w / 2 - 6; x += step) { ctx.beginPath(); ctx.arc(x, -h + 10, 3, 0, 7); ctx.arc(x, -10, 3, 0, 7); ctx.fill(); } }
    if (o.label) { ctx.fillStyle = o.labelColor || '#222'; ctx.font = `800 ${o.labelSize || 30}px Montserrat`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.label, 0, -h / 2); }
  };
  D.circle = (ctx, o) => { ctx.beginPath(); ctx.arc(0, -(o.r || 40), o.r || 40, 0, 7); fillStroke(ctx, o.fill || '#ccc', o.lw != null ? o.lw : 3); };
  D.layer = (ctx, o, t) => { // lớp vật liệu: sand | gravel | bigGravel | charcoal | mud | concrete
    const w = o.w || 300, h = o.h || 60;
    ctx.fillStyle = pat(ctx, o.kind || 'sand', o.texScale || 1, o.x * 0.37, 0); ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-w / 2, -h, w, 4);
    if (o.label) labelTag(ctx, o.label, w / 2 + 24, -h / 2, o.labelColor);
  };
  function labelTag(ctx, text, x, y, color = '#fff') {
    ctx.font = '800 30px Montserrat'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(text, x + 26, y); ctx.fillStyle = color; ctx.fillText(text, x + 26, y);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 18, y); ctx.lineTo(x + 18, y); ctx.stroke();
  }
  D.water = (ctx, o, t) => { // khối nước hình chữ nhật, level 0..1 của h
    const w = o.w || 300, h = (o.h || 200) * (o.level != null ? o.level : 1); if (h <= 0.5) return;
    const col = o.color || C.water;
    ctx.save(); ctx.globalAlpha *= (o.opacity != null ? o.opacity : 0.85);
    ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h);
    for (let x = -w / 2; x <= w / 2; x += 12) ctx.lineTo(x, -h + Math.sin(x * .05 + t * 3) * (o.wave != null ? o.wave : 3));
    ctx.lineTo(w / 2, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, shade(col, .15)); g.addColorStop(1, shade(col, -.2)); ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    if (o.murk) { const r = rng(o.seed || 21); ctx.fillStyle = o.murkColor || 'rgba(90,60,30,.75)'; const n = Math.round(o.murk * w * h / 900); for (let i = 0; i < n; i++) { const px = -w / 2 + r() * w, py = -r() * h * .95; const s = 2 + r() * 3; ctx.beginPath(); ctx.arc(px + Math.sin(t * 1.3 + i) * 3, py + Math.cos(t + i) * 2, s, 0, 7); ctx.fill(); } }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-w / 2 + 8, -h + 8, w * .1, 5);
  };
  D.river = (ctx, o, t) => { // lòng sông cắt vào đất, y = mặt đất
    const w = o.w || 700, d = o.depth || 260;
    ctx.beginPath(); ctx.moveTo(-w / 2 - 40, -36); ctx.quadraticCurveTo(-w / 2, d * 1.15, 0, d); ctx.quadraticCurveTo(w / 2, d * 1.15, w / 2 + 40, -36); ctx.closePath(); fillStroke(ctx, '#4e3019', 0);
    ctx.save(); ctx.clip();
    const col = o.color || '#7d8f5a'; ctx.fillStyle = col; ctx.globalAlpha = .92; ctx.beginPath(); ctx.moveTo(-w, d + 50); for (let x = -w; x <= w; x += 14) ctx.lineTo(x, 6 + Math.sin(x * .03 + t * 2) * 5); ctx.lineTo(w, d + 50); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1; const r = rng(31); ctx.fillStyle = 'rgba(70,50,25,.7)'; for (let i = 0; i < 90; i++) { ctx.beginPath(); ctx.arc(-w / 2 + r() * w + Math.sin(t + i) * 6, 20 + r() * d, 2 + r() * 3, 0, 7); ctx.fill(); }
    ctx.restore();
  };
  D.tank = (ctx, o) => { // thùng/bể cắt đôi: vẽ thành, đáy, lòng sau
    const w = o.w || 300, h = o.h || 400, wall = o.wall || 18; const col = o.color || '#3d7cc9';
    ctx.fillStyle = o.inner || shade(col, .55); ctx.fillRect(-w / 2 + wall, -h, w - 2 * wall, h - wall);
    ctx.fillStyle = 'rgba(0,0,0,.07)'; for (let x = -w / 2 + wall + 30; x < w / 2 - wall; x += 60) ctx.fillRect(x, -h, 3, h - wall);
    [[-w / 2, -h, wall, h], [w / 2 - wall, -h, wall, h], [-w / 2, -wall, w, wall]].forEach(([x, y, ww, hh], i) => { ctx.beginPath(); ctx.rect(x, y, ww, hh); const g = i < 2 ? ctx.createLinearGradient(x, 0, x + ww, 0) : ctx.createLinearGradient(0, y, 0, y + hh); g.addColorStop(0, shade(col, i === 1 ? -.25 : .3)); g.addColorStop(.5, col); g.addColorStop(1, shade(col, -.3)); fillStroke(ctx, g, 2.5); });
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; for (let y = -h + 60; y < -wall - 20; y += 90) { [[-w / 2, wall], [w / 2 - wall, wall]].forEach(([x, ww]) => { ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x + ww - 2, y); ctx.stroke(); }); }
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-w / 2 + 4, -h, 5, h - 4); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(w / 2 - 7, -h, 5, h - 4);
    { const g2 = ctx.createLinearGradient(-w / 2 + wall, 0, -w / 2 + wall + 40, 0); g2.addColorStop(0, 'rgba(0,0,0,.22)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(-w / 2 + wall, -h, 40, h - wall); }
    if (o.rim !== false) { rr(ctx, -w / 2 - 8, -h - 12, wall + 16, 16, 5); fillStroke(ctx, shade(col, -.15), 2.5); rr(ctx, w / 2 - wall - 8, -h - 12, wall + 16, 16, 5); fillStroke(ctx, shade(col, -.15), 2.5); }
    if (o.label) { ctx.font = '800 30px Montserrat'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.lineJoin = 'round'; ctx.strokeText(o.label, 0, -h - 34); ctx.fillText(o.label, 0, -h - 34); }
  };
  D.tap = (ctx, o, t) => { // vòi nước gắn vào thành, hướng sang phải (flip:-1 để sang trái)
    const f = o.flip || 1; ctx.save(); ctx.scale(f, 1);
    rr(ctx, 0, -18, 60, 22, 6); fillStroke(ctx, '#b8bfc6', 2.5); rr(ctx, 44, -8, 18, 34, 4); fillStroke(ctx, '#9aa2aa', 2.5); rr(ctx, 18, -40, 22, 22, 4); fillStroke(ctx, '#d0412f', 2.5);
    ctx.restore();
    if (o.flow) { const len = o.flowLen || 140; ctx.fillStyle = o.flowColor || C.water; ctx.globalAlpha *= .85; rr(ctx, f * 53 - 6, 26, 12, len * o.flow, 6); ctx.fill(); for (let k = 0; k < 4; k++) { const ph = (t * 1.8 + k / 4) % 1; ctx.beginPath(); ctx.arc(f * 53, 26 + ph * len * o.flow, 7, 0, 7); ctx.fill(); } }
  };
  D.stand = (ctx, o) => { // chân kê gỗ
    const w = o.w || 300, h = o.h || 200; ctx.fillStyle = pat(ctx, 'wood'); rr(ctx, -w / 2, -h, w, 26, 4); fillStroke(ctx, pat(ctx, 'wood'), 2.5);
    [[-w / 2 + 14], [w / 2 - 40]].forEach(([x]) => { ctx.beginPath(); ctx.rect(x, -h + 26, 26, h - 26); fillStroke(ctx, C.wood, 2.5); });
    ctx.strokeStyle = C.woodDark; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-w / 2 + 30, -h + 40); ctx.lineTo(w / 2 - 30, -20); ctx.moveTo(w / 2 - 30, -h + 40); ctx.lineTo(-w / 2 + 30, -20); ctx.stroke();
  };
  D.pipe = (ctx, o, t, p) => { // points: [[dx,dy],...] tương đối (x,y); vẽ dần theo p
    const pts = o.points || [[0, 0], [100, 0]]; const th = o.thick || 22;
    const segs = []; let L = 0; for (let k = 1; k < pts.length; k++) { const l = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); segs.push(l); L += l; }
    const lim = L * (o.anim === 'draw' ? p : 1);
    const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); let acc = 0; for (let k = 1; k < pts.length; k++) { const l = segs[k - 1]; if (acc + l <= lim) ctx.lineTo(pts[k][0], pts[k][1]); else { const r = (lim - acc) / l; ctx.lineTo(lerp(pts[k - 1][0], pts[k][0], r), lerp(pts[k - 1][1], pts[k][1], r)); break; } acc += l; } };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    path(); ctx.strokeStyle = OUT; ctx.lineWidth = th + 6; ctx.stroke();
    path(); ctx.strokeStyle = o.color || '#9aa3ab'; ctx.lineWidth = th; ctx.stroke();
    if (!o._tunnel) { path(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = th * .25; ctx.stroke(); }
    if (o.flow) { // giọt chảy trong ống
      ctx.fillStyle = o.flowColor || C.water; const n = Math.max(2, Math.round(L / 50));
      for (let i = 0; i < n; i++) { const d = ((t * (o.speed || 120) + i * L / n) % L); if (d > lim) continue; let acc = 0; for (let k = 1; k < pts.length; k++) { const l = segs[k - 1]; if (d <= acc + l) { const r = (d - acc) / l; ctx.beginPath(); ctx.arc(lerp(pts[k - 1][0], pts[k][0], r), lerp(pts[k - 1][1], pts[k][1], r), th * (o._tunnel ? .26 : .28), 0, 7); ctx.fill(); break; } acc += l; } }
    }
  };
  D.drips = (ctx, o, t) => { // giọt nước rơi trong vùng w x h (từ trên xuống)
    const w = o.w || 200, h = o.h || 200, n = o.count || 14; const r = rng(o.seed || 41); ctx.fillStyle = o.color || C.water;
    for (let i = 0; i < n; i++) { const x = -w / 2 + r() * w, ph = (t * (o.speed || .7) + r()) % 1; ctx.beginPath(); ctx.ellipse(x, -h + ph * h, 5, 8, 0, 0, 7); ctx.fill(); }
  };
  D.particles = (ctx, o, t) => { // hạt chung: mode fall|rise|float|sink
    const w = o.w || 300, h = o.h || 300, n = o.count || 30; const r = rng(o.seed || 51);
    ctx.fillStyle = o.color || '#7a5a3a';
    for (let i = 0; i < n; i++) {
      const bx = -w / 2 + r() * w, by = r(), s = (o.size || 5) * (.6 + r() * .8), sp = (o.speed || .25) * (.7 + r() * .6);
      let y; const mode = o.mode || 'float';
      if (mode === 'fall') y = -h + ((by + t * sp) % 1) * h;
      else if (mode === 'rise') y = -((by + t * sp) % 1) * h;
      else if (mode === 'sink') { const k = clamp((t - (o._t0 || 0)) * sp * 1.6 - by * .6); y = lerp(-by * h, -s, ease.out(k)); }
      else y = -by * h + Math.sin(t * 1.5 + i) * 6;
      ctx.globalAlpha = o.glow ? .5 + .5 * Math.sin(t * 4 + i) : ctx.globalAlpha;
      ctx.beginPath(); ctx.arc(bx + Math.sin(t * 2 + i * 3) * 4, y, s, 0, 7); ctx.fill();
    }
  };
  D.bubbles = (ctx, o, t) => { const w = o.w || 200, h = o.h || 150, n = o.count || 16; const r = rng(o.seed || 61); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; for (let i = 0; i < n; i++) { const x = -w / 2 + r() * w, ph = (t * (.6 + r() * .8) + r()) % 1; const s = 4 + r() * 8; ctx.beginPath(); ctx.arc(x + Math.sin(t * 5 + i) * 4, -ph * h, s * (0.6 + ph * .6), 0, 7); ctx.stroke(); } };
  D.bacteria = (ctx, o, t) => { // vi khuẩn ngọ nguậy trong vùng
    const w = o.w || 200, h = o.h || 200, n = o.count || 8; const r = rng(o.seed || 71);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + r() * w, y = -r() * h, s = (o.size || 14) * (.8 + r() * .5), a = r() * 6 + Math.sin(t * 2 + i) * .4;
      const dy = (o.drift || 0) * ((t * .5 + r()) % 1) * h;
      ctx.save(); ctx.translate(x + Math.sin(t * 3 + i) * 5, Math.min(0, y + dy)); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * .8, 0, 0, 7); fillStroke(ctx, o.color || '#7cd34a', 2.5, '#2f6a1a');
      ctx.strokeStyle = '#2f6a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s * 1.6, 0); for (let k = 1; k <= 4; k++) ctx.lineTo(s * 1.6 + k * 5, Math.sin(t * 12 + k + i) * 4); ctx.stroke();
      ctx.fillStyle = '#1d1d1d'; ctx.beginPath(); ctx.arc(-s * .5, -s * .2, 2.5, 0, 7); ctx.arc(s * .1, -s * .2, 2.5, 0, 7); ctx.fill();
      ctx.restore();
    }
  };
  function woodLog(ctx, w, h, seed, endCap) { // khúc củi: thân vỏ cây + mặt cắt vân gỗ ở đầu phải
    const r = rng(seed || 3); rr(ctx, -w / 2, -h, w, h, h / 2);
    const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#9a6b3e'); g.addColorStop(.45, '#7a5030'); g.addColorStop(1, '#4e321c');
    fillStroke(ctx, g, 2.5, 'rgba(35,20,10,.75)');
    ctx.save(); rr(ctx, -w / 2, -h, w, h, h / 2); ctx.clip(); ctx.lineCap = 'round';
    for (let i = 0; i < Math.max(3, h / 5); i++) { const y = -h + (i + .5) * h / Math.max(3, h / 5); ctx.strokeStyle = i % 2 ? 'rgba(40,24,12,.45)' : 'rgba(170,120,70,.35)'; ctx.lineWidth = Math.max(1.2, h / 14); ctx.beginPath(); let x = -w / 2 + r() * 20; ctx.moveTo(x, y); while (x < w / 2) { const nx = x + 25 + r() * 45; ctx.lineTo(nx, y + (r() - .5) * h * .12); x = nx + 6 + r() * 14; ctx.moveTo(x, y + (r() - .5) * h * .1); } ctx.stroke(); }
    if (w > 60 && h > 14) { const kx = -w * .15 + r() * w * .2; ctx.fillStyle = 'rgba(45,28,14,.7)'; ctx.beginPath(); ctx.ellipse(kx, -h * .5, h * .18, h * .12, 0, 0, 7); ctx.fill(); }
    ctx.restore();
    if (endCap !== false && h >= 10) { const ex = w / 2 - h * .28; ctx.beginPath(); ctx.ellipse(ex, -h / 2, h * .3, h / 2 - 1, 0, 0, 7); fillStroke(ctx, '#e0bb82', 2, 'rgba(60,35,15,.8)');
      ctx.strokeStyle = 'rgba(150,95,45,.75)'; ctx.lineWidth = 1.3; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(ex, -h / 2, h * .3 * k / 4, (h / 2 - 1) * k / 4, 0, 0, 7); ctx.stroke(); } }
  }
  D.log = (ctx, o) => { const w = o.w || 170, h = o.h || 28; if (o.kind !== 'split') return woodLog(ctx, w, h, o.seed, o.endCap);
    // củi bổ: mặt trên là thớ gỗ sáng, dưới là vỏ; đầu khúc là mặt cắt hình quạt
    const r = rng(o.seed || 5); ctx.beginPath(); ctx.moveTo(-w / 2, -h * .15); ctx.lineTo(-w / 2 + 6, -h); ctx.lineTo(w / 2 - 8, -h * .95); ctx.lineTo(w / 2, -h * .2); ctx.quadraticCurveTo(w / 2, 0, w / 2 - h * .3, 0); ctx.lineTo(-w / 2 + h * .3, 0); ctx.quadraticCurveTo(-w / 2, 0, -w / 2, -h * .15); ctx.closePath();
    const g = ctx.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#e9c992'); g.addColorStop(.48, '#d2a768'); g.addColorStop(.52, '#6e4628'); g.addColorStop(1, '#4b2f1a'); fillStroke(ctx, g, 2.5, 'rgba(45,25,10,.8)');
    ctx.save(); ctx.clip(); ctx.lineCap = 'round'; for (let i = 0; i < 6; i++) { const y = -h * (.55 + i * .07); ctx.strokeStyle = 'rgba(160,110,55,.6)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-w / 2, y); for (let x = -w / 2; x <= w / 2; x += 20) ctx.lineTo(x, y + Math.sin(x * .05 + i + r() * 2) * 1.6); ctx.stroke(); }
    for (let i = 0; i < 4; i++) { const y = -h * (.12 + i * .1); ctx.strokeStyle = 'rgba(30,18,8,.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); let x = -w / 2 + r() * 15; ctx.moveTo(x, y); while (x < w / 2) { x += 20 + r() * 30; ctx.lineTo(x, y + (r() - .5) * 3); x += 8; ctx.moveTo(x, y); } ctx.stroke(); }
    ctx.restore();
    const ex = w / 2 - 4; ctx.beginPath(); ctx.moveTo(ex - h * .25, -h * .95); ctx.lineTo(ex + 2, -h * .2); ctx.quadraticCurveTo(ex, -h * .02, ex - h * .3, -h * .02); ctx.closePath(); fillStroke(ctx, '#e3bf86', 2, 'rgba(60,35,15,.8)');
  };
  D.fire = (ctx, o, t) => { const w = o.w || 120, h = o.h || 120, seed = o.seed || 1;
    if (o.logs !== false) { [[.14, -1], [-.14, 1]].forEach(([a, k], i) => { ctx.save(); ctx.translate(0, 6); ctx.rotate(a); woodLog(ctx, w * 1.15, Math.max(14, w * .16), 9 + i); ctx.restore(); }); }
    const R = Math.max(w, h) * 1.15; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0, -h * .3, 0, 0, -h * .3, R); g.addColorStop(0, 'rgba(255,150,40,.42)'); g.addColorStop(.5, 'rgba(255,110,30,.14)'); g.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -h * .3, R, 0, 7); ctx.fill(); ctx.restore();
    const layers = [['#c92e17', '#ff5a1f', 1, 1], ['#ff6a1a', '#ff9a2a', .8, .8], ['#ffa82a', '#ffd24a', .58, .6], ['#ffe88a', '#fffbe0', .32, .34]];
    layers.forEach(([c0, c1, sw, sh], L) => { const W = w * sw, H = h * sh, N = L === 3 ? 2 : 5;
      ctx.beginPath(); ctx.moveTo(-W / 2, 0);
      for (let k = 0; k < N; k++) { const u0 = k / N, u1 = (k + .5) / N, u2 = (k + 1) / N; const n = .5 + .5 * Math.sin(t * (6.5 + k * 1.3 + L) + k * 2.1 + seed + L * 1.7) * Math.sin(t * 3.1 + k);
        const th = H * (.55 + .45 * n) * (1 - Math.abs(u1 - .5) * .9), sway = Math.sin(t * 2.7 + k + L) * W * .06;
        const xT = -W / 2 + u1 * W + sway, xV = -W / 2 + u2 * W, vh = H * .28 * (1 - Math.abs(u2 - .5));
        ctx.quadraticCurveTo(-W / 2 + (u0 + .12 / N) * W, -th * .55, xT, -th); if (k < N - 1) ctx.quadraticCurveTo(xV - W * .02, -th * .45, xV, -vh); }
      ctx.lineTo(W / 2, 0); ctx.quadraticCurveTo(0, H * .1, -W / 2, 0); ctx.closePath();
      const lg = ctx.createLinearGradient(0, 0, 0, -H); lg.addColorStop(0, c1); lg.addColorStop(1, c0); ctx.fillStyle = lg; ctx.fill(); });
    const r = rng(seed * 13); ctx.fillStyle = '#ffd25a';
    for (let i = 0; i < (o.sparks != null ? o.sparks : 9); i++) { const sp = .5 + r(), ph = (t * .7 * sp + r()) % 1; const x = (r() - .5) * w * .6 + Math.sin(t * 3 + i) * w * .18 * ph, y = -h * .45 - ph * h * 1.1; ctx.globalAlpha = (1 - ph) * .95; ctx.beginPath(); ctx.arc(x, y, 2.2 + r() * 1.8, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; };
  D.tinder = (ctx, o, t) => { // tổ bùi nhùi: sợi cỏ khô, vỏ cây xé tơi
    const w = o.w || 110, h = o.h || 44, r = rng(o.seed || 21);
    ctx.beginPath(); ctx.moveTo(-w / 2, -h * .2); ctx.quadraticCurveTo(-w * .55, -h * 1.05, 0, -h * .95); ctx.quadraticCurveTo(w * .55, -h * 1.05, w / 2, -h * .2); ctx.quadraticCurveTo(0, h * .12, -w / 2, -h * .2); fillStroke(ctx, '#b88a3e', 2, 'rgba(70,45,15,.6)');
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) { const a0 = r() * Math.PI * 2, rx = w / 2 * (.3 + r() * .8), ry = h * .5 * (.4 + r() * .9), len = .5 + r() * 1.3;
      ctx.strokeStyle = ['#e6c46e', '#d2a24e', '#f0d998', '#a8772f', '#c9954a'][i % 5]; ctx.lineWidth = 1.3 + r() * 1.6; ctx.beginPath(); ctx.ellipse(0, -h * .45 - r() * 4, rx, ry, (r() - .5) * .3, a0, a0 + len); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, -h * .62, w * .2, h * .14, 0, 0, 7); ctx.fillStyle = 'rgba(80,50,18,.55)'; ctx.fill();
    const gl = o.glow || 0; if (gl > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const k = gl * (.8 + .2 * Math.sin(t * 9)); const g = ctx.createRadialGradient(0, -h * .6, 0, 0, -h * .6, w * .55); g.addColorStop(0, `rgba(255,140,40,${.85 * k})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -h * .6, w * .55, 0, 7); ctx.fill(); ctx.restore(); }
    for (let i = 0; i < 22; i++) { const a = Math.PI + r() * Math.PI; ctx.strokeStyle = ['#e8c878', '#c9954a', '#f3dea0'][i % 3]; ctx.lineWidth = 1.6; ctx.beginPath(); const x0 = Math.cos(a) * w * .42, y0 = -h * .45 + Math.sin(a) * h * .4; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 * 1.15, y0 - 10, x0 * 1.3 + (r() - .5) * 14, y0 - 6 - r() * 16); ctx.stroke(); }
  };
  D.bowdrill = (ctx, o, t) => { // bộ cung khoan: tấm gỗ đế, que xoay, khối tì tay, cung có dây quấn
    const run = o.run !== false, sp = o.speed || 2.2, bx = run ? Math.sin(t * Math.PI * sp) * 55 : 0, sh = 130;
    ctx.save(); ctx.translate(0, 0); woodLog(ctx, 250, 24, 31, false);
    ctx.beginPath(); ctx.moveTo(-14, -24); ctx.lineTo(-8, -12); ctx.lineTo(8, -12); ctx.lineTo(14, -24); ctx.closePath(); ctx.fillStyle = '#2d1a0d'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 2, 22, 6, 0, Math.PI, 0); ctx.fillStyle = '#2a1a10'; ctx.fill(); ctx.restore();
    // que
    ctx.save(); rr(ctx, -9, -24 - sh, 18, sh, 7); const sg = ctx.createLinearGradient(-9, 0, 9, 0); sg.addColorStop(0, '#7d5532'); sg.addColorStop(.5, '#c79a62'); sg.addColorStop(1, '#6a4527'); fillStroke(ctx, sg, 2, 'rgba(40,24,10,.8)');
    rr(ctx, -9, -24 - sh, 18, sh, 7); ctx.clip(); ctx.strokeStyle = 'rgba(60,35,15,.55)'; ctx.lineWidth = 2; const off = run ? (t * 260) % 22 : 0; for (let y = -24 - sh + off; y < -24; y += 22) { ctx.beginPath(); ctx.moveTo(-9, y); ctx.lineTo(9, y + 8); ctx.stroke(); } ctx.restore();
    // khối tì tay
    ctx.beginPath(); ctx.ellipse(0, -24 - sh - 8, 30, 13, 0, 0, 7); fillStroke(ctx, '#8b8d91', 2.5, 'rgba(30,30,30,.7)'); ctx.beginPath(); ctx.ellipse(-8, -24 - sh - 12, 10, 4, 0, 0, 7); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
    // cung + dây
    const yB = -24 - sh * .48, L = 150, x0 = bx - L, x1 = bx + L;
    ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x0, yB); ctx.lineTo(-9, yB - 6); ctx.lineTo(9, yB + 6); ctx.lineTo(-9, yB + 12); ctx.moveTo(9, yB - 2); ctx.lineTo(x1, yB); ctx.stroke();
    ctx.lineCap = 'round'; ctx.strokeStyle = '#4a2c15'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(x0, yB); ctx.quadraticCurveTo(bx, yB - 70, x1, yB); ctx.stroke(); ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x0 + 4, yB - 3); ctx.quadraticCurveTo(bx, yB - 72, x1 - 4, yB - 3); ctx.stroke();
    if (run) { const r = rng(5); ctx.fillStyle = '#3a2414'; for (let i = 0; i < 10; i++) { const ph = (t * 1.6 + r()) % 1; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc((r() - .5) * 30 + (r() - .5) * 20 * ph, -18 + ph * 14, 2.4, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  };
  D.magnifier = (ctx, o, t) => { const r = o.r || 50, a = o.angle != null ? o.angle : .75; ctx.save(); ctx.translate(0, -r);
    if (!o.noHandle) { ctx.save(); ctx.rotate(a); rr(ctx, r - 2, -9, r * 1.7, 18, 8); const hg = ctx.createLinearGradient(0, -9, 0, 9); hg.addColorStop(0, '#5a3a22'); hg.addColorStop(1, '#2e1c10'); fillStroke(ctx, hg, 2.5, 'rgba(20,10,5,.8)'); rr(ctx, r - 6, -7, 16, 14, 3); fillStroke(ctx, '#b9bcc2', 1.5); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); const gg = ctx.createRadialGradient(-r * .3, -r * .3, r * .1, 0, 0, r); gg.addColorStop(0, 'rgba(255,255,255,.75)'); gg.addColorStop(.35, 'rgba(200,235,255,.45)'); gg.addColorStop(1, 'rgba(120,190,230,.5)'); ctx.fillStyle = gg; ctx.fill();
    ctx.lineWidth = r * .16; ctx.strokeStyle = '#3b3f46'; ctx.stroke(); ctx.lineWidth = r * .05; ctx.strokeStyle = '#a9b0b8'; ctx.beginPath(); ctx.arc(0, 0, r * .95, -2.6, -1.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * .68, 3.6, 4.3); ctx.stroke(); ctx.restore(); };
  D.teepee = (ctx, o) => { // củi dựng chóp nón; part back|front để kẹp ngọn lửa ở giữa
    const h = o.h || 200, w = o.w || 150, part = o.part || 'all', r = rng(o.seed || 41);
    const sticks = [[-.5, 'back'], [-.18, 'back'], [.2, 'back'], [.5, 'back'], [-.38, 'front'], [.08, 'front'], [.42, 'front']];
    sticks.forEach(([u, p], i) => { const xb = u * w, xt = (r() - .5) * 18 + (u < 0 ? 6 : -6), yt = -h - r() * 14; if (part !== 'all' && p !== part) return;
      const dx = xt - xb, dy = yt, len = Math.hypot(dx, dy) + 10, th = p === 'back' ? 14 : 17;
      ctx.save(); ctx.translate((xb + xt) / 2, yt / 2); ctx.rotate(Math.atan2(dy, dx)); ctx.translate(0, th / 2); if (p === 'back') ctx.filter = 'brightness(0.7)'; woodLog(ctx, len, th, 50 + i, false); ctx.restore(); });
  };
  D.smoke = (ctx, o, t) => { const n = 9, h = o.h || 300, base = ctx.globalAlpha, col = o.color || '#dddddd';
    for (let k = 0; k < n; k++) { const ph = (t * .35 + k / n) % 1, x = Math.sin(ph * 6 + k) * 22 * (.4 + ph), y = -ph * h, r = 16 + ph * 46;
      const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.addColorStop(0, shade(col, .25)); g.addColorStop(.6, col); g.addColorStop(1, 'rgba(160,160,160,0)');
      ctx.globalAlpha = base * .55 * Math.sin(Math.PI * Math.min(1, ph * 1.4 + .05)) * (1 - ph * .5); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = base; };
  D.pot = (ctx, o, t) => { // nồi cắt đôi: nước + sôi
    const w = o.w || 220, h = o.h || 160;
    ctx.fillStyle = '#5a5f66'; ctx.fillRect(-w / 2 + 10, -h, w - 20, h - 10);
    D.water(ctx, { w: w - 24, h: h - 30, level: o.level != null ? o.level : .8, color: o.waterColor || C.water, wave: 3 + (o.boil || 0) * 8, opacity: .9 }, t);
    if (o.boil) { ctx.save(); ctx.globalAlpha *= o.boil; D.bubbles(ctx, { w: w - 40, h: (h - 30) * .8, count: 18 }, t); ctx.restore(); ctx.save(); ctx.translate(0, -h - 10); ctx.globalAlpha *= o.boil; D.smoke(ctx, { h: 220, color: '#f4f4f4' }, t); ctx.restore(); }
    const mg = (x0, x1) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#5d646c'); g.addColorStop(.35, '#c9d0d7'); g.addColorStop(.6, '#8d959e'); g.addColorStop(1, '#4e555c'); return g; };
    [[-w / 2, -h, 12, h], [w / 2 - 12, -h, 12, h]].forEach(([x, y, ww, hh]) => { ctx.beginPath(); ctx.rect(x, y, ww, hh); fillStroke(ctx, mg(x, x + ww), 2.5); });
    rr(ctx, -w / 2, -14, w, 14, 5); fillStroke(ctx, mg(-w / 2, w / 2), 2.5);
    rr(ctx, -w / 2 - 6, -h - 6, w + 12, 12, 6); fillStroke(ctx, mg(-w / 2, w / 2), 2.5); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-w / 2 + 10, -h - 3, w * .35, 2.5);
    [[-w / 2 - 36, -h + 18, -1], [w / 2 + 2, -h + 18, 1]].forEach(([x, y]) => { rr(ctx, x, y, 34, 15, 7); const hg = ctx.createLinearGradient(0, y, 0, y + 15); hg.addColorStop(0, '#4a4e54'); hg.addColorStop(1, '#22252a'); fillStroke(ctx, hg, 2); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x + 5, y + 3, 24, 2); });
  };
  D.bucket = (ctx, o, t) => { const w = o.w || 130, h = o.h || 140;
    ctx.save(); ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2 - 15, 0); ctx.lineTo(-w / 2 + 15, 0); ctx.closePath(); fillStroke(ctx, shade(o.color || '#3b82c4', .5), 3); ctx.clip();
    if (o.level) D.water(ctx, { w, h, level: o.level, color: o.waterColor || '#8a6a3c', murk: o.murk, seed: 5, wave: 2 }, t); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2 - 15, 0); ctx.lineTo(-w / 2 + 15, 0); ctx.closePath(); ctx.lineWidth = 9; { const bg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); const bc = o.color || '#3b82c4'; bg.addColorStop(0, shade(bc, -.35)); bg.addColorStop(.3, shade(bc, .35)); bg.addColorStop(.65, bc); bg.addColorStop(1, shade(bc, -.3)); ctx.strokeStyle = bg; } ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.18)'; [.3, .62].forEach(f => { const y = -h * (1 - f), hw = w / 2 - 15 * f; ctx.beginPath(); ctx.moveTo(-hw, y); ctx.lineTo(hw, y); ctx.stroke(); }); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; [.3, .62].forEach(f => { const y = -h * (1 - f) - 3, hw = w / 2 - 15 * f; ctx.beginPath(); ctx.moveTo(-hw + 4, y); ctx.lineTo(hw - 4, y); ctx.stroke(); });
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(25,30,40,.75)'; ctx.beginPath(); ctx.moveTo(-w / 2 - 4, -h); ctx.lineTo(-w / 2 + 11, 4); ctx.lineTo(w / 2 - 11, 4); ctx.lineTo(w / 2 + 4, -h); ctx.stroke();
    if (o.handle !== false) { ctx.beginPath(); ctx.arc(0, -h, w * .5, Math.PI, 0); ctx.strokeStyle = '#555'; ctx.lineWidth = 4; ctx.stroke(); }
  };
  D.bottle = (ctx, o, t) => { const w = o.w || 60, h = o.h || 170;
    ctx.save(); if (o.lying) { ctx.rotate(-Math.PI / 2); ctx.translate(w / 2 - 0, w / 2 - w / 2); }
    const shape = () => { ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h * .7); ctx.quadraticCurveTo(-w / 2, -h * .82, -w * .2, -h * .88); ctx.lineTo(-w * .2, -h); ctx.lineTo(w * .2, -h); ctx.lineTo(w * .2, -h * .88); ctx.quadraticCurveTo(w / 2, -h * .82, w / 2, -h * .7); ctx.lineTo(w / 2, 0); ctx.closePath(); };
    shape(); ctx.save(); ctx.clip(); D.water(ctx, { w, h, level: o.level != null ? o.level : .85, color: o.waterColor || '#8fd0f5', wave: 1, opacity: .75 }, t); ctx.restore();
    shape(); ctx.fillStyle = 'rgba(220,240,255,.25)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(60,110,150,.8)'; ctx.stroke();
    rr(ctx, -w * .24, -h - 14, w * .48, 18, 4); fillStroke(ctx, o.cap || '#2d6cdf', 2);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-w / 2 + 7, -h * .65, 6, h * .5);
    ctx.restore();
  };
  D.jar = (ctx, o, t) => { // chum sành có nắp, cắt nửa trước để thấy nước
    const w = o.w || 240, h = o.h || 300; const col = o.color || '#9a5a34';
    const shape = () => { ctx.beginPath(); ctx.moveTo(-w * .28, -h); ctx.bezierCurveTo(-w * .62, -h * .8, -w * .62, -h * .1, -w * .3, 0); ctx.lineTo(w * .3, 0); ctx.bezierCurveTo(w * .62, -h * .1, w * .62, -h * .8, w * .28, -h); ctx.closePath(); };
    shape(); { const g = ctx.createLinearGradient(-w * .6, 0, w * .6, 0); g.addColorStop(0, shade(col, -.35)); g.addColorStop(.3, shade(col, .25)); g.addColorStop(.6, col); g.addColorStop(1, shade(col, -.4)); fillStroke(ctx, g, 3); }
    ctx.save(); shape(); ctx.clip(); ctx.fillStyle = shade(col, .35); ctx.fillRect(-w, -h + 16, w * 2, h); D.water(ctx, { w: w * 1.2, h: h - 30, level: o.level != null ? o.level : .75, color: o.waterColor || C.water, wave: 2 }, t); ctx.restore();
    ctx.lineWidth = 16; { const g = ctx.createLinearGradient(-w * .6, 0, w * .6, 0); g.addColorStop(0, shade(col, -.3)); g.addColorStop(.3, shade(col, .3)); g.addColorStop(1, shade(col, -.35)); ctx.strokeStyle = g; } shape(); ctx.stroke();
    ctx.strokeStyle = shade(col, -.35); ctx.lineWidth = 3; [.25, .3].forEach(f => { ctx.beginPath(); ctx.moveTo(-w * .5, -h * f); ctx.quadraticCurveTo(0, -h * f + 8, w * .5, -h * f); ctx.stroke(); });
    ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-w * .4, -h * .7); ctx.quadraticCurveTo(-w * .5, -h * .45, -w * .38, -h * .2); ctx.stroke();
    if (o.lid !== false) { ctx.save(); ctx.translate(0, -(o.lidLift || 0)); rr(ctx, -w * .36, -h - 22, w * .72, 26, 10); fillStroke(ctx, '#7a5233', 3); rr(ctx, -16, -h - 42, 32, 22, 6); fillStroke(ctx, '#5c3c22', 3); ctx.restore(); }
  };
  D.cup = (ctx, o, t) => { const w = o.w || 70, h = o.h || 90; ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w * .38, 0); ctx.lineTo(-w * .38, 0); ctx.closePath(); ctx.save(); ctx.clip(); D.water(ctx, { w, h, level: o.level != null ? o.level : .7, color: o.waterColor || '#9fdcff', wave: 1 }, t); ctx.restore(); ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w * .38, 0); ctx.lineTo(-w * .38, 0); ctx.closePath(); ctx.fillStyle = 'rgba(230,245,255,.25)'; ctx.fill(); ctx.strokeStyle = 'rgba(60,110,150,.8)'; ctx.lineWidth = 3; ctx.stroke(); if (o.lemon) { ctx.save(); ctx.translate(w * .32, -h + 4); ctx.beginPath(); ctx.arc(0, 0, 24, Math.PI * .1, Math.PI * 1.1); ctx.closePath(); fillStroke(ctx, '#f7e04a', 3, '#9a8a12'); ctx.restore(); } };
  D.mosquito = (ctx, o, t) => { const fx = Math.sin(t * 2.3) * (o.range || 60), fy = Math.cos(t * 3.1) * (o.range || 60) * .5; ctx.save(); ctx.translate(fx, fy - 40); const s = o.size || 1; ctx.scale(s, s); ctx.fillStyle = 'rgba(220,230,255,.7)'; const fl = Math.sin(t * 60) * .5; ctx.beginPath(); ctx.ellipse(-6, -10, 14, 6, -.6 + fl, 0, 7); ctx.ellipse(6, -10, 14, 6, .6 - fl, 0, 7); ctx.fill(); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 6, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(-18, -2, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-23, 0); ctx.lineTo(-38, 6); for (let k = 0; k < 3; k++) { ctx.moveTo(-6 + k * 7, 4); ctx.lineTo(-10 + k * 9, 18); } ctx.stroke(); ctx.restore(); };
  D.roof = (ctx, o) => { // mái tôn nghiêng của chái nhỏ
    const w = o.w || 360, h = o.h || 240; ctx.beginPath(); ctx.rect(-w / 2 + 20, -h, 24, h); ctx.rect(w / 2 - 44, -h + 50, 24, h - 50); fillStroke(ctx, C.wood, 2.5);
    ctx.save(); ctx.translate(0, -h + 25); ctx.rotate(.14); rr(ctx, -w / 2 - 20, -18, w + 40, 26, 3); fillStroke(ctx, '#aab4bd', 3); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 2; for (let x = -w / 2; x < w / 2 + 20; x += 22) { ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x, 8); ctx.stroke(); } ctx.restore();
  };
  D.rays = (ctx, o, t) => { // tia nắng/tia UV chéo xuống
    const n = o.count || 5, len = o.len || 420; ctx.strokeStyle = o.color || 'rgba(190,120,255,.85)'; ctx.lineWidth = o.width || 8; ctx.lineCap = 'round'; ctx.setLineDash([26, 18]); ctx.lineDashOffset = -t * 120;
    for (let k = 0; k < n; k++) { const ox = (k - (n - 1) / 2) * (o.spacing || 60); ctx.beginPath(); ctx.moveTo(ox, -len); ctx.lineTo(ox + (o.slant || 0.5) * len * -1 * -1, 0); ctx.stroke(); }
    ctx.setLineDash([]);
  };
  D.lens = (ctx, o, t) => { // kính lúp: phóng to kẽ cát với vi khuẩn
    const r = o.r || 200; ctx.save(); ctx.translate(0, -r); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.save(); ctx.clip();
    ctx.fillStyle = '#bfe3ff'; ctx.fillRect(-r, -r, 2 * r, 2 * r);
    const rnd = rng(81); for (let i = 0; i < 22; i++) { const x = -r + rnd() * 2 * r, y = -r + rnd() * 2 * r, s = 38 + rnd() * 30; ctx.beginPath(); ctx.ellipse(x, y, s, s * .8, rnd() * 3, 0, 7); fillStroke(ctx, ['#e3c58a', '#d4b273', '#f0d9a2'][i % 3], 3, '#9c7a3e'); }
    D.bacteria(ctx, { w: r * 1.4, h: r * 2, count: o.count || 5, size: 12, drift: 0.9, seed: 7 }, t);
    ctx.restore(); ctx.lineWidth = 16; ctx.strokeStyle = '#2b2f36'; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = '#8a929c'; ctx.stroke();
    ctx.rotate(.8); rr(ctx, r + 4, -18, 150, 36, 12); fillStroke(ctx, '#2b2f36', 3); ctx.restore();
  };
  D.table = (ctx, o) => { const w = o.w || 200, h = o.h || 100; ctx.beginPath(); ctx.rect(-w / 2, -h, w, 16); fillStroke(ctx, C.wood, 2.5); ctx.beginPath(); ctx.rect(-w / 2 + 12, -h + 16, 14, h - 16); ctx.rect(w / 2 - 26, -h + 16, 14, h - 16); fillStroke(ctx, C.woodDark, 2.5); };
  D.lemon = (ctx, o) => { const r = o.r || 30; ctx.beginPath(); ctx.arc(0, -r, r, 0, 7); fillStroke(ctx, '#f7e04a', 3, '#9a8a12'); ctx.strokeStyle = '#d6c030'; ctx.lineWidth = 2; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(Math.cos(a) * r * .85, -r + Math.sin(a) * r * .85); ctx.stroke(); } };
  D.alum = (ctx, o) => { const w = o.w || 70; rr(ctx, -w / 2, -w * .7, w, w * .7, 10); fillStroke(ctx, '#f4f1ea', 3, '#9a9488'); ctx.fillStyle = 'rgba(160,200,230,.6)'; ctx.beginPath(); ctx.moveTo(-w * .3, -w * .2); ctx.lineTo(-w * .1, -w * .55); ctx.lineTo(w * .15, -w * .3); ctx.closePath(); ctx.fill(); };

  // ---------- bộ hình cho bếp đào dưới đất ----------
  D.pit = (ctx, o) => { // hố đào cắt ngang: từ mặt đất (y=0) xuống depth
    const w = o.w || 300, d = o.depth || 220;
    // xén dải cỏ phía trên miệng hố: lộ vách đất phía sau
    ctx.fillStyle = '#4a2f1b'; ctx.fillRect(-w / 2, -40, w, 42); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-w / 2, -40, w, 8);
    ctx.beginPath(); ctx.moveTo(-w / 2, -2); ctx.lineTo(-w / 2 + 6, d); ctx.lineTo(w / 2 - 6, d); ctx.lineTo(w / 2, -2); ctx.closePath();
    let g = ctx.createLinearGradient(0, 0, 0, d); g.addColorStop(0, '#5a3a22'); g.addColorStop(1, '#3a2414'); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip(); ctx.globalAlpha *= .35; ctx.fillStyle = pat(ctx, 'soil', 1.1); ctx.fillRect(-w / 2, 0, w, d); ctx.restore();
    g = ctx.createLinearGradient(-w / 2, 0, -w / 2 + 50, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(-w / 2, 0, 50, d);
    ctx.fillStyle = '#2c1b0f'; ctx.fillRect(-w / 2 + 6, d - 10, w - 12, 10);
    ctx.strokeStyle = 'rgba(20,10,5,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-w / 2, -2); ctx.lineTo(-w / 2 + 6, d); ctx.lineTo(w / 2 - 6, d); ctx.lineTo(w / 2, -2); ctx.stroke();
    if (o.steps) { ctx.fillStyle = '#4a2f1b'; for (let k = 0; k < 3; k++) { ctx.fillRect(-w / 2 + 6, d * (.35 + k * .22), 40 - k * 8, d * .22 + 2); } }
  };
  D.chamber = (ctx, o, t) => { // khoang ngầm (lò bếp, hầm khói): neo giữa-đáy
    const w = o.w || 160, h = o.h || 120;
    rr(ctx, -w / 2, -h, w, h, o.radius != null ? o.radius : 18); ctx.fillStyle = o.fill || '#24170f'; ctx.fill();
    ctx.save(); ctx.clip();
    if (o.glow) { const g = ctx.createRadialGradient(0, -h * .25, 4, 0, -h * .3, w * .8); g.addColorStop(0, `rgba(255,150,40,${.85 * o.glow})`); g.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = g; ctx.fillRect(-w, -h * 2, w * 2, h * 3); }
    if (o.smoke) { const r = rng(o.seed || 5); for (let i = 0; i < 18; i++) { const x = -w / 2 + r() * w, y = -r() * h; ctx.fillStyle = `rgba(190,190,195,${.25 * o.smoke})`; ctx.beginPath(); ctx.arc(x + Math.sin(t * 1.2 + i) * 10, y + Math.cos(t + i) * 6, 14 + r() * 22, 0, 7); ctx.fill(); } }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-w / 2, -h, w, 10);
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,8,3,.8)'; rr(ctx, -w / 2, -h, w, h, o.radius != null ? o.radius : 18); ctx.stroke();
    if (o.label) labelTag(ctx, o.label, w / 2 + 10, -h / 2, o.labelColor);
  };
  D.tunnel = (ctx, o, t, p) => { // đường dẫn khói ngầm: points tương đối; vẽ dần khi anim draw
    D.pipe(ctx, Object.assign({}, o, { color: o.color || '#24170f', flow: o.flow, flowColor: o.flowColor || 'rgba(205,205,210,.85)', thick: o.thick || 34, _tunnel: 1 }), t, p);
  };
  D.sticks = (ctx, o, t, p) => { // cành lá phủ trên đường khói
    const pts = o.points || [[0, 0], [200, 0]]; const r = rng(o.seed || 77); const off = o.offset || -26;
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; const L = Math.hypot(x1 - x0, y1 - y0); const n = Math.floor(L / 16);
      for (let i = 0; i < n; i++) { if ((k - 1 + i / n) / (pts.length - 1) > (o.anim === 'draw' ? p : 1)) break; const u = i / n; const x = lerp(x0, x1, u), y = lerp(y0, y1, u) + off;
        ctx.save(); ctx.translate(x, y); ctx.rotate((r() - .5) * .9); ctx.strokeStyle = ['#6b4a2b', '#7d5a36', '#4f3620'][i % 3]; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.stroke();
        if (r() < .45) { ctx.fillStyle = ['#4f8a34', '#6aa043', '#3c6f28'][i % 3]; ctx.beginPath(); ctx.ellipse(r() * 16 - 8, -4, 9, 4.5, r() * 3, 0, 7); ctx.fill(); } ctx.restore(); }
    }
  };
  D.column = (ctx, o, t) => { // cột khói bốc thẳng lên
    const h = o.h || 900, n = 14; for (let k = 0; k < n; k++) { const ph = (t * (o.speed || .22) + k / n) % 1; const y = -ph * h, rad = (o.r || 26) * (1 + ph * 3.2);
      ctx.globalAlpha = (o.alpha != null ? o.alpha : 1) * .55 * (1 - ph * .85); ctx.fillStyle = o.color || '#8d8d92'; ctx.beginPath(); ctx.arc(Math.sin(ph * 5 + k) * 18 * ph, y, rad, 0, 7); ctx.fill(); }
  };
  D.haze = (ctx, o, t) => { // làn khói mỏng là là mặt đất, trôi theo gió
    const w = o.w || 500, n = o.count || 10; const r = rng(o.seed || 9);
    for (let k = 0; k < n; k++) { const ph = (t * (o.speed || .06) + k / n) % 1; const x = ph * w, sz = 40 + r() * 50;
      ctx.globalAlpha = (o.alpha != null ? o.alpha : 1) * .32 * Math.sin(Math.PI * ph); ctx.fillStyle = o.color || '#e8ecef'; ctx.beginPath(); ctx.ellipse(x, -18 - r() * 26 - ph * 20, sz * (1 + ph * 1.5), sz * .32, 0, 0, 7); ctx.fill(); }
  };
  D.glow = (ctx, o) => { const r = o.r || 200; const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, o.color || 'rgba(255,170,60,.75)'); g.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); };
  D.beam = (ctx, o) => { // vệt sáng hắt lên trời
    const h = o.h || 700, w0 = o.w0 || 120, w1 = o.w1 || 420; const g = ctx.createLinearGradient(0, 0, 0, -h); g.addColorStop(0, 'rgba(255,190,90,.55)'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w0 / 2, 0); ctx.lineTo(-w1 / 2, -h); ctx.lineTo(w1 / 2, -h); ctx.lineTo(w0 / 2, 0); ctx.closePath(); ctx.fill(); };
  D.campfire = (ctx, o, t) => { const r = rng(17);
    const rock = (x, y, rw, rh, dark) => { ctx.beginPath(); const n = 9; for (let k = 0; k <= n; k++) { const a = Math.PI + k / n * Math.PI, rr2 = .85 + r() * .25; ctx.lineTo(x + Math.cos(a) * rw * rr2, y + Math.sin(a) * rh * rr2); } ctx.closePath();
      const g = ctx.createLinearGradient(x - rw, y - rh, x + rw * .6, y); g.addColorStop(0, dark ? '#9a9aa0' : '#b4b4ba'); g.addColorStop(.6, dark ? '#6c6c72' : '#85858b'); g.addColorStop(1, '#4b4b50'); fillStroke(ctx, g, 2, 'rgba(25,25,28,.7)');
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(x - rw * .3, y - rh * .6, rw * .3, rh * .15, -.3, 0, 7); ctx.fill(); };
    [[-70, 2, 26, 22, 1], [70, 2, 26, 22, 1]].forEach(a => rock(...a));
    ctx.save(); ctx.translate(0, -6); D.fire(ctx, { w: 110, h: 130, seed: 3 }, t); ctx.restore();
    [[-50, 4, 24, 18], [-18, 6, 22, 15], [18, 6, 22, 16], [50, 4, 24, 18]].forEach(a => rock(...a)); };
  // ---------- bộ hình vườn – ao – chuồng ----------
  D.veg = (ctx, o, t) => { // luống rau: count cây, grow 0..1
    const n = o.count || 6, w = o.w || 400, g = o.grow != null ? o.grow : 1; const col = o.color || '#4caf3c';
    ctx.fillStyle = '#5a3a20'; rr(ctx, -w / 2, -14, w, 18, 8); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(-w / 2 + 6, -14, w - 12, 4);
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n, s = g * (o.size || 1) * (.85 + (i % 3) * .1); if (s <= .02) continue; ctx.save(); ctx.translate(x, -12); ctx.scale(s, s); ctx.rotate(Math.sin(t * 1.6 + i) * .04);
      for (let k = -2; k <= 2; k++) { ctx.save(); ctx.rotate(k * .38); ctx.beginPath(); ctx.ellipse(0, -34, 13, 34, 0, 0, 7); const gr = ctx.createLinearGradient(-12, 0, 12, 0); gr.addColorStop(0, shade(col, -.25)); gr.addColorStop(1, shade(col, .2)); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(20,60,20,.5)'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = 'rgba(230,255,200,.5)'; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -60); ctx.stroke(); ctx.restore(); }
      if (o.wilt) { ctx.fillStyle = `rgba(170,140,60,${o.wilt * .6})`; ctx.beginPath(); ctx.arc(0, -30, 30, 0, 7); ctx.fill(); }
      ctx.restore(); }
  };
  D.pond = (ctx, o, t) => { // ao cắt ngang: lòng chảo dốc, nước, bùn đáy, tảo
    const w = o.w || 600, d = o.depth || 220, lv = o.level != null ? o.level : .85;
    const basin = () => { ctx.beginPath(); ctx.moveTo(-w / 2 - 40, -2); ctx.bezierCurveTo(-w / 2 + 40, d * .9, -w / 4, d, 0, d); ctx.bezierCurveTo(w / 4, d, w / 2 - 40, d * .9, w / 2 + 40, -2); ctx.closePath(); };
    ctx.fillStyle = '#4a2f1b'; ctx.fillRect(-w / 2 - 40, -40, w + 80, 42);
    basin(); ctx.fillStyle = '#3e2716'; ctx.fill(); ctx.save(); basin(); ctx.clip();
    if (o.mud) { ctx.fillStyle = pat(ctx, 'mud', 1); ctx.fillRect(-w, d - 46 * o.mud, w * 2, 60); }
    const top = -2 + (d) * (1 - lv);
    if (lv > .01) { const col = o.color || '#4f9fc4'; ctx.beginPath(); ctx.moveTo(-w, d + 20); ctx.lineTo(-w, top); for (let x = -w; x <= w; x += 14) ctx.lineTo(x, top + Math.sin(x * .03 + t * 2) * 3); ctx.lineTo(w, d + 20); ctx.closePath(); const g = ctx.createLinearGradient(0, top, 0, d); g.addColorStop(0, shade(col, .12)); g.addColorStop(1, shade(col, -.3)); ctx.fillStyle = g; ctx.globalAlpha *= .92; ctx.fill(); ctx.globalAlpha /= .92;
      if (o.algae) { const r = rng(12); ctx.fillStyle = `rgba(110,200,70,${.55 * o.algae})`; for (let i = 0; i < 120; i++) { ctx.beginPath(); ctx.arc(-w / 2 + r() * w + Math.sin(t + i) * 4, top + 10 + r() * (d - top - 20), 2 + r() * 2.5, 0, 7); ctx.fill(); } }
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-w * .3, top + 6, w * .25, 4); }
    ctx.restore(); basin(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,10,5,.55)'; ctx.stroke();
  };
  D.fish = (ctx, o, t) => { // đàn cá bơi trong vùng w x h; float 0..1 = nổi đầu
    const n = o.count || 6, w = o.w || 400, h = o.h || 140, r = rng(o.seed || 3), fl = o.float || 0;
    for (let i = 0; i < n; i++) { const sp = .25 + r() * .3, ph = r() * 6, dir = i % 2 ? 1 : -1; const u = (Math.sin(t * sp + ph) + 1) / 2; const x = -w / 2 + u * w, y0 = -r() * h; const y = lerp(y0, -h - 6, fl); const face = Math.cos(t * sp + ph) >= 0 ? 1 : -1; const s = (o.size || 1) * (.8 + r() * .5);
      ctx.save(); ctx.translate(x, y); ctx.scale(face * s, s * (fl > .6 ? -1 : 1)); ctx.beginPath(); ctx.ellipse(0, 0, 24, 11, 0, 0, 7); const g = ctx.createLinearGradient(0, -11, 0, 11); g.addColorStop(0, shade(o.color || '#c98a3a', -.2)); g.addColorStop(1, shade(o.color || '#c98a3a', .35)); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(40,20,5,.6)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-36, -10 + Math.sin(t * 8 + i) * 3); ctx.lineTo(-36, 10 + Math.sin(t * 8 + i) * 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(13, -3, 2.4, 0, 7); ctx.fill(); ctx.restore(); }
  };
  D.pen = (ctx, o) => { // chuồng gỗ mái lá, cắt mặt trước
    const w = o.w || 380, h = o.h || 230; ctx.fillStyle = '#c9a777'; ctx.fillRect(-w / 2, -h, w, h); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = pat(ctx, 'wood'); ctx.fillRect(-w / 2, -h, w, h); ctx.fillStyle = 'rgba(30,15,5,.35)'; ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = '#9c7a48'; ctx.fillRect(-w / 2, -8, w, 8);
    [[-w / 2], [w / 2 - 18], [-9]].forEach(([x]) => { ctx.beginPath(); ctx.rect(x, -h, 18, h); fillStroke(ctx, C.woodDark, 2); });
    ctx.strokeStyle = C.wood; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-w / 2, -h * .42); ctx.lineTo(w / 2, -h * .42); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,20,5,.6)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w / 2 - 40, -h + 6); ctx.lineTo(0, -h - 110); ctx.lineTo(w / 2 + 40, -h + 6); ctx.closePath(); const g = ctx.createLinearGradient(0, -h - 110, 0, -h); g.addColorStop(0, '#d8b45a'); g.addColorStop(1, '#a5822f'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(70,45,10,.8)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(90,60,15,.45)'; ctx.lineWidth = 2; for (let k = 0; k < 26; k++) { const x = -w / 2 - 30 + k * (w + 60) / 26; ctx.beginPath(); ctx.moveTo(x, -h + 4); ctx.lineTo(lerp(x, 0, .35), -h - 50); ctx.stroke(); }
    if (o.label) { ctx.font = '800 34px Montserrat'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(o.label, 0, -h - 130); ctx.fillStyle = '#fff'; ctx.fillText(o.label, 0, -h - 130); }
  };
  D.pig = (ctx, o, t) => { const s = o.size || 1, f = o.face || 1; ctx.save(); ctx.scale(s * f, s); const b = Math.sin(t * 3 + (o.seed || 0)) * 2;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 2, 50, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d98a8f'; [-30, -12, 14, 30].forEach(x => { rr(ctx, x - 6, -24, 12, 24, 4); ctx.fill(); });
    ctx.beginPath(); ctx.ellipse(0, -46 + b * .3, 52, 30, 0, 0, 7); const g = ctx.createLinearGradient(0, -76, 0, -16); g.addColorStop(0, '#f6c2c4'); g.addColorStop(1, '#d98a8f'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(120,50,55,.7)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(52, -50 + b * .3, 24, 21, 0, 0, 7); ctx.fill(); ctx.stroke(); rr(ctx, 66, -58 + b * .3, 16, 16, 6); fillStroke(ctx, '#e8a2a6', 2, 'rgba(120,50,55,.7)'); ctx.fillStyle = '#8a3b40'; ctx.fillRect(71, -53 + b * .3, 2.5, 5); ctx.fillRect(76, -53 + b * .3, 2.5, 5);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(58, -58 + b * .3, 2.8, 0, 7); ctx.fill(); ctx.fillStyle = '#e8a2a6'; ctx.beginPath(); ctx.moveTo(40, -66); ctx.lineTo(46, -82); ctx.lineTo(54, -68); ctx.fill();
    ctx.strokeStyle = '#c97a80'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-52, -50); ctx.bezierCurveTo(-64, -56, -58, -66, -66, -62); ctx.stroke(); ctx.restore(); };
  D.chicken = (ctx, o, t) => { const s = o.size || 1, f = o.face || 1; const peck = Math.max(0, Math.sin(t * 4 + (o.seed || 0) * 2)) ** 6; ctx.save(); ctx.scale(s * f, s);
    ctx.strokeStyle = '#d99a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, -20); ctx.lineTo(-6, 0); ctx.moveTo(6, -20); ctx.lineTo(8, 0); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -34, 22, 17, 0, 0, 7); fillStroke(ctx, o.color || '#b5652d', 2.5, 'rgba(60,25,5,.7)'); ctx.beginPath(); ctx.moveTo(-18, -38); ctx.lineTo(-34, -56); ctx.lineTo(-26, -34); ctx.closePath(); fillStroke(ctx, '#2f4d2a', 2, 'rgba(0,0,0,.5)');
    ctx.save(); ctx.translate(16, -46); ctx.rotate(peck * 1.1); ctx.beginPath(); ctx.arc(0, -6, 10, 0, 7); fillStroke(ctx, o.color || '#b5652d', 2.5, 'rgba(60,25,5,.7)'); ctx.fillStyle = '#e0352b'; ctx.beginPath(); ctx.arc(-2, -17, 5, 0, 7); ctx.arc(4, -16, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#f2b22a'; ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(17, -5); ctx.lineTo(8, -2); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(3, -8, 1.8, 0, 7); ctx.fill(); ctx.restore(); ctx.restore(); };
  D.dog = (ctx, o, t) => { const s = o.size || 1, f = o.face || 1, run = o._moving; const ph = t * 12; ctx.save(); ctx.scale(s * f, s);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 2, 40, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9a6a3a'; ctx.lineWidth = 8; ctx.lineCap = 'round'; [[-22, 1], [-12, -1], [16, 1], [26, -1]].forEach(([x, sg]) => { const a = run ? Math.sin(ph) * .5 * sg : 0; ctx.beginPath(); ctx.moveTo(x, -26); ctx.lineTo(x + Math.sin(a) * 22, -2); ctx.stroke(); });
    ctx.beginPath(); ctx.ellipse(0, -36, 34, 15, 0, 0, 7); fillStroke(ctx, '#c8894a', 2.5, 'rgba(60,30,10,.7)');
    ctx.beginPath(); ctx.ellipse(36, -52, 15, 13, 0, 0, 7); fillStroke(ctx, '#c8894a', 2.5, 'rgba(60,30,10,.7)'); rr(ctx, 42, -54, 18, 11, 5); fillStroke(ctx, '#d9a066', 2, 'rgba(60,30,10,.7)'); ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(60, -50, 3.5, 0, 7); ctx.arc(38, -56, 2.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a2a'; ctx.beginPath(); ctx.ellipse(28, -60, 6, 12, .5, 0, 7); ctx.fill(); if (o.tongue !== false) { ctx.fillStyle = '#e06070'; ctx.beginPath(); ctx.ellipse(50, -40, 4, 7, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#c8894a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-32, -40); ctx.quadraticCurveTo(-46, -50 + Math.sin(t * 14) * 8, -44, -62 + Math.sin(t * 14) * 6); ctx.stroke(); ctx.restore(); };
  D.biogas = (ctx, o, t) => { // hầm biogas vòm dưới đất (neo ở đáy hầm)
    const w = o.w || 300, h = o.h || 220; ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2, -h * .45); ctx.quadraticCurveTo(-w / 2, -h, 0, -h); ctx.quadraticCurveTo(w / 2, -h, w / 2, -h * .45); ctx.lineTo(w / 2, 0); ctx.closePath();
    ctx.fillStyle = '#9b9a95'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#bdbbb4'; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,40,40,.6)'; ctx.stroke();
    ctx.save(); ctx.clip(); const lv = o.level != null ? o.level : .6; const top = -h * lv; ctx.fillStyle = pat(ctx, 'mud', .8); ctx.fillRect(-w, top, w * 2, h); ctx.fillStyle = 'rgba(90,70,20,.35)'; ctx.fillRect(-w, top, w * 2, h);
    ctx.fillStyle = 'rgba(255,230,120,.25)'; ctx.fillRect(-w, -h, w * 2, h + top); if (o.gas) { ctx.fillStyle = `rgba(255,220,90,${.8 * o.gas})`; const r = rng(4); for (let i = 0; i < 14; i++) { const ph = (t * .5 + r()) % 1; ctx.beginPath(); ctx.arc(-w / 2 + 20 + r() * (w - 40), top - ph * (h + top) * .9, 4 + r() * 4, 0, 7); ctx.fill(); } }
    ctx.restore(); if (o.label) labelTag(ctx, o.label, w / 2 + 6, -h * .6, o.labelColor || '#ffc21a');
  };
  D.stove = (ctx, o, t) => { const w = o.w || 120; rr(ctx, -w / 2, -60, w, 60, 8); fillStroke(ctx, '#6f6f74', 2.5); ctx.fillStyle = '#3a3a3e'; ctx.fillRect(-w / 2 + 14, -46, w - 28, 30); if (o.flame) { ctx.fillStyle = '#4fa3ff'; for (let k = 0; k < 5; k++) { const x = -30 + k * 15, fh = 14 + Math.sin(t * 15 + k) * 4; ctx.beginPath(); ctx.moveTo(x - 5, -60); ctx.quadraticCurveTo(x, -60 - fh * 1.4, x + 5, -60); ctx.fill(); } } };
  D.mound = (ctx, o) => { const w = o.w || 300, h = o.h || 80; ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.quadraticCurveTo(-w * .2, -h * 1.3, 0, -h); ctx.quadraticCurveTo(w * .25, -h * 1.2, w / 2, 0); ctx.closePath(); ctx.fillStyle = pat(ctx, 'soil', 1); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(30,15,5,.6)'; ctx.stroke(); };
  D.cycle = (ctx, o, t, p) => { // vòng mũi tên cong nối 3 điểm (pts tuyệt đối tương đối gốc)
    const pts = o.points || [[0, 0], [200, 0], [100, -150]]; const n = pts.length; const k = o.anim === 'draw' ? p : 1;
    for (let i = 0; i < n; i++) { if (i / n > k) break; const a = pts[i], b = pts[(i + 1) % n]; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - (o.bend || 160); const prog = clamp((k - i / n) * n);
      ctx.lineCap = 'round'; ctx.setLineDash([]); const N = 24; ctx.beginPath(); for (let j = 0; j <= N * prog; j++) { const u = j / N; const x = (1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * mx + u * u * b[0], y = (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * my + u * u * b[1]; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 22; ctx.stroke(); ctx.strokeStyle = (o.colors || ['#ffc21a', '#5be35b', '#5ab0ff'])[i % 3]; ctx.lineWidth = 13; ctx.stroke();
      if (prog >= 1) { const u = .98, x = (1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * mx + u * u * b[0], y = (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * my + u * u * b[1]; const ang = Math.atan2(b[1] - y, b[0] - x); ctx.beginPath(); ctx.moveTo(b[0] + Math.cos(ang) * 10, b[1] + Math.sin(ang) * 10); ctx.lineTo(b[0] + Math.cos(ang + 2.5) * 34, b[1] + Math.sin(ang + 2.5) * 34); ctx.lineTo(b[0] + Math.cos(ang - 2.5) * 34, b[1] + Math.sin(ang - 2.5) * 34); ctx.closePath(); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.stroke(); ctx.fillStyle = (o.colors || ['#ffc21a', '#5be35b', '#5ab0ff'])[i % 3]; ctx.fill(); }
      if (o.labels && prog >= 1) { ctx.font = '800 40px Montserrat'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(o.labels[i], mx, my + 40); ctx.fillStyle = '#fff'; ctx.fillText(o.labels[i], mx, my + 40); } }
  };
  // --- chú thích ---
  D.arrow = (ctx, o, t, p) => { // từ (0,0) tới (dx,dy)
    const dx = o.dx || 0, dy = o.dy != null ? o.dy : 150; const k = o.anim === 'draw' ? p : 1; const ex = dx * k, ey = dy * k;
    const ang = Math.atan2(ey, ex); const col = o.color || '#ffffff'; const wd = o.width || 12;
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = wd + 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ex, ey); ctx.stroke();
    const hs = wd * 2.6; ctx.beginPath(); ctx.moveTo(ex + Math.cos(ang) * hs * .4, ey + Math.sin(ang) * hs * .4); ctx.lineTo(ex + Math.cos(ang + 2.5) * hs, ey + Math.sin(ang + 2.5) * hs); ctx.lineTo(ex + Math.cos(ang - 2.5) * hs, ey + Math.sin(ang - 2.5) * hs); ctx.closePath(); ctx.fillStyle = col; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.stroke(); ctx.fill();
  };
  D.label = (ctx, o) => { const s = o.size || 44; ctx.font = `800 ${s}px Montserrat`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    if (o.box) { const m = ctx.measureText(o.text).width; rr(ctx, -m / 2 - 22, -s * 1.15, m + 44, s * 1.45, 16); fillStroke(ctx, o.box, 4, 'rgba(0,0,0,.6)'); ctx.fillStyle = o.color || '#111'; ctx.fillText(o.text, 0, -s * .22); return; }
    ctx.lineWidth = s * .22; ctx.strokeStyle = 'rgba(0,0,0,.88)'; ctx.strokeText(o.text, 0, 0); ctx.fillStyle = o.color || '#fff'; ctx.fillText(o.text, 0, 0); };
  D.check = (ctx, o) => { const r = o.r || 40; ctx.beginPath(); ctx.arc(0, -r, r, 0, 7); fillStroke(ctx, '#2fbf4a', 4, '#fff'); ctx.strokeStyle = '#fff'; ctx.lineWidth = r * .22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-r * .45, -r); ctx.lineTo(-r * .1, -r * .65); ctx.lineTo(r * .5, -r * 1.4); ctx.stroke(); };
  D.cross = (ctx, o) => { const r = o.r || 50; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = r * .42; ctx.beginPath(); ctx.moveTo(-r, -2 * r); ctx.lineTo(r, 0); ctx.moveTo(r, -2 * r); ctx.lineTo(-r, 0); ctx.stroke(); ctx.strokeStyle = '#e8352b'; ctx.lineWidth = r * .26; ctx.stroke(); };
  D.timer = (ctx, o, t) => { // đồng hồ đếm: text + thanh tiến độ (value 0..1)
    const s = o.size || 70; ctx.font = `900 ${s}px Montserrat`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = s * .2; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(o.text || '', 0, 0); ctx.fillStyle = '#fff'; ctx.fillText(o.text || '', 0, 0);
    if (o.value != null) { const w = o.barW || 360; rr(ctx, -w / 2, 20, w, 26, 13); fillStroke(ctx, 'rgba(0,0,0,.45)', 3, '#fff'); rr(ctx, -w / 2 + 4, 24, (w - 8) * clamp(o.value), 18, 9); ctx.fillStyle = o.barColor || C.green; ctx.fill(); if (o.sub) { ctx.font = `800 ${s * .38}px Montserrat`; ctx.lineWidth = 7; ctx.strokeText(o.sub, 0, 90); ctx.fillStyle = '#fff'; ctx.fillText(o.sub, 0, 90); } }
  };

  // dụng cụ cầm tay: vẽ từ lòng bàn tay (0,0), trục tay hướng xuống +y
  const TOOL = {
    shovel: (ctx) => { ctx.strokeStyle = '#7a5532'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 110); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-16, 108); ctx.lineTo(16, 108); ctx.lineTo(12, 150); ctx.quadraticCurveTo(0, 162, -12, 150); ctx.closePath(); fillStroke(ctx, '#9aa3ab', 2.5, '#4a5058'); ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.ellipse(0, 140, 10, 7, 0, 0, 7); ctx.fill(); },
    ladle: (ctx) => { ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 80); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 86, 13, 9, 0, 0, 7); fillStroke(ctx, '#a07a4c', 2, '#5a3a22'); },
    fan: (ctx) => { ctx.strokeStyle = '#7a5532'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(-34, 50, -22, 86); ctx.quadraticCurveTo(0, 96, 22, 86); ctx.quadraticCurveTo(34, 50, 0, 26); fillStroke(ctx, '#d9c27a', 2.5, '#8a7330'); ctx.strokeStyle = 'rgba(120,95,40,.6)'; ctx.lineWidth = 1.5; for (let a = -.5; a <= .5; a += .25) { ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(Math.sin(a) * 52, 30 + Math.cos(a) * 56); ctx.stroke(); } },
    chopsticks: (ctx) => { ctx.strokeStyle = '#c9a36a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3, -6); ctx.lineTo(-6, 62); ctx.moveTo(4, -6); ctx.lineTo(6, 62); ctx.stroke(); },
    bowl: (ctx) => { ctx.beginPath(); ctx.moveTo(-30, 0); ctx.quadraticCurveTo(-28, 30, 0, 32); ctx.quadraticCurveTo(28, 30, 30, 0); ctx.closePath(); fillStroke(ctx, '#f2f2ee', 2.5, '#6a7a8a'); ctx.fillStyle = '#3d6fb0'; ctx.fillRect(-26, 10, 52, 4); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.ellipse(0, 0, 28, 9, 0, Math.PI, 0); ctx.fill(); },
    firewood: (ctx) => { for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(0, 18 + k * 9); ctx.rotate(-.15 + k * .1); rr(ctx, -55, -6, 110, 13, 6); fillStroke(ctx, ['#7a5532', '#8d6238', '#6b4424', '#7f5a35'][k], 2, '#3e2a18'); ctx.restore(); } ctx.strokeStyle = '#c9b27a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-10, 10); ctx.lineTo(-14, 60); ctx.stroke(); },
    yoke: () => { },
    hammer: (ctx) => { ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 60); ctx.stroke(); rr(ctx, -16, 52, 32, 16, 3); fillStroke(ctx, '#7a8088', 2, '#3a3e44'); },
    knife: (ctx) => { rr(ctx, -4, -4, 8, 22, 3); fillStroke(ctx, '#4a3020', 1.5); ctx.beginPath(); ctx.moveTo(-6, 18); ctx.lineTo(6, 18); ctx.lineTo(4, 62); ctx.lineTo(-10, 56); ctx.closePath(); fillStroke(ctx, '#c9ced4', 2, '#5a6068'); },
    pail: (ctx) => { ctx.save(); ctx.translate(0, 8); D.bucket(ctx, { w: 60, h: 56, level: .6, waterColor: '#7fc4ea', handle: false, color: '#3b82c4' }, 0); ctx.restore(); },
    sack: (ctx) => { ctx.beginPath(); ctx.moveTo(-26, 6); ctx.quadraticCurveTo(-34, 70, 0, 76); ctx.quadraticCurveTo(34, 70, 26, 6); ctx.closePath(); fillStroke(ctx, '#f1efe6', 2.5, '#8a8678'); ctx.fillStyle = 'rgba(0,0,0,.1)'; ctx.fillRect(-20, 30, 40, 8); },
    magnifier: (ctx, t) => { ctx.save(); rr(ctx, -5, -8, 10, 50, 4); const hg = ctx.createLinearGradient(-5, 0, 5, 0); hg.addColorStop(0, '#2e1c10'); hg.addColorStop(.5, '#6a4628'); hg.addColorStop(1, '#2e1c10'); fillStroke(ctx, hg, 2, 'rgba(20,10,5,.8)'); ctx.translate(0, 42 + 68); D.magnifier(ctx, { r: 34, noHandle: true }, t); ctx.restore(); },
    lighter: (ctx, t) => { rr(ctx, -6, -4, 12, 20, 3); fillStroke(ctx, '#d43b2f', 2); ctx.save(); ctx.translate(0, -6); ctx.scale(.25, .25); D.fire(ctx, { w: 60, h: 80 }, t); ctx.restore(); }
  };
  // --- nhân vật riêng "Tèo" — tỉ lệ người thật, có đổ bóng ---
  function capsule(ctx, len, w0, w1, col, shadeSide = 1) {
    // khúc chi thuôn từ gốc (0,0) xuống (0,len); bóng tối ở mép sau
    ctx.beginPath(); ctx.moveTo(-w0 / 2, 0); ctx.lineTo(-w1 / 2, len); ctx.arc(0, len, w1 / 2, Math.PI, 0, true); ctx.lineTo(w0 / 2, 0); ctx.arc(0, 0, w0 / 2, 0, Math.PI, true); ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.save(); ctx.clip(); const g = ctx.createLinearGradient(-w0 / 2, 0, w0 / 2, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(.45, 'rgba(0,0,0,0)'); g.addColorStop(.75, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.08)'); ctx.fillStyle = g; ctx.fillRect(-w0, -w0, w0 * 2, len + w0 * 2); ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(75,42,24,.5)'; ctx.stroke();
  }
  D.character = (ctx, o, t) => {
    const s = (o.size || 1) * 0.9, face = Math.sign(o.face || 1) || 1, pose = o.pose || 'stand';
    const skin = o.skin || '#e8b48c', skinD = shade(skin, -.18), shirt = o.shirt || '#d9682f', outfit = o.outfit || 'overalls', over = o.overalls || (outfit === 'tee' ? (o.pants || '#3f6496') : '#2e4f7c'), boot = '#4a3020';
    const walking = o._moving, ph = t * 8.5;
    ctx.save(); ctx.scale(s * face, s);
    // bóng dưới chân
    { const sg = ctx.createRadialGradient(0, 2, 4, 0, 2, 62); sg.addColorStop(0, 'rgba(0,0,0,.34)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.save(); ctx.scale(1, .16); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 12, 62, 0, 7); ctx.fill(); ctx.restore(); }
    const bob = walking ? Math.abs(Math.cos(ph)) * 5 : Math.sin(t * 2.1) * 1.5;
    const P = { stand: [[.06, .12], [.1, .18]], cheer: [[2.85, .25], [2.95, .2]], point: [[.12, .2], [1.55, .05]], hold: [[.8, .9], [.9, .8]], think: [[.35, 1.3], [.55, 2.35]], shrug: [[.35, 1.5], [.45, 1.5]], carry: [[1.0, .55], [1.05, .5]] };
    let [aB, aF] = P[pose] || P.stand; let lean = 0, headTilt = pose === 'think' ? .07 : pose === 'cheer' ? -.06 : 0, mouthOpen = o.mouth === 'open' || pose === 'cheer';
    const cyc = (f) => Math.sin(t * Math.PI * 2 * f);
    // động tác có chuyển động theo thời gian
    if (pose === 'dig') { const k = cyc(.9); aF = [.95 + .55 * k, .55 - .2 * k]; aB = [.75 + .55 * k, .95]; lean = .28 + .16 * k; }
    else if (pose === 'stir') { aF = [.75, .95 + .35 * cyc(1.4)]; aB = [.25, .5]; lean = .14; }
    else if (pose === 'fan') { aF = [1.05, .5 + .55 * cyc(3)]; aB = [.3, .6]; lean = .32; }
    else if (pose === 'cough') { aF = [.9, 2.35]; aB = [.25, .4]; lean = .26 + .07 * Math.abs(cyc(2.6)); headTilt = .25; mouthOpen = true; }
    else if (pose === 'wipe') { aF = [2.3, 1.95 + .35 * cyc(1.5)]; aB = [.15, .2]; headTilt = -.05; }
    else if (pose === 'eat') { aF = [.85, 2.05 + .3 * Math.max(0, cyc(1.1))]; aB = [.75, 1.25]; headTilt = .06; mouthOpen = cyc(1.1) > .5; }
    else if (pose === 'tuck') { const k = cyc(.8); aF = [1.25 + .25 * k, .25]; aB = [1.15 + .25 * k, .3]; lean = .42 + .1 * k; }
    else if (pose === 'pour') { aF = [1.35, .35]; aB = [1.2, .5]; lean = .1; }
    else if (pose === 'hammer') { const k = Math.max(0, cyc(1.6)); aF = [1.0 + .9 * k, 1.1 - .9 * k]; aB = [.6, .9]; lean = .12; }
    else if (pose === 'chop') { const k = Math.max(0, cyc(2.2)); aF = [.8 + .6 * k, 1.0 - .4 * k]; aB = [.7, 1.1]; lean = .22; }
    else if (pose === 'scatter') { aF = [1.1 + .4 * cyc(1.3), .3]; aB = [.9, .9]; lean = .1; }
    else if (pose === 'yoke') { aF = [2.75, 2.5]; aB = [.15, .25]; }
    else if (pose === 'saw') { const k = Math.sin(t * Math.PI * (o.sawSpeed || 2.2)); aF = [1.3 + .1 * k, .55 * (1 + k) + .05]; aB = [1.0, 1.4]; lean = .5; }
    else if (pose === 'kneel') { aF = [1.0, .6]; aB = [.6, 1.0]; lean = .35; }
    else if (pose === 'happy') { aF = [2.6 + .2 * cyc(2), .3]; aB = [.2, .4]; mouthOpen = true; }
    if (walking) { const sw = Math.sin(ph) * .45; if (!o.holding && !o.tool) { aB = [-sw, .35]; aF = [sw, .35]; } else { aB = [-sw * .5, .5]; } }
    const leg = (side) => { // side: -1 chân sau, 1 chân trước
      const sw = walking ? Math.sin(ph) * .42 * side : 0; const knee = walking ? Math.max(0, Math.sin(ph + (side > 0 ? 0 : Math.PI)) ) * .55 : 0;
      ctx.save(); ctx.translate(side * 7, -152); ctx.rotate(-sw);
      capsule(ctx, 76, 40, 31, side < 0 ? shade(over, -.15) : over);
      ctx.translate(0, 74); ctx.rotate(knee);
      capsule(ctx, 70, 31, 25, side < 0 ? shade(over, -.15) : over);
      // giày
      ctx.translate(0, 68); ctx.rotate(-knee + sw * .6); rr(ctx, -15, -4, 44, 20, 9); { const bc = side < 0 ? shade(boot, -.2) : boot; const bg = ctx.createLinearGradient(0, -4, 0, 16); bg.addColorStop(0, shade(bc, .25)); bg.addColorStop(1, shade(bc, -.2)); fillStroke(ctx, bg, 2.5, 'rgba(60,32,18,.55)'); }
      rr(ctx, -16, 11, 47, 7, 3); fillStroke(ctx, '#d8c8a8', 1.5, 'rgba(40,25,10,.7)'); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(20, 0, 6, 3, -.3, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-2, -1); ctx.lineTo(8, 3); ctx.moveTo(-2, 4); ctx.lineTo(8, 0); ctx.stroke();
      ctx.restore();
    };
    const arm = (side, a) => {
      const [sh, el] = a; const col = side < 0 ? shade(shirt, -.18) : shirt;
      ctx.save(); ctx.translate(side * 5, -250 - bob); ctx.rotate(-sh);
      const tee = (o.sleeve || 'long') === 'short';
      if (tee) { // áo phông tay ngắn: bắp tay để trần, ống tay áo phủ nửa trên
        capsule(ctx, 60, 24, 21, side < 0 ? skinD : skin);
        capsule(ctx, 26, 31, 29, col);
        ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-12, 24); ctx.lineTo(12, 24); ctx.stroke();
      } else capsule(ctx, 60, 28, 22, col);
      ctx.translate(0, 58); ctx.rotate(-el);
      capsule(ctx, 52, 19, 15, side < 0 ? skinD : skin);
      if (!tee) { ctx.fillStyle = col; rr(ctx, -11, -6, 22, 18, 6); ctx.fill(); ctx.strokeStyle = 'rgba(30,18,10,.5)'; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.translate(0, 56); { const hc = side < 0 ? skinD : skin, ol = 'rgba(70,35,18,.7)';
        rr(ctx, -8.5, -5, 17, 15, 6); fillStroke(ctx, hc, 2, ol);
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(-6 + k * 4.1, 11 - Math.abs(k - 1.5) * .8, 2.4, 4.4, 0, 0, 7); fillStroke(ctx, hc, 1.4, ol); }
        ctx.save(); ctx.translate(7.5, -1); ctx.rotate(-.55); rr(ctx, -2.6, 0, 5.2, 11, 2.6); fillStroke(ctx, hc, 1.4, ol); ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(-2, -1, 4, 2.5, 0, 0, 7); ctx.fill(); }
      const tl = side > 0 ? o.tool : o.toolBack; if (tl) { ctx.save(); ctx.translate(0, 6); TOOL[tl] && TOOL[tl](ctx, t); ctx.restore(); }
      if (side > 0 && o.holding) { ctx.save(); ctx.translate(0, 8); ctx.rotate(sh + el); ctx.scale(1 / face, 1); (D[o.holding.type] || (() => { }))(ctx, Object.assign({}, o.holding), t); ctx.restore(); }
      ctx.restore();
    };
    const leanOn = () => { ctx.translate(0, -152); ctx.rotate(lean); ctx.translate(0, 152); };
    leg(-1); ctx.save(); leanOn(); arm(-1, aB); ctx.restore();
    ctx.save(); leanOn(); ctx.translate(0, -bob);
    // thân: áo + quần yếm
    ctx.save(); ctx.scale(1.22, 1);
    ctx.beginPath(); ctx.moveTo(-26, -258); ctx.quadraticCurveTo(-34, -200, -26, -148); ctx.lineTo(26, -148); ctx.quadraticCurveTo(34, -200, 26, -258); ctx.quadraticCurveTo(0, -266, -26, -258); ctx.closePath();
    ctx.fillStyle = shirt; ctx.fill(); ctx.save(); ctx.clip();
    let g = ctx.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(.8, 'rgba(255,255,255,.12)'); ctx.fillStyle = g; ctx.fillRect(-40, -270, 80, 130);
    if (outfit === 'overalls') {
    // yếm
    ctx.fillStyle = over; ctx.beginPath(); ctx.moveTo(-20, -222); ctx.lineTo(20, -222); ctx.lineTo(24, -190); ctx.lineTo(30, -140); ctx.lineTo(-30, -140); ctx.lineTo(-24, -190); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-30, -190, 60, 4); ctx.fillStyle = shade(over, .12); rr(ctx, -10, -214, 20, 16, 3); ctx.fill();
    ctx.save(); ctx.setLineDash([3.5, 2.5]); ctx.strokeStyle = 'rgba(240,200,90,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-17, -219); ctx.lineTo(17, -219); ctx.moveTo(-21, -194); ctx.lineTo(21, -194); ctx.rect(-8, -212, 16, 12); ctx.moveTo(0, -186); ctx.lineTo(0, -142); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#e0b84a'; [[-20, -192], [20, -192]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); });
    g = ctx.createLinearGradient(-30, 0, 30, 0); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(-32, -224, 64, 90);
    } else {
    // áo phông thả, cạp quần + thắt lưng nâu
    ctx.fillStyle = over; ctx.fillRect(-40, -160, 80, 30);
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(-40, -162, 80, 7); ctx.fillStyle = '#c9a24a'; rr(ctx, 8, -163, 9, 9, 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(-40, -170, 80, 6);
    ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, -258); ctx.quadraticCurveTo(0, -252, 8, -258); ctx.stroke();
    }
    // nếp áo
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -250); ctx.quadraticCurveTo(-8, -238, -16, -228); ctx.moveTo(12, -252); ctx.quadraticCurveTo(16, -240, 10, -230); ctx.stroke();
    { const rim = ctx.createLinearGradient(-30, 0, 34, 0); rim.addColorStop(.82, 'rgba(255,240,210,0)'); rim.addColorStop(1, 'rgba(255,240,210,.32)'); ctx.fillStyle = rim; ctx.fillRect(-40, -270, 80, 140); }
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(75,42,24,.5)'; ctx.stroke();
    if (outfit === 'overalls') {
    // dây đeo + khuy
    ctx.strokeStyle = over; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-15, -220); ctx.lineTo(-18, -257); ctx.moveTo(15, -220); ctx.lineTo(18, -257); ctx.stroke();
    ctx.fillStyle = '#e0b84a'; [[-15, -218], [15, -218]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); });
    }
    ctx.restore();
    // cổ + bóng dưới cằm + cổ áo
    rr(ctx, -12, -280, 24, 26, 6); fillStroke(ctx, skinD, 2); ctx.fillStyle = 'rgba(60,25,10,.28)'; ctx.fillRect(-12, -280, 24, 8);
    ctx.fillStyle = shade(shirt, .08); ctx.strokeStyle = 'rgba(75,42,24,.5)'; ctx.lineWidth = 2; [[-1], [1]].forEach(([sd]) => { ctx.beginPath(); ctx.moveTo(sd * 2, -258); ctx.lineTo(sd * 15, -266); ctx.lineTo(sd * 19, -252); ctx.closePath(); ctx.fill(); ctx.stroke(); });
    // ĐẦU (nhìn 3/4 sang phải)
    ctx.save(); ctx.translate(2, -302); ctx.scale(1.14, 1.14); ctx.rotate(headTilt);
    ctx.beginPath(); ctx.moveTo(-20, -18); ctx.quadraticCurveTo(-24, 14, -10, 26); ctx.quadraticCurveTo(4, 34, 16, 26); ctx.quadraticCurveTo(24, 18, 23, 6); ctx.lineTo(27, 0); ctx.lineTo(23, -4); ctx.quadraticCurveTo(24, -26, 4, -30); ctx.quadraticCurveTo(-16, -30, -20, -18); ctx.closePath();
    ctx.fillStyle = skin; ctx.fill(); ctx.save(); ctx.clip();
    g = ctx.createRadialGradient(10, -8, 4, 0, 0, 34); g.addColorStop(0, 'rgba(255,255,255,.15)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,40,20,.35)'); ctx.fillStyle = g; ctx.fillRect(-30, -40, 60, 80);
    ctx.fillStyle = 'rgba(60,40,30,.18)'; ctx.beginPath(); ctx.ellipse(6, 20, 18, 9, 0, 0, 7); ctx.fill(); // râu lún phún
    ctx.restore(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(60,30,15,.65)'; ctx.stroke();
    // tóc sau gáy, tai
    ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.moveTo(-21, -16); ctx.quadraticCurveTo(-26, 0, -18, 10); ctx.lineTo(-12, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-8, 0, 6, 9, 0, 0, 7); fillStroke(ctx, skinD, 2, 'rgba(110,55,30,.5)');
    // lông mày, mắt, kính
    // nét mặt theo tư thế (ghi đè bằng o.expr): happy · worried · squint · surprised · think · tired · focus
    const EX = { cheer: 'happy', happy: 'happy', cough: 'squint', shrug: 'worried', think: 'think', wipe: 'tired', dig: 'focus', saw: 'focus', fan: 'focus', stir: 'focus', chop: 'focus', hammer: 'focus', eat: 'happy', tuck: 'focus' };
    const ex = o.expr || EX[pose] || 'neutral';
    const brows = { neutral: [[5, -12, 13, -13], [17, -13, 23, -11]], happy: [[5, -14, 13, -16], [17, -16, 23, -14]], worried: [[5, -13, 13, -17], [17, -17, 23, -13]], squint: [[5, -10, 13, -8], [17, -8, 23, -10]], surprised: [[5, -17, 13, -19], [17, -19, 23, -17]], think: [[5, -12, 13, -12], [17, -17, 23, -15]], tired: [[5, -11, 13, -14], [17, -14, 23, -11]], focus: [[5, -11, 13, -9], [17, -9, 23, -10]] }[ex] || [[5, -12, 13, -13], [17, -13, 23, -11]];
    ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); brows.forEach(([a, b, c, d]) => { ctx.moveTo(a, b); ctx.quadraticCurveTo((a + c) / 2, Math.min(b, d) - 1.5, c, d); }); ctx.stroke();
    const blink = (t % 3.9) < .11; ctx.fillStyle = '#1b1410'; ctx.strokeStyle = '#1b1410'; ctx.lineWidth = 2;
    [[9, -5], [20, -5]].forEach(([x, y]) => { ctx.beginPath();
      if (blink || ex === 'squint') { ctx.moveTo(x - 3, y - 1); ctx.lineTo(x + 3, y + 1); ctx.moveTo(x - 3, y + 1.5); ctx.lineTo(x + 3, y - .5); ctx.stroke(); }
      else if (ex === 'happy') { ctx.moveTo(x - 3, y + 1); ctx.quadraticCurveTo(x, y - 3.5, x + 3, y + 1); ctx.stroke(); }
      else if (ex === 'tired') { ctx.ellipse(x, y + .8, 2.4, 1.8, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 3, y - 1); ctx.lineTo(x + 3, y - 1); ctx.stroke(); }
      else { const sc = ex === 'surprised' ? 1.35 : 1; ctx.ellipse(x, y, 2.4 * sc, 3 * sc, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + .8, y - 1.1, .9, 0, 7); ctx.fill(); ctx.fillStyle = '#1b1410'; } });
    if (ex === 'happy' || ex === 'surprised') { ctx.fillStyle = 'rgba(230,90,70,.22)'; ctx.beginPath(); ctx.ellipse(18, 6, 5, 3, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(200,230,255,.25)';
    if ((o.glasses || 'round') === 'square') { // kính vuông gọng đen dày, mắt kính trong
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
      [[9, -5, 8, 7], [20.6, -5, 6, 7]].forEach(([x, y, w, h]) => { rr(ctx, x - w, y - h * .62, w * 2, h * 1.24, 2.5); ctx.fill(); ctx.stroke(); });
      ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(14, -7); ctx.lineTo(15.2, -7); ctx.moveTo(1, -7); ctx.lineTo(-8, -4); ctx.stroke();
    } else {
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2.2;
      [[9, -5, 7], [20.5, -5, 5.5]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.ellipse(x, y, r, 6.5, 0, 0, 7); ctx.fill(); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(-8, -4); ctx.stroke();
    }
    // mũi, ria, miệng
    ctx.strokeStyle = 'rgba(90,45,25,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(23, -2); ctx.quadraticCurveTo(29, 6, 22, 8); ctx.stroke();
    ctx.fillStyle = '#3a2618'; ctx.beginPath(); ctx.moveTo(8, 12); ctx.quadraticCurveTo(16, 7, 24, 11); ctx.quadraticCurveTo(22, 17, 16, 14); ctx.quadraticCurveTo(10, 18, 8, 12); ctx.fill();
    if (ex === 'happy' && mouthOpen) { ctx.beginPath(); ctx.moveTo(10, 17); ctx.quadraticCurveTo(16, 28, 23, 17); ctx.closePath(); ctx.fillStyle = '#6e2418'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(12, 17, 9, 2.5); ctx.fillStyle = '#e0706a'; ctx.beginPath(); ctx.ellipse(16.5, 23, 3.5, 2, 0, 0, 7); ctx.fill(); }
    else if (mouthOpen) { ctx.fillStyle = '#6e2418'; ctx.beginPath(); ctx.ellipse(16, 20, ex === 'surprised' ? 4 : 5.5, ex === 'surprised' ? 6 : 5, 0, 0, 7); ctx.fill(); }
    else if (ex === 'happy') { ctx.strokeStyle = '#6e3a28'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(11, 18); ctx.quadraticCurveTo(16, 24, 22, 18); ctx.stroke(); }
    else if (ex === 'worried' || ex === 'tired') { ctx.strokeStyle = '#6e3a28'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 21); ctx.quadraticCurveTo(16, 17.5, 20, 21); ctx.stroke(); }
    else if (ex === 'focus') { ctx.strokeStyle = '#6e3a28'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(12, 19.5); ctx.lineTo(20, 19); ctx.stroke(); }
    else if (ex === 'think') { ctx.strokeStyle = '#6e3a28'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 20); ctx.quadraticCurveTo(15, 19, 20, 17.5); ctx.stroke(); }
    else { ctx.strokeStyle = '#6e3a28'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12, 19); ctx.quadraticCurveTo(16, 21, 20, 19); ctx.stroke(); }
    if ((o.hat || 'cap') === 'snapback') {
      // mũ snapback đen: chóp đứng, vành phẳng thẳng, khóa bấm phía sau, biểu tượng cờ lê nhỏ
      const cc = o.capColor || '#1f1f23';
      ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.moveTo(-22, -20); ctx.quadraticCurveTo(-27, -4, -20, 6); ctx.lineTo(-14, -18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(-23, -38); ctx.quadraticCurveTo(-18, -50, 4, -51); ctx.quadraticCurveTo(25, -50, 27, -36); ctx.lineTo(27, -17); ctx.closePath();
      g = ctx.createLinearGradient(-24, 0, 27, 0); g.addColorStop(0, shade(cc, -.25)); g.addColorStop(.6, shade(cc, .18)); g.addColorStop(1, cc); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(4, -51); ctx.quadraticCurveTo(9, -34, 8, -17); ctx.moveTo(-10, -48); ctx.quadraticCurveTo(-8, -32, -10, -16); ctx.stroke();
      ctx.fillStyle = shade(cc, .25); ctx.beginPath(); ctx.arc(4, -51, 2.6, 0, 7); ctx.fill();
      rr(ctx, -27, -22, 8, 8, 2); ctx.fillStyle = '#6b6b70'; ctx.fill(); // khóa snap
      // vành phẳng thẳng chìa ra trước
      ctx.beginPath(); ctx.moveTo(18, -19); ctx.lineTo(52, -19); ctx.quadraticCurveTo(54, -16, 52, -13); ctx.lineTo(18, -13); ctx.closePath(); ctx.fillStyle = shade(cc, -.1); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.stroke();
      ctx.fillStyle = '#8a1f1f'; ctx.fillRect(20, -14.5, 31, 1.6); // viền đỏ dưới vành
      // biểu tượng cờ lê trắng
      // biểu tượng bánh răng trắng
      ctx.save(); ctx.translate(12, -33); ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 8; k++) { ctx.save(); ctx.rotate(k * Math.PI / 4); ctx.fillRect(-1.4, -6.6, 2.8, 3); ctx.restore(); }
      ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, 7); ctx.fill(); ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, 7); ctx.fill(); ctx.restore();
    } else if ((o.hat || 'cap') === 'cap') {

      // mũ lưỡi trai (màu riêng của Tèo), tóc ngắn lộ ra sau
      const cc = o.capColor || '#c8372d';
      ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.moveTo(-22, -20); ctx.quadraticCurveTo(-27, -4, -20, 6); ctx.lineTo(-14, -18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-23, -16); ctx.quadraticCurveTo(-24, -44, 2, -44); ctx.quadraticCurveTo(26, -44, 26, -18); ctx.closePath();
      g = ctx.createRadialGradient(6, -40, 2, 0, -26, 32); g.addColorStop(0, shade(cc, .35)); g.addColorStop(.45, cc); g.addColorStop(1, shade(cc, -.35)); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,10,5,.75)'; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(2, -44); ctx.quadraticCurveTo(10, -30, 8, -18); ctx.stroke();
      ctx.fillStyle = shade(cc, -.2); ctx.beginPath(); ctx.arc(2, -44, 3, 0, 7); ctx.fill();
      // lưỡi trai chìa về phía trước
      ctx.beginPath(); ctx.moveTo(14, -20); ctx.quadraticCurveTo(34, -24, 46, -16); ctx.quadraticCurveTo(34, -12, 14, -14); ctx.closePath(); ctx.fillStyle = shade(cc, -.15); ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(40,10,5,.75)'; ctx.stroke();
      // logo chữ T trên mũ
      ctx.fillStyle = '#fff'; ctx.font = '900 13px Montserrat'; ctx.textAlign = 'center'; ctx.fillText('T', 8, -26);
    } else {
    // mũ bảo hộ
    ctx.beginPath(); ctx.moveTo(-26, -16); ctx.quadraticCurveTo(-26, -48, 2, -50); ctx.quadraticCurveTo(28, -48, 28, -18); ctx.closePath();
    g = ctx.createRadialGradient(8, -42, 2, 0, -28, 34); g.addColorStop(0, '#fff3b0'); g.addColorStop(.35, '#ffcc1a'); g.addColorStop(1, '#c98a00'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(90,55,0,.8)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -2, -49, 6, 32, 3); ctx.fill();
    rr(ctx, -28, -20, 66, 8, 4); fillStroke(ctx, '#e6a800', 2.2, 'rgba(90,55,0,.8)');
    }
    ctx.restore();
    ctx.restore();
    if (o.sweat || pose === 'dig' || pose === 'fan') { ctx.save(); leanOn(); ctx.fillStyle = '#8fd0f5'; for (let k = 0; k < 2; k++) { const ph2 = (t * 1.3 + k * .5) % 1; ctx.globalAlpha *= 1 - ph2; ctx.beginPath(); ctx.ellipse(-22 - k * 10, -330 + ph2 * 40, 4, 6, 0, 0, 7); ctx.fill(); } ctx.restore(); }
    if (o.tool === 'yoke') { // đòn gánh trên vai, hai thùng nước treo đung đưa
      ctx.save(); leanOn(); ctx.translate(0, -262 - bob); const sw = Math.sin(t * 5) * .06;
      ctx.strokeStyle = '#8a6a3c'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-120, 4); ctx.quadraticCurveTo(0, -6, 120, 4); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(40,20,5,.6)'; ctx.stroke();
      [-110, 110].forEach((x, i) => { ctx.save(); ctx.translate(x, 4); ctx.rotate(i ? -sw : sw); ctx.strokeStyle = '#6b5a40'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, 150); ctx.moveTo(0, 0); ctx.lineTo(22, 150); ctx.stroke(); ctx.translate(0, 205); D.bucket(ctx, { w: 60, h: 56, level: .75, waterColor: '#7fc4ea', handle: false, color: '#6b6f75' }, t); ctx.restore(); });
      ctx.restore(); }
    leg(1);
    ctx.save(); leanOn(); arm(1, aF); ctx.restore();
    ctx.restore();
  };

  // ================= KẾT XUẤT =================
  let cv, ctx, ui;
  function drawSky(t, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, S.world.sky1 || C.sky1); g.addColorStop(1, S.world.sky2 || C.sky2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function anchorTransform(o, p, t) {
    // trả về {sx, sy, dy, alpha}
    const a = o.anim || 'pop'; const e = clamp(p);
    let sx = 1, sy = 1, dx = 0, dy = 0, al = 1;
    if (a === 'pop') { const k = ease.back(e); sx = sy = Math.max(0, k); }
    else if (a === 'grow') { sy = ease.out(e); }
    else if (a === 'growX') { sx = ease.out(e); }
    else if (a === 'drop') { dy = -(1 - ease.bounce(e)) * (o.dropH || 500); al = e > 0 ? 1 : 0; }
    else if (a === 'rise') { dy = (1 - ease.out(e)) * (o.riseH || 200); al = e; }
    else if (a === 'slideL') { dx = -(1 - ease.out(e)) * 600; }
    else if (a === 'slideR') { dx = (1 - ease.out(e)) * 600; }
    else if (a === 'fade' || a === 'draw') { al = a === 'fade' ? e : 1; }
    else if (a === 'wipe') { /* xử lý bằng clip */ }
    return { sx, sy, dx, dy, al };
  }
  function renderAt(t) {
    const cam = camAt(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    drawSky(t, cam);
    for (const o0 of OBJS) {
      if (t < o0.tIn || t > o0.tOut + (o0.outDur || 0)) continue;
      const o = propsAt(o0, t); o._t0 = o0.tIn;
      const p = o0.dur > 0 ? (t - o0.tIn) / o0.dur : 1;
      const tr = anchorTransform(o, p, t);
      let al = o.alpha * tr.al; if (t > o0.tOut) al *= 1 - (t - o0.tOut) / (o0.outDur || .35);
      if (al <= 0.001) continue;
      const par = o.parallax != null ? o.parallax : 1; // 0 = đứng yên theo màn hình
      const z = lerp(1, cam.zoom, par);
      ctx.setTransform(z, 0, 0, z, W / 2 + (o.x - cam.x * par) * z, H / 2 + (o.y - cam.y * par) * z);
      ctx.globalAlpha = al;
      if (SOFT_SHADOW[o.type] && o.shadow !== false && Math.abs(o.y || 0) < 6 && !o.rot) { const sw = (o.w || SOFT_SHADOW[o.type]) * .62 * (tr.sx || 1); const g = ctx.createRadialGradient(0, 0, 2, 0, 0, sw); g.addColorStop(0, 'rgba(20,12,4,.32)'); g.addColorStop(1, 'rgba(20,12,4,0)'); ctx.save(); ctx.translate(tr.dx, 2); ctx.scale(1, .14); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, sw, 0, 7); ctx.fill(); ctx.restore(); }
      const farBlur = par < .75 && (o.type === 'hills' || o.type === 'cloud' || o.type === 'tree' || o.type === 'bush' || o.type === 'house') ? (.75 - par) * 4 : 0;
      if (farBlur > .3) ctx.filter = `blur(${farBlur.toFixed(1)}px)`;
      ctx.translate(tr.dx, tr.dy); ctx.rotate(o.rot || 0); ctx.scale(tr.sx * (o.scale || 1), tr.sy * (o.scale || 1));
      if (o.anim === 'dig' && p < 1) { const dd = (o.depth || o.h || 300) * ease.out(clamp(p)); ctx.save(); ctx.beginPath(); ctx.rect(-5000, -40, 10000, dd + 40); ctx.clip(); (D[o.type] || noop(o.type))(ctx, o, t, clamp(p)); ctx.restore(); }
      else if (o.anim === 'wipe' && p < 1) { const hh = (o.h || 300) * ease.out(clamp(p)); ctx.save(); ctx.beginPath(); ctx.rect(-5000, -hh, 10000, hh + 5); ctx.clip(); (D[o.type] || noop(o.type))(ctx, o, t, clamp(p)); ctx.restore(); }
      else (D[o.type] || noop(o.type))(ctx, o, t, clamp(p));
      ctx.filter = 'none';
      if ((o.type === 'fire' || o.type === 'campfire') && o.light !== false) { const fh = o.type === 'campfire' ? 130 : (o.h || 120); LIGHTS.push({ x: W / 2 + (o.x - cam.x * par) * z, y: H / 2 + (o.y - fh * .45 - cam.y * par) * z, r: (260 + fh * 1.6) * z, a: al * (o.lightPower || 1) * Math.min(1, fh / 90) }); }
      if (o.type === 'light') LIGHTS.push({ x: W / 2 + (o.x - cam.x * par) * z, y: H / 2 + (o.y - cam.y * par) * z, r: (o.r || 400) * z, a: al * (o.power || 1), color: o.color });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    drawLighting(t);
    drawOverlay(t);
  }
  const LIGHTS = [];
  const SOFT_SHADOW = { log: 170, pot: 150, bucket: 110, tank: 220, jar: 120, house: 600, tree: 220, bush: 160, bowdrill: 240, campfire: 180, stove: 160, table: 260, pen: 300, biogas: 200, tinder: 110 };
  function drawLighting(t) {
    const m = (S.meta && S.meta.mood) || (S.world && S.world.mood) || 'day';
    // ánh nắng chéo từ trên trái: ấm phía sáng, mát phía tối
    if (m === 'day') { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,236,190,.55)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,80,130,.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    else if (m === 'sunset') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,170,120,.35)'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'soft-light'; const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,140,60,.6)'); g.addColorStop(1, 'rgba(80,40,90,.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    else if (m === 'night') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(70,90,150,.75)'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    // ánh lửa hắt lên mọi thứ xung quanh
    for (const L of LIGHTS) { const fl = .9 + .1 * Math.sin(t * 11 + L.x * .01) * Math.sin(t * 7.3);
      ctx.save(); ctx.globalCompositeOperation = m === 'night' ? 'lighter' : 'soft-light'; const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r * fl); const c = L.color || '255,150,50';
      g.addColorStop(0, `rgba(${c},${(m === 'night' ? .45 : .85) * L.a})`); g.addColorStop(.45, `rgba(${c},${(m === 'night' ? .18 : .4) * L.a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2); ctx.restore(); }
    LIGHTS.length = 0;
    // viền tối nhẹ quanh khung
    const vg = S.meta && S.meta.vignette != null ? S.meta.vignette : .28; if (vg > 0) { const g = ctx.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H * .45, H * .78); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(10,5,0,${vg})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  D.light = () => { };
  const warned = {}; function noop(type) { if (!warned[type]) { console.warn('Không có kiểu hình:', type); warned[type] = 1; } return () => { }; }

  function drawOverlay(t) {
    for (const f of FX) if (f.type === 'tint' && t >= f.t && t < f.t + (f.dur || 3)) { const k = (t - f.t), D2 = f.dur || 3, fi = f.fade || .5; const a = Math.min(1, k / fi, (D2 - k) / fi); ctx.globalAlpha = Math.max(0, a) * (f.alpha || .55); ctx.fillStyle = f.color || '#0b1a3a'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    // watermark
    if (S.meta.watermark) { ctx.font = '800 44px Montserrat'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillText(S.meta.watermark, W / 2, H * .5); }
    // chớp trắng
    for (const f of FX) if (f.type === 'flash' && t >= f.t && t < f.t + (f.dur || .8)) { const k = (t - f.t) / (f.dur || .8); ctx.fillStyle = f.color || '#fff8e8'; ctx.globalAlpha = (k < .15 ? k / .15 : 1 - (k - .15) / .85) * (f.strength || .9); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    // phụ đề
    const ch = CHUNKS.find(c => t >= c.t && t < c.te);
    if (ch) {
      const k = clamp((t - ch.t) / .09); const sc = .82 + .18 * ease.back(k);
      const text = ch.words.map(w => w.w).join(' ').replace(/[,.;:!?…]+$/, '');
      const col = ch.words.find(w => w.color) ? ch.words.find(w => w.color).color : '#fff';
      let size = S.meta.subSize || 92; ctx.font = `900 ${size}px Montserrat`;
      let m = ctx.measureText(text).width; if (m > W * .86) { size *= W * .86 / m; ctx.font = `900 ${size}px Montserrat`; }
      ctx.save(); ctx.translate(W / 2, H * (S.meta.subY || .665)); ctx.scale(sc, sc);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.lineWidth = size * .26; ctx.strokeStyle = '#141414'; ctx.strokeText(text, 0, 0);
      ctx.fillStyle = col; ctx.fillText(text, 0, 0); ctx.restore();
    }
    // thẻ kết
    const last = SENT[SENT.length - 1];
    if (S.meta.endCard && t > last.t0 + .2) {
      const k = clamp((t - last.t0 - .2) / .35); const e = ease.back(k);
      ctx.save(); ctx.translate(W / 2, H * Math.min(.87, (S.meta.subY || .665) + .125)); ctx.scale(e, e);
      const q = S.meta.endCard; ctx.font = '800 50px Montserrat'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lines = wrap(q, W * .7); const bh = lines.length * 64 + 100, bw = W * .82;
      rr(ctx, -bw / 2, -bh / 2, bw, bh, 30); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#ffc21a'; ctx.stroke();
      ctx.fillStyle = '#151515'; lines.forEach((l, i) => ctx.fillText(l, 0, -bh / 2 + 52 + i * 64));
      ctx.font = '900 44px Montserrat'; ctx.fillStyle = C.red; ctx.fillText((S.meta.endCta || 'Bình luận nhé!') + ' ⬇', 0, bh / 2 - 44 + Math.sin(t * 6) * 3);
      ctx.restore();
    }
  }
  function wrap(text, maxW) { const ws = text.split(' '); const lines = []; let cur = ''; for (const w of ws) { const tt = cur ? cur + ' ' + w : w; if (ctx.measureText(tt).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tt; } if (cur) lines.push(cur); return lines; }


  // trạng thái từng thời điểm để dựng âm thanh bám theo hành động
  function probe(t) {
    const r = { chars: [], fire: 0, boil: 0, haze: 0, smoke: 0, night: 0 };
    for (const o0 of OBJS) {
      if (t < o0.tIn || t > o0.tOut) continue;
      const o = propsAt(o0, t); const a = o.alpha == null ? 1 : o.alpha; if (a <= 0.05) continue;
      if (o.type === 'character') r.chars.push({ pose: o.pose || 'stand', moving: !!o._moving });
      else if (o.type === 'fire' || o.type === 'campfire') r.fire = Math.max(r.fire, a * ((o.h || 100) / 100));
      else if (o.type === 'pot') r.boil = Math.max(r.boil, (o.boil || 0) * a);
      else if (o.type === 'haze') r.haze = Math.max(r.haze, a);
      else if (o.type === 'column' || o.type === 'smoke') r.smoke = Math.max(r.smoke, a);
    }
    for (const f of FX) if (f.type === 'tint' && t >= f.t && t < f.t + (f.dur || 3)) r.night = 1;
    return r;
  }
  function camKeys() { return CAMKEYS.map(k => ({ t: k.t, dur: k.dur, zoom: k.zoom, x: k.x, y: k.y })); }
  async function load(spec, timing) {
    S = spec; S.meta = S.meta || {};
    cv = document.getElementById('c'); cv.width = W; cv.height = H; ctx = cv.getContext('2d');
    await document.fonts.load('900 80px Montserrat'); await document.fonts.load('800 40px Montserrat');
    buildTextures(); buildTimeline(spec, timing); buildObjects(spec);
    return { duration: DURATION, sentences: SENT.map(s => ({ t0: s.t0, t1: s.t1, text: s.words.map(w => w.w).join(' ') })), pops: OBJS.filter(o => o.sIdx != null && o.sfx !== false && o.anim !== 'none').map(o => ({ t: o.tIn, kind: o.sfx || (o.anim === 'drop' ? 'thud' : o.anim === 'draw' ? 'whoosh' : 'pop') })), fx: FX.map(f => ({ t: f.t, type: f.type })) };
  }
  window.ENGINE = { load, renderAt, probe: ts => ts.map(probe), camKeys, frame: (t, q) => { renderAt(t); return cv.toDataURL('image/jpeg', q || 0.97); }, get duration() { return DURATION; } };
})();
