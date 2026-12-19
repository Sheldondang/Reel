// Cách dùng:
//   node render.mjs kich-ban/loc-nuoc.json [--voice giong.mp3] [--music nhac.mp3] [--music-synth]
//                  [--out out/ten.mp4] [--stills 3,12.5,40] [--fps 30]
// --stills: chỉ xuất ảnh tĩnh ở các giây đó để duyệt nhanh, không render video.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.dirname(fileURLToPath(import.meta.url)); // fileURLToPath: .pathname gives /E:/... on Windows
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = k => args.includes('--' + k);
const specPath = args.find(a => a.endsWith('.json'));
if (!specPath) { console.error('Thiếu file kịch bản .json'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const name = path.basename(specPath, '.json');
const FPS = +opt('fps', 30);
const OUT = opt('out', path.join(ROOT, 'out', name + '.mp4'));
const VOICE = opt('voice', null), MUSIC = opt('music', null);
const STILLS = opt('stills', null);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const TMP = path.join(ROOT, 'tmp', name); fs.mkdirSync(TMP, { recursive: true });

// ---------- 1. khớp thời gian từ file giọng ----------
function audioDuration(f) { return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim(); }
function voiceTiming(file, sentences) {
  const db = opt('silence-db', '-35'), d = opt('silence-min', '0.18');
  const log = spawnSyncText('ffmpeg', ['-i', file, '-af', `silencedetect=n=${db}dB:d=${d}`, '-f', 'null', '-']);
  const sil = []; let cur = null;
  for (const m of log.matchAll(/silence_(start|end): ([\d.]+)/g)) { if (m[1] === 'start') cur = { s: +m[2] }; else { if (!cur) cur = { s: 0 }; cur.e = +m[2]; sil.push(cur); cur = null; } }
  const dur = audioDuration(file); if (cur) { cur.e = dur; sil.push(cur); }
  let start = 0, end = dur;
  if (sil.length && sil[0].s <= 0.05) start = sil.shift().e;
  if (sil.length && sil[sil.length - 1].e >= dur - 0.05) end = sil.pop().s;
  const w = sentences.map(s => s.text.replace(/[*^~]/g, '').trim().split(/\s+/).length + 1);
  const tot = w.reduce((a, b) => a + b, 0);
  const bounds = []; let acc = 0, from = 0;
  // Nếu giọng nghỉ giữa các câu dài hơn hẳn nghỉ trong câu: lấy đúng N-1 khoảng lặng dài nhất.
  const need = sentences.length - 1;
  const byLen = [...sil].sort((a, b) => (b.e - b.s) - (a.e - a.s));
  if (byLen.length >= need && need > 0) {
    const top = byLen.slice(0, need), rest = byLen.slice(need);
    const minTop = Math.min(...top.map(g => g.e - g.s)), maxRest = rest.length ? Math.max(...rest.map(g => g.e - g.s)) : 0;
    if (minTop > maxRest * 1.35) {
      console.log(`Tách câu theo ${need} khoảng nghỉ dài (≥${minTop.toFixed(2)}s).`);
      top.sort((a, b) => a.s - b.s); const timing = []; let t0 = start;
      top.forEach(g => { timing.push([t0, g.s]); t0 = g.e; }); timing.push([t0, end]);
      return timing;
    }
  }
  for (let i = 0; i < sentences.length - 1; i++) {
    acc += w[i]; const exp = start + (end - start) * acc / tot;
    let best = -1, bd = 1e9;
    for (let k = from; k < sil.length; k++) { const c = (sil[k].s + sil[k].e) / 2; const dd = Math.abs(c - exp) - (sil[k].e - sil[k].s) * 2; if (dd < bd) { bd = dd; best = k; } }
    if (best < 0) { bounds.push({ s: exp, e: exp }); } else { bounds.push(sil[best]); from = best + 1; }
  }
  const timing = []; let t0 = start;
  for (let i = 0; i < sentences.length; i++) { const b = bounds[i]; timing.push([t0, b ? b.s : end]); if (b) t0 = b.e; }
  if (sil.length < sentences.length - 1) console.warn(`⚠ Chỉ thấy ${sil.length} khoảng lặng cho ${sentences.length} câu — một số câu được chia theo ước tính. Đọc ngắt nghỉ rõ hơn giữa các câu, hoặc chỉnh --silence-db / --silence-min.`);
  return timing;
}
function spawnSyncText(cmd, a) { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 64 << 20 }); return (r.stdout || '') + (r.stderr || ''); }
// cho phép ghi đè thủ công: file <ten>.timing.json = [[t0,t1],...]
let timing = null;
const manual = specPath.replace(/\.json$/, '.timing.json');
if (fs.existsSync(manual)) { timing = JSON.parse(fs.readFileSync(manual, 'utf8')); console.log('Dùng thời gian thủ công', manual); }
else if (VOICE) { timing = voiceTiming(VOICE, spec.sentences); console.log('Thời gian từng câu theo giọng:'); timing.forEach((t, i) => console.log(`  ${String(i + 1).padStart(2)}  ${t[0].toFixed(2)}–${t[1].toFixed(2)}s`)); }

// ---------- 2. máy chủ tĩnh + trình duyệt ----------
const FONT = '/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf';
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = u === '/fonts/Montserrat.ttf' ? (fs.existsSync(path.join(ROOT, 'fonts/Montserrat.ttf')) ? path.join(ROOT, 'fonts/Montserrat.ttf') : FONT) : path.join(ROOT, 'engine', u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) && f !== FONT) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'font/ttf' }); res.end(d); });
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const exe = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--disable-gpu', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 600, height: 1000 } });
page.on('console', m => { if (m.type() === 'warning' || m.type() === 'error') console.log('[trang]', m.text()); });
page.on('pageerror', e => console.log('[lỗi trang]', e.message));
await page.goto(`http://127.0.0.1:${port}/`);
const info = await page.evaluate(([s, t]) => window.ENGINE.load(s, t), [spec, timing]);
const DUR = VOICE ? Math.max(info.duration, audioDuration(VOICE) + 0.6) : info.duration;
console.log(`Thời lượng: ${DUR.toFixed(1)}s, ${spec.sentences.length} câu`);
fs.writeFileSync(path.join(TMP, 'timeline.json'), JSON.stringify(info, null, 1));
const PDT = 0.05; const probeTimes = []; for (let t = 0; t < DUR; t += PDT) probeTimes.push(+t.toFixed(3));
const STATES = await page.evaluate(ts => window.ENGINE.probe(ts), probeTimes);
const CAMS = await page.evaluate(() => window.ENGINE.camKeys());

// ---------- 3a. chỉ xuất ảnh tĩnh ----------
if (STILLS) {
  for (const s of STILLS.split(',').map(Number)) {
    const url = await page.evaluate(t => window.ENGINE.frame(t, 0.97), s);
    const f = path.join(ROOT, 'out', `${name}_${s}s.jpg`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('→', f);
  }
  await browser.close(); server.close(); process.exit(0);
}

// ---------- 3b. render khung hình → ffmpeg ----------
const N = Math.ceil(DUR * FPS);
const silent = path.join(TMP, 'video.mp4'), silentTmp = path.join(TMP, 'video.part.mp4');
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silentTmp], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now(); const B = 8;
for (let i = 0; i < N; i += B) {
  const ts = []; for (let k = i; k < Math.min(N, i + B); k++) ts.push(k / FPS);
  const urls = await page.evaluate(ts => ts.map(t => window.ENGINE.frame(t, 0.97)), ts);
  for (const u of urls) { const buf = Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
  if ((i / B) % 25 === 0) { const el = (Date.now() - t0) / 1000; process.stdout.write(`\r  khung ${i}/${N}  (${el.toFixed(0)}s, còn ~${(el / Math.max(1, i) * (N - i)).toFixed(0)}s)   `); }
}
ff.stdin.end();
const code = await new Promise(r => ff.on('close', r));
await browser.close(); server.close();
if (code !== 0) { console.error('ffmpeg lỗi'); process.exit(1); }
fs.renameSync(silentTmp, silent);
console.log(`\nĐã dựng hình trong ${((Date.now() - t0) / 1000).toFixed(0)}s`);

// ---------- 4. âm thanh: hiệu ứng tổng hợp + nhạc nền + giọng ----------
const SR = 44100; const L = Math.ceil((DUR + 1) * SR); const sfx = new Float32Array(L); const mus = new Float32Array(L);
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
function addPop(t, v = .35) { const s0 = Math.floor(t * SR), n = Math.floor(.09 * SR); for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; const f = 950 - 5500 * x; sfx[s0 + i] += Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 45) * v; } }
function addThud(t, v = .55) { const s0 = Math.floor(t * SR), n = Math.floor(.25 * SR); let ph = 0; for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; ph += 2 * Math.PI * (110 - 200 * x) / SR; sfx[s0 + i] += (Math.sin(ph) * .9 + rnd() * .25 * Math.exp(-x * 60)) * Math.exp(-x * 18) * v; } }
function addWhoosh(t, v = .18) { const s0 = Math.floor(t * SR), n = Math.floor(.4 * SR); let lp = 0; for (let i = 0; i < n && s0 + i < L; i++) { const x = i / n; lp += (rnd() - lp) * (.05 + .25 * x); sfx[s0 + i] += lp * Math.sin(Math.PI * x) * v * 3; } }
function addBoom(t, v = .7) { const s0 = Math.floor(t * SR), n = Math.floor(1.4 * SR); let lp = 0; for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; lp += (rnd() - lp) * .03; sfx[s0 + i] += (lp * 4 + Math.sin(2 * Math.PI * 48 * x) * .6) * Math.exp(-x * 3.2) * v; } }
function addDing(t, v = .25) { const s0 = Math.floor(t * SR), n = Math.floor(.6 * SR); for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; sfx[s0 + i] += (Math.sin(2 * Math.PI * 1318 * x) + .5 * Math.sin(2 * Math.PI * 1976 * x)) * Math.exp(-x * 7) * v; } }
const last = {};
for (const p of info.pops) { if (p.t < 0) continue; const k = Math.round(p.t * 20); if (last[k]) continue; last[k] = 1; ({ pop: addPop, thud: addThud, whoosh: addWhoosh, ding: addDing, boom: addBoom })[p.kind]?.(p.t); }
for (const f of info.fx) { if (f.type === 'flash') addBoom(f.t); if (f.type === 'shake') addThud(f.t, .4); }
// ---------- âm thanh bám theo hành động trên hình ----------
// bộ lọc đơn giản trên nhiễu trắng
function noiseBurst(t0, dur, v, lp = .2, hp = 0, env = x => Math.exp(-x * 30)) { const s0 = Math.floor(t0 * SR), n = Math.floor(dur * SR); let l = 0, h = 0, prev = 0; for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; const w = rnd(); l += (w - l) * lp; let y = l; if (hp) { h = hp * (h + y - prev); prev = y; y = h; } sfx[s0 + i] += y * env(x) * v; } }
function tone(t0, dur, f0, f1, v, dec = 20) { const s0 = Math.floor(t0 * SR), n = Math.floor(dur * SR); let ph = 0; for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; ph += 2 * Math.PI * lerpN(f0, f1, i / n) / SR; sfx[s0 + i] += Math.sin(ph) * Math.exp(-x * dec) * v; } }
const lerpN = (a, b, k) => a + (b - a) * k;
const step = t => { noiseBurst(t, .09, .22, .08, 0, x => Math.exp(-x * 45)); tone(t, .08, 140, 70, .18, 40); };
const shovel = t => { noiseBurst(t, .16, .3, .6, .7, x => Math.exp(-x * 22)); noiseBurst(t + .05, .2, .35, .05, 0, x => Math.exp(-x * 18)); };
const cough = t => { noiseBurst(t, .16, .55, .35, 0, x => (x < .015 ? x / .015 : Math.exp(-(x - .015) * 22))); tone(t, .12, 260, 180, .12, 25); };
const flutter = (t, d) => { const s0 = Math.floor(t * SR), n = Math.floor(d * SR); let l = 0; for (let i = 0; i < n && s0 + i < L; i++) { const x = i / SR; l += (rnd() - l) * .15; sfx[s0 + i] += l * (.5 + .5 * Math.sin(2 * Math.PI * 6 * x)) ** 2 * .35; } };
const clink = t => { tone(t, .12, 2600, 2550, .06, 35); tone(t, .1, 3900, 3900, .03, 45); };
const chomp = t => noiseBurst(t, .08, .3, .12, 0, x => Math.exp(-x * 40));
const tick = (t, v) => { const s0 = Math.floor(t * SR); for (let i = 0; i < 90 && s0 + i < L; i++) sfx[s0 + i] += rnd() * Math.exp(-i / 14) * v; };
const bubble = (t, v) => { const f = 300 + Math.random() * 400; tone(t, .06, f, f * 1.8, v, 50); };
const chirp = t => { for (let k = 0; k < 3; k++) tone(t + k * .045, .03, 4600, 4600, .025, 60); };
// lớp nền liên tục: lửa (ầm thấp), gió (khói tản), trộn theo trạng thái
{ let lf = 0, lw = 0; let gFire = 0, gWind = 0;
  for (let i = 0; i < L; i++) { const t = i / SR; const st = STATES[Math.min(STATES.length - 1, Math.floor(t / PDT))]; if (!st) break;
    gFire += ((st.fire ? .9 : 0) - gFire) * .0004; gWind += ((st.haze ? .8 : st.smoke ? .35 : 0) - gWind) * .0002;
    lf += (rnd() - lf) * .02; lw += (rnd() - lw) * (.01 + .006 * Math.sin(t * .7)); sfx[i] += lf * gFire * .5 + lw * gWind * 1.4; } }
// sự kiện rời rạc theo trạng thái nhân vật và cảnh
{ const nextAt = {}; const due = (k, t, every) => { if (nextAt[k] == null || t >= nextAt[k]) { nextAt[k] = t + every; return true; } return false; };
  STATES.forEach((st, idx) => { const t = idx * PDT; const c = st.chars[0];
    if (c) {
      if (c.moving && due('step', t, .34)) step(t);
      if (!c.moving) nextAt.step = null;
      if (c.pose === 'dig' && due('dig', t, 1.11)) shovel(t + .3);
      if (c.pose === 'cough' && due('cough', t, .42)) cough(t);
      if (c.pose === 'fan' && due('fan', t, .5)) flutter(t, .45);
      if (c.pose === 'stir' && due('stir', t, .71)) clink(t);
      if (c.pose === 'eat' && due('eat', t, .9)) chomp(t + .35);
      if (c.pose === 'tuck' && due('tuck', t, 1.25)) { noiseBurst(t + .2, .25, .25, .1); tick(t + .3, .3); }
    }
    if (st.fire > .05) { if (Math.random() < .55 * Math.min(1, st.fire)) tick(t + Math.random() * PDT, .18 + Math.random() * .25); }
    if (st.boil > .1) { if (Math.random() < .9 * st.boil) bubble(t + Math.random() * PDT, .05 * st.boil); }
    if (st.night && due('night', t, .55)) chirp(t);
  }); }
// máy quay lướt: tiếng gió nhẹ khi đổi khung hình lớn
CAMS.forEach((k, i) => { const p = CAMS[i - 1]; if (!p) return; const big = (k.zoom && p.zoom && Math.abs(k.zoom / p.zoom - 1) > .25) || (k.x != null && p.x != null && Math.abs(k.x - p.x) > 350); if (big) addWhoosh(k.t, .1); });

if (MUSIC) { /* nhạc nền chỉ dùng khi truyền --music */ }
else if (flag('music-synth')) {
  const bpm = 104, beat = 60 / bpm; const prog = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
  const pluck = (t, midi, v) => { const f = 440 * Math.pow(2, (midi - 69) / 12); const p = Math.max(2, Math.round(SR / f)); const buf = new Float32Array(p).map(() => rnd()); const s0 = Math.floor(t * SR), n = Math.floor(1.2 * SR); for (let i = 0; i < n && s0 + i < L; i++) { const j = i % p; const y = buf[j]; buf[j] = .996 * .5 * (y + buf[(j + 1) % p]); mus[s0 + i] += y * v; } };
  for (let b = 0, t = 0.2; t < DUR - 0.5; b++, t += beat / 2) { const ch = prog[Math.floor(b / 8) % 4]; const note = ch[[0, 1, 2, 1, 0, 2, 1, 2][b % 8]] + 12; pluck(t, note, .10); if (b % 8 === 0) pluck(t, ch[0] - 12, .14); }
}
function writeWav(f, data) { const b = Buffer.alloc(44 + data.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + data.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(data.length * 2, 40); for (let i = 0; i < data.length; i++) b.writeInt16LE(Math.round(clampA(data[i]) * 32767), 44 + i * 2); fs.writeFileSync(f, b); }
const clampA = v => Math.max(-1, Math.min(1, v));
writeWav(path.join(TMP, 'sfx.wav'), sfx); writeWav(path.join(TMP, 'music.wav'), mus);
const inputs = ['-i', silent, '-i', path.join(TMP, 'sfx.wav')]; const mixParts = [`[1:a]volume=${VOICE ? 0.55 : 0.9}[s]`]; const labels = ['[s]'];
let idx = 2;
if (MUSIC) { inputs.push('-stream_loop', '-1', '-i', MUSIC); mixParts.push(`[${idx}:a]volume=${VOICE ? 0.12 : 0.3},atrim=0:${DUR.toFixed(2)}[m]`); labels.push('[m]'); idx++; }
else if (flag('music-synth')) { inputs.push('-i', path.join(TMP, 'music.wav')); mixParts.push(`[${idx}:a]volume=${VOICE ? 0.55 : 1.0}[m]`); labels.push('[m]'); idx++; }
if (VOICE) { inputs.push('-i', VOICE); mixParts.push(`[${idx}:a]volume=1.0[v]`); labels.push('[v]'); idx++; }
const filter = mixParts.join(';') + `;${labels.join('')}amix=inputs=${labels.length}:normalize=0,alimiter=limit=0.95,atrim=0:${DUR.toFixed(2)}[a]`;
const outTmp = OUT.replace(/\.mp4$/, '.part.mp4');
execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', outTmp], { stdio: 'inherit' });
fs.renameSync(outTmp, OUT);
console.log('Xong →', OUT);
