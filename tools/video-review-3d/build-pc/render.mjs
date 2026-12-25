// Dựng một tập Săn sale Build PC kiểu hình "3D" từ dữ liệu của khuôn Săn Sale: file JSON {ep, model?}, cùng `props` api đưa cho Remotion.
// Cách dùng:
//   node render.mjs props.json --public <thư mục ảnh, giọng, nhạc> --parts <video-rap-pc/parts> --out tap.mp4
//   node render.mjs data/tap-6-vga.json --check                     kiểm chữ, in TIMELINE và LAYOUT
//   node render.mjs data/tap-6-vga.json --stills auto --out-dir out ảnh tĩnh (hoặc --stills 1,3.5)
// Tuỳ chọn: --logo (logo PC LIFE góc trái, tools/video-styles/logo) · --gpu (Chrome vẽ bằng card đồ họa) · --fps 30 · --workers 2 · --bench 24
// Âm thanh theo mức api đã tính (voiceClips, music.volume/duck); −14 LUFS, đỉnh −3 dBTP như postfx.sh.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { onStill, overlay } from '../../video-styles/logo/corner_logo.mjs';
import { FPS as BASE_FPS, scenesOf } from './config.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), TOOL = path.dirname(HERE);
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; }, flag = k => args.includes('--' + k);
const dataPath = args[0];
if (!dataPath?.endsWith('.json')) { console.error('Thiếu file dữ liệu .json'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8')), ep = data.ep;
const PUBLIC = path.resolve(opt('public', path.dirname(dataPath))), PARTS = path.resolve(opt('parts', path.join(TOOL, '..', 'video-rap-pc', 'parts')));
const FPS = +opt('fps', 30), GPU = flag('gpu'), LOGO = flag('logo');
function run(cmd, a) { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 64 << 20 }); if (r.status !== 0) { console.error(r.stderr || r.stdout || r.error); throw new Error(`${cmd} lỗi (mã ${r.status})`); } return r; }
const inside = (root, name) => { const f = path.join(root, path.basename(String(name))); if (!fs.existsSync(f)) { console.error(`LỖI FILE: không thấy «${name}»`); process.exit(2); } return f; };
if (data.model && !fs.existsSync(path.join(PARTS, path.basename(data.model), 'part.json'))) { console.error(`LỖI MÔ HÌNH: không có «${data.model}»`); process.exit(2); }

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bpc3d-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
// clip của cảnh Tính năng thành từng khung ảnh, chỉ những khung cảnh đó chiếu tới
const CLIPS = {};
for (const s of scenesOf(ep)) if (s.feature?.video && s.feature.photo) {
  const dir = path.join(TMP, s.id); fs.mkdirSync(dir); run('ffmpeg', ['-v', 'error', '-i', inside(PUBLIC, s.feature.photo), '-t', String(s.dur), '-vf', `fps=${BASE_FPS},scale='min(1000,iw)':-2`, '-q:v', '3', path.join(dir, '%04d.jpg')]);
  CLIPS[s.id] = fs.readdirSync(dir).sort().map(f => path.join(dir, f)); s.feature.frames = CLIPS[s.id].length;
}

// ---------- trang dựng ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname), [, head, a, b] = u.split('/');
  if (u === '/__data.json') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); return; }
  const f = head === '__file' ? path.join(PUBLIC, path.basename(a)) : head === '__part' ? path.join(PARTS, path.basename(String(data.model)), path.basename(a)) : head === '__clip' ? CLIPS[a]?.[+b] : path.join(TOOL, path.normalize(u).replace(/^([/\\])+/, ''));
  if (!f || (!head.startsWith('__') && !f.startsWith(TOOL)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const exe = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && fs.existsSync(p));
const GL = GPU ? ['--use-gl=angle', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'default'}`, '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
async function open() {
  const browser = await chromium.launch({ executablePath: exe, args: [...GL, '--force-color-profile=srgb'] }), page = await browser.newPage({ viewport: { width: 540, height: 960 } });
  let broken = ''; page.on('pageerror', e => { broken ||= e.message; });
  await page.goto(`http://127.0.0.1:${server.address().port}/build-pc/index.html?q=${GPU ? 1.5 : 0.8}`);
  await page.waitForFunction('window.ready===true', null, { timeout: 120000 }).catch(e => { console.error('[lỗi trang]', broken || e.message); process.exit(1); });
  return { browser, page };
}
async function shot(page, t, file) { const url = await page.evaluate(t => window.frame(t), t); if (file) fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); }
const { browser, page } = await open(), TOTAL = await page.evaluate('window.TOTAL'), scenes = await page.evaluate('window.SCENES');
console.log('TIMELINE ' + JSON.stringify({ total: TOTAL, scenes }));
const STILLS = opt('stills', null);
if (flag('check') || STILLS) {
  const issues = await page.evaluate('window.checkLayout()'); console.log('LAYOUT ' + JSON.stringify(issues));
  if (STILLS) { const dir = opt('out-dir', path.join(HERE, 'out')); fs.mkdirSync(dir, { recursive: true }); const ts = STILLS === 'auto' ? await page.evaluate('window.STILLS') : STILLS.split(',').map(Number); for (const [i, t] of ts.entries()) { const f = path.join(dir, `still_${String(i).padStart(2, '0')}.jpg`); await shot(page, t, f); if (LOGO) onStill(f, t, TOTAL, 1); console.log(`STILL ${t} ${f}`); } }
  await browser.close(); process.exit(0);
}
const BENCH = +opt('bench', 0);
if (BENCH) { const a = Date.now(); for (let i = 0; i < BENCH; i++) await shot(page, (i + .5) * TOTAL / BENCH); console.log(`BENCH ${((Date.now() - a) / 1000 / BENCH).toFixed(3)} giây/khung`); await browser.close(); process.exit(0); }

// ---------- hình ----------
const OUT = path.resolve(opt('out', path.join(HERE, 'out', path.basename(dataPath, '.json') + '.mp4'))); fs.mkdirSync(path.dirname(OUT), { recursive: true });
const N = Math.round(TOTAL * FPS), WORKERS = Math.max(1, +opt('workers', GPU ? 1 : Math.min(2, os.cpus().length))); let made = 0;
async function film(p, from) { for (let i = from; i < N; i += WORKERS) { await shot(p, i / FPS, path.join(TMP, `f${String(i).padStart(5, '0')}.jpg`)); if (++made % 30 === 0 || made === N) console.log(`khung ${made}/${N}`); } }
const more = await Promise.all(Array.from({ length: WORKERS - 1 }, open)); await Promise.all([film(page, 0), ...more.map((m, i) => film(m.page, i + 1))]);
const CUES = await page.evaluate('window.CUES'); await Promise.all([browser, ...more.map(m => m.browser)].map(b => b.close())); server.close();

// ---------- tiếng ----------
const ins = [], fl = [], labs = [], clips = ep.voiceClips || []; let n = 0;
const lay = (file, at, chain = '', input = []) => { ins.push(...input, '-i', file); const ms = Math.max(0, Math.round(at * 1000)); fl.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo${chain},adelay=${ms}|${ms}[a${n}]`); labs.push(`[a${n++}]`); };
const said = clips.map(c => [c.from / BASE_FPS, (c.from + c.frames) / BASE_FPS]);
{ // nhạc: bài api đã chuẩn bị, hạ xuống `duck` khi có lời đọc; tập không chọn bài thì dùng nền nhẹ của kiểu hình này
  const own = ep.music && !ep.music.loop, file = own ? inside(PUBLIC, ep.music.file) : path.join(TOOL, 'sfx', 'nen.flac'), base = own ? ep.music.volume : 10 ** (-8 / 20), low = own ? ep.music.duck ?? base : 10 ** (-14 / 20);
  const on = said.map(([a, b]) => `clip(min((t-${(a - .2).toFixed(2)})/0.2,(${(b + .3).toFixed(2)}-t)/0.3),0,1)`).reduce((x, y) => x ? `max(${x},${y})` : y, '');
  lay(file, 0, `,atrim=0:${TOTAL},volume='${on ? `${base}-${base - low}*${on}` : base}':eval=frame,afade=t=out:st=${Math.max(0, TOTAL - .8)}:d=0.8`, own ? [] : ['-stream_loop', '-1']);
}
for (const c of CUES) lay(path.join(TOOL, 'sfx', c.name + '.wav'), c.t, `,volume=${c.gain}dB`);
for (const c of clips) lay(inside(PUBLIC, c.file), c.from / BASE_FPS);
for (const s of scenesOf(ep)) if (s.feature?.sound && s.feature.video) lay(inside(PUBLIC, s.feature.photo), s.t, `,atrim=0:${s.dur}`, ['-stream_loop', '-1']);
fl.push(`${labs.join('')}amix=inputs=${n}:normalize=0,apad=whole_dur=${TOTAL},atrim=0:${TOTAL}[out]`);
const RAW = path.join(TMP, 'raw.wav'), LN = 'acompressor=threshold=0.1:ratio=4:attack=3:release=60,loudnorm=I=-14:TP=-3:LRA=11';
run('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fl.join(';'), '-map', '[out]', '-ar', '48000', RAW]);
run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(TMP, 'f%05d.jpg'), '-i', RAW, ...(LOGO ? overlay(TOTAL, FPS, 1, 0) : []), '-af', LN, '-ar', '48000', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT]);
console.log('→', OUT); process.exit(0);
