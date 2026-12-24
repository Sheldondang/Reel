// Dựng một tập "Giải đáp" từ file dữ liệu (schema.json).
// Cách dùng:
//   node render.mjs data/ryzen-5600-rtx-5070.json --check                        kiểm bố cục, in TIMELINE và LAYOUT
//   node render.mjs data/ryzen-5600-rtx-5070.json --stills auto --out-dir out/s  16 ảnh tĩnh rải đều (hoặc --stills 3,12.5)
//   node render.mjs data/ryzen-5600-rtx-5070.json --out out/tap.mp4              render đủ (khung + tiếng)
// Tuỳ chọn: --gpu: Chrome vẽ bằng card đồ họa (máy render); mặc định bằng CPU.
//           --voice-dir <thư mục>: giọng từng cảnh (<mã cảnh>.mp3|.wav), cảnh dài theo giọng.
//           --music <file>: nhạc nền của tập (bài từ Thư viện nhạc); không có thì chỉ có tiếng động
//           --workers N: số Chrome dựng song song (mặc định: 1 với --gpu, 2 khi dựng bằng CPU có từ 2 nhân)
//           --fps 30 · --scale 2 (1080×1920; 1 = 540×960 cho bản nháp) · --no-music
//           --audio-only --out tieng.wav: chỉ trộn lại tiếng (đổi nhạc/giọng không dựng lại hình)
//           --bench 60: dựng thử 60 khung rải đều (không ghi file), in "BENCH <giây/khung>"
// Ảnh sản phẩm (cpu, card, cpu_ref, rival: PNG nền trong), ảnh game (tests[].image) và brand_logo là file có thật; thiếu ảnh thì trang vẽ ô tên.
// Dòng in ra cho máy đọc: "TIMELINE {json}", "LAYOUT [json]", "STILL <giây> <file>", "khung i/N".
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { KEYS, LEAD } from './config.js';
import { plan, rests } from './sync.mjs';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = k => args.includes('--' + k);
const dataPath = args.find(a => a.endsWith('.json'));
if (!dataPath) { console.error('Thiếu file dữ liệu .json'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const FPS = +opt('fps', 30), SCALE = +opt('scale', 2);
const IMPACTS = new Set(); // khuôn chỉ dùng tiếng nhẹ

function duration(f) { return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim(); }
function run(cmd, a) { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 64 << 20 }); if (r.status !== 0) { console.error(r.stderr || r.stdout); throw new Error(`${cmd} lỗi (mã ${r.status})`); } return r; }

// ---------- 1. giọng từng cảnh → giây của giọng, mốc từng cụm phụ đề và mốc hình (sync.mjs); không có giọng thì ước tính ----------
const voices = {};
const VOICE_DIR = opt('voice-dir', null);
data.plan = {};
KEYS.forEach((k, i) => {
  const f = VOICE_DIR && ['.mp3', '.wav', '.m4a'].map(e => path.join(VOICE_DIR, k + e)).find(p => fs.existsSync(p));
  if (f) voices[k] = { file: path.resolve(f), seconds: duration(f), lead: LEAD };
  data.plan[k] = plan(k, (data.voice || [])[i], voices[k]?.seconds, f ? rests(f) : []);
});

const IMAGES = {};
// ---------- 1b. ảnh: đường dẫn tuyệt đối, hoặc tính từ thư mục file dữ liệu ----------
function useImage(owner, slot, what, cutout) {
  if (!owner?.image) { if (owner) delete owner.image; return; }
  const v = owner.image, f = path.isAbsolute(v) ? v : path.resolve(path.dirname(path.resolve(dataPath)), v);
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) { console.error(`LỖI ẢNH: không thấy ảnh «${v}» (${what})`); process.exit(2); }
  if (cutout && path.extname(f).toLowerCase() !== '.png') { console.error(`LỖI ẢNH: ${what}: cần PNG nền trong (đã tách nền)`); process.exit(2); }
  IMAGES[slot] = f; owner.image = `/__img/${slot}.png`;
}
for (const key of ['cpu', 'card', 'cpu_ref', 'rival']) useImage(data[key], key, data[key]?.name || key, true);
(data.tests || []).forEach((t, i) => useImage(t, 'test' + i, `ảnh game ${t.game}`, false));
// logo thương hiệu của series (brand_logo, huy hiệu tròn của Kênh): có file thì hiện ở góc, không có thì video không có logo
if (data.brand_logo) {
  const dir = path.dirname(path.resolve(dataPath)), v = data.brand_logo;
  const f = (path.isAbsolute(v) ? [v] : [path.resolve(dir, v)]).find(p => fs.existsSync(p) && fs.statSync(p).isFile());
  if (f) { IMAGES.brand = f; data.brand_logo = '/__img/brand.png'; } else delete data.brand_logo;
}

// ---------- 1c. nhạc nền của tập (--music): tuyệt đối, hoặc tính từ thư mục file dữ liệu ----------
const MUSIC_ARG = opt('music', null);
let MUSIC_FILE = null;
if (MUSIC_ARG) {
  const dir = path.dirname(path.resolve(dataPath));
  MUSIC_FILE = (path.isAbsolute(MUSIC_ARG) ? [MUSIC_ARG] : [path.resolve(dir, MUSIC_ARG), path.resolve(MUSIC_ARG)])
    .find(p => fs.existsSync(p) && fs.statSync(p).isFile()) || null;
  if (!MUSIC_FILE) { console.error(`LỖI NHẠC: không thấy file nhạc «${MUSIC_ARG}»`); process.exit(2); }
}

// ---------- 2. trang dựng qua máy chủ tĩnh trên máy ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const img = /^\/__img\/(\w+)\.png$/.exec(u);
  if (img && IMAGES[img[1]]) { res.writeHead(200, { 'content-type': TYPES[path.extname(IMAGES[img[1]])] || 'image/png' }); fs.createReadStream(IMAGES[img[1]]).pipe(res); return; }
  if (u === '/__data.json') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); return; }
  const f = path.join(ROOT, path.normalize(u).replace(/^([/\\])+/, ''));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && fs.existsSync(p));
// --gpu (máy render): Chrome vẽ bằng card đồ họa; mặc định bằng CPU như trên VPS.
const GPU = flag('gpu');
const GL = GPU
  ? ['--use-gl=angle', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'default'}`, '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
  : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
async function open() { // mỗi Chrome một tiến trình vẽ riêng, nên dựng song song được
  const browser = await chromium.launch({ executablePath: exe, args: [...GL, '--force-color-profile=srgb'] });
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: SCALE });
  page.on('pageerror', e => console.log('[lỗi trang]', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('[trang]', m.text()); });
  await page.goto(`http://127.0.0.1:${port}/giai_dap.html`);
  await page.waitForFunction('window.ready===true', null, { timeout: 120000 });
  return { browser, page };
}
async function shot(page, t, file) {
  await page.evaluate(`render(${t})`);
  await page.screenshot({ ...(file ? { path: file } : {}), type: 'jpeg', quality: 90 });
}
const { browser, page } = await open();
const gpuName = await page.evaluate(`(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : 'không có WebGL'; })()`);
console.log('GPU ' + gpuName);
if (GPU && /swiftshader/i.test(gpuName)) console.log('CẢNH BÁO: đã yêu cầu card đồ họa nhưng Chrome vẫn vẽ bằng CPU');
const scenes = await page.evaluate('window.SCENES');
const TOTAL = await page.evaluate('window.TOTAL');
console.log('TIMELINE ' + JSON.stringify({ total: TOTAL, scenes, voices }));
console.log(`Thời lượng: ${TOTAL.toFixed(1)}s · ` + scenes.map(s => `${s.key} ${s.dur.toFixed(1)}s`).join(' · '));

async function finish(code = 0) { await browser.close(); server.close(); process.exit(code); }

// ---------- 3. kiểm bố cục ----------
if (flag('check') || opt('stills', null)) {
  const issues = await page.evaluate('window.checkLayout()');
  console.log('LAYOUT ' + JSON.stringify(issues));
  for (const it of issues) console.log((it.level === 'blocking' ? 'LỖI ' : 'CẢNH BÁO ') + `${it.scene}: ${it.issue} «${it.text}»`);
}

// ---------- 4. ảnh tĩnh ----------
const STILLS = opt('stills', null);
if (STILLS) {
  const dir = opt('out-dir', path.join(ROOT, 'out', 'stills')); fs.mkdirSync(dir, { recursive: true });
  const ts = STILLS === 'auto' ? Array.from({ length: 16 }, (_, i) => +((i + 0.5) * TOTAL / 16).toFixed(2)) : STILLS.split(',').map(Number);
  for (const [i, t] of ts.entries()) {
    const f = path.join(dir, `still_${String(i).padStart(2, '0')}.jpg`);
    await shot(page, t, f);
    console.log(`STILL ${t} ${f}`);
  }
}
if (flag('check') || STILLS) await finish(0);

// ---------- 4b. đo tốc độ: N khung rải đều, cùng cách chụp như khi render ----------
const BENCH = +opt('bench', 0);
if (BENCH > 0) {
  const b0 = Date.now();
  for (let i = 0; i < BENCH; i++) await shot(page, (i + 0.5) * TOTAL / BENCH, null);
  const per = (Date.now() - b0) / 1000 / BENCH;
  console.log(`BENCH ${per.toFixed(3)} giây/khung · ${BENCH} khung · 60 giây video ≈ ${(per * 60 * FPS / 60).toFixed(1)} phút`);
  await finish(0);
}

// ---------- 5. render đủ ----------
const OUT = opt('out', path.join(ROOT, 'out', path.basename(dataPath, '.json') + '.mp4'));
fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
const TMP = fs.mkdtempSync(path.join(path.dirname(path.resolve(OUT)), '.giaidap-'));
const AUDIO_ONLY = flag('audio-only');
const N = AUDIO_ONLY ? 0 : Math.round(TOTAL * FPS); const t0 = Date.now();
// Hai khung đầu là ảnh bìa (khung đã hiện đủ chữ và ảnh) thay cho khung đen lúc sáng dần: nơi nào lấy khung đầu làm bìa cũng
// có bìa đúng. Thay chứ không chèn nên tiếng không lệch. Cùng số với COVER và COVER_SHARE của api (template_kinds.cover_second).
const COVER = ['hook', 3.0], COVER_SHARE = 0.7, COVER_FRAMES = 2;
const coverScene = scenes.find(s => s.key === COVER[0]);
const coverAt = coverScene ? coverScene.start + Math.min(COVER[1], coverScene.dur * COVER_SHARE) : 0;
const second = i => i < COVER_FRAMES ? coverAt : i / FPS;
const WORKERS = Math.max(1, +opt('workers', GPU ? 1 : Math.min(2, os.cpus().length)));
let made = 0;
async function film(p, from) {
  for (let i = from; i < N; i += WORKERS) {
    await shot(p, second(i), path.join(TMP, `f${String(i).padStart(5, '0')}.jpg`));
    made++;
    if (made % 15 === 1 || made === N) console.log(`khung ${made}/${N}`);
  }
}
if (N) {
  const more = await Promise.all(Array.from({ length: WORKERS - 1 }, open));
  await Promise.all([film(page, 0), ...more.map((m, i) => film(m.page, i + 1))]);
  await Promise.all(more.map(m => m.browser.close()));
}
// Tự soi trước khi xuất: vài khung mỗi cảnh (đủ mọi trang đã chụp) phải giống khung đó chụp ở một trang mới mở. Từng có bản dựng
// trên máy chủ kẹt mảng quét đổi cảnh che màn hình mà không báo lỗi.
const SAME_DB = 26;
if (N) {
  const fresh = await open(), ref = path.join(TMP, 'ref.jpg'), wrong = [];
  for (const s of scenes) for (const share of [0.35, 0.75]) for (let w = 0; w < WORKERS; w++) {
    const i = Math.min(N - 1, Math.max(COVER_FRAMES, Math.round((s.start + s.dur * share) * FPS) + w));
    await shot(fresh.page, second(i), ref);
    const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path.join(TMP, `f${String(i).padStart(5, '0')}.jpg`), '-i', ref, '-lavfi', 'psnr', '-f', 'null', '-'], { encoding: 'utf8' });
    const db = (stderr || '').match(/average:(inf|[\d.]+)/)?.[1];
    if (!db || (db !== 'inf' && +db < SAME_DB)) wrong.push(`${s.key} ${(i / FPS).toFixed(1)}s (${db ?? '?'} dB)`);
  }
  fs.rmSync(ref, { force: true });
  await fresh.browser.close();
  if (wrong.length) {
    await browser.close(); server.close();
    fs.rmSync(TMP, { recursive: true, force: true });
    console.error(`LỖI KHUNG HÌNH: ${wrong.length} khung chụp ra khác hình của cảnh: ${wrong.slice(0, 6).join('; ')}`);
    process.exit(3);
  }
  console.log('Đã soi khung hình: khớp');
}
const CUES = await page.evaluate('window.CUES');
await browser.close(); server.close();
if (!AUDIO_ONLY) console.log(`Đã dựng hình trong ${((Date.now() - t0) / 1000).toFixed(0)}s (${((Date.now() - t0) / 1000 / Math.max(N, 1)).toFixed(3)} giây/khung)`);

// ---------- 6. tiếng: cues.json + nhạc + giọng, −14 LUFS ----------
const cues = JSON.parse(fs.readFileSync(path.join(ROOT, 'cues.json'), 'utf8'));
const starts = scenes.map(s => s.start);
const ev = CUES.map(c => [c.name, c.t, c.gain ?? -6]);
ev.sort((a, b) => a[1] - b[1]);
const nImp = ev.filter(e => IMPACTS.has(e[0])).length;
if (nImp > 3) console.log(`CẢNH BÁO: ${nImp} tiếng đập trầm, luật là tối đa 3`);
const sfx = n => path.join(ROOT, 'sfx', n + '.wav');
const vlist = KEYS.filter(k => voices[k]);
const music = !flag('no-music') && Boolean(MUSIC_FILE || cues.music.file);
const ins = [], fl = [], labs = [];
let idx = 0;
if (music) {
  // Bài của tập được đưa về cues.music.library_lufs trước khi chỉnh gain, nên bài nào cũng nằm dưới giọng như nhau;
  // vẫn bị nén khi có giọng (sidechain) và cả bản vẫn chuẩn −14 LUFS ở dưới.
  ins.push('-stream_loop', '-1', '-i', MUSIC_FILE || sfx(cues.music.file));
  const level = MUSIC_FILE ? `loudnorm=I=${cues.music.library_lufs}:TP=-2:LRA=11,aresample=48000,` : '';
  fl.push(`[0:a]aresample=48000,aformat=channel_layouts=stereo,${level}volume=${vlist.length ? cues.music.gain_with_voice : cues.music.gain}dB,atrim=0:${TOTAL}[mus]`); idx = 1;
  console.log('Nhạc: ' + (MUSIC_FILE ? path.basename(MUSIC_FILE) : 'mặc định của khuôn (' + cues.music.file + ')'));
} else console.log('Nhạc: không có (chỉ tiếng động)');
for (const [name, t, g] of ev) {
  ins.push('-i', sfx(name)); const ms = Math.round(t * 1000);
  fl.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms},volume=${g}dB[s${idx}]`); labs.push(`[s${idx}]`); idx++;
}
const vl = [];
for (const k of vlist) {
  ins.push('-i', voices[k].file); const ms = Math.round((starts[KEYS.indexOf(k)] + voices[k].lead) * 1000);
  fl.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[v${idx}]`); vl.push(`[v${idx}]`); idx++;
}
fl.push(labs.join('') + `amix=inputs=${labs.length}:normalize=0[sfx]`);
let mixIn;
if (vl.length) {
  fl.push(vl.join('') + `amix=inputs=${vl.length}:normalize=0,apad=whole_dur=${TOTAL}[voice]`, '[voice]asplit=2[vk][vm]');
  if (music) { fl.push('[mus][vk]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[musd]'); mixIn = '[musd][sfx][vm]amix=inputs=3:normalize=0[mix]'; }
  else { fl.push('[vk]anullsink'); mixIn = '[sfx][vm]amix=inputs=2:normalize=0[mix]'; }
} else mixIn = music ? '[mus][sfx]amix=inputs=2:normalize=0[mix]' : '[sfx]anull[mix]';
// apad: tập không giọng, không nhạc thì tiếng hết sớm hơn hình, -shortest sẽ cắt mất cảnh cuối
fl.push(mixIn, `[mix]apad=whole_dur=${TOTAL},afade=t=out:st=${Math.max(0, TOTAL - 0.7)}:d=0.7,atrim=0:${TOTAL}[out]`);
const RAW = path.join(TMP, 'raw.wav'), AUDIO = path.join(TMP, 'audio.wav');
run('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fl.join(';'), '-map', '[out]', '-ar', '48000', RAW]);
// chuẩn hoá −14 LUFS hai lượt: đo rồi chỉnh tuyến tính (một lượt không tới đích với bản ngắn, nhiều tiếng chốt)
const LN = 'loudnorm=I=-14:TP=-1.5:LRA=11';
const meas = run('ffmpeg', ['-hide_banner', '-i', RAW, '-af', LN + ':print_format=json', '-f', 'null', '-']).stderr;
const m = JSON.parse(meas.slice(meas.lastIndexOf('{'), meas.lastIndexOf('}') + 1));
run('ffmpeg', ['-v', 'error', '-y', '-i', RAW, '-af', `${LN}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`, '-ar', '48000', AUDIO]);
console.log(`Tiếng: ${ev.length} tiếng động · ${vl.length} đoạn giọng · ${nImp} tiếng đập trầm`);

if (AUDIO_ONLY) { fs.copyFileSync(AUDIO, path.resolve(OUT)); fs.rmSync(TMP, { recursive: true, force: true }); console.log('→', path.resolve(OUT)); process.exit(0); }

// ---------- 7. ghép MP4 ----------
run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(TMP, 'f%05d.jpg'), '-i', AUDIO,
  '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.resolve(OUT)]);
fs.rmSync(TMP, { recursive: true, force: true });
console.log('→', path.resolve(OUT));
process.exit(0);
