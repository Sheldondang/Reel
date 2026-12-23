// Dựng một tập "Huyền thoại phần cứng 3D" từ file dữ liệu (schema.json).
// Cách dùng:
//   node render.mjs data/gtx1060.json --check                       kiểm bố cục, in TIMELINE và LAYOUT
//   node render.mjs data/gtx1060.json --stills auto --out-dir out/s  16 ảnh tĩnh rải đều (hoặc --stills 3,12.5)
//   node render.mjs data/gtx1060.json --out out/gtx1060.mp4         render đủ (khung + tiếng)
// Tuỳ chọn: --gpu: Chrome vẽ bằng card đồ họa (máy render), mặc định bằng CPU.
//           --voice-dir <thư mục>: giọng từng cảnh (<mã cảnh>.mp3|.wav), cảnh dài theo giọng.
//           --music <file>: nhạc nền của tập (bài từ Thư viện nhạc); không có thì không có nhạc (chỉ tiếng động), trừ khi cues.json có music.file
//           --fps 30 · --scale 2 (1080×1920) · --no-music
//           --audio-only --out tieng.wav: chỉ trộn lại tiếng (đổi nhạc/giọng không dựng lại hình)
//           --bench 120: dựng thử 120 khung rải đều (không ghi file), in "BENCH <giây/khung>" để đo tốc độ máy
//           --preview-style <tên>: xem thử một phong cách bất kỳ của thư viện, kể cả phong cách khuôn này không cho chọn
//             (bảng ảnh khung của thư viện); Studio không dùng.
// Phong cách dùng chung (data.style_pack) nạp từ thư viện tools/video-styles: HT3D_STYLES_DIR, hoặc video-styles/ cạnh file
// này (gói của máy render), hoặc ../video-styles (repo). Trang nhận nó ở /__styles/.
// Ảnh thật trong dữ liệu (hero_image, spec_image.src, scene_images.*) phải là PNG nền trong; sai thì in "LỖI ẢNH: ..." và thoát mã 2.
// Dòng in ra cho máy đọc: "TIMELINE {json}", "LAYOUT [json]", "STILL <giây> <file>", "khung i/N".
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const STYLES_DIR = [process.env.HT3D_STYLES_DIR, path.join(ROOT, 'video-styles'), path.resolve(ROOT, '..', 'video-styles')]
  .find(p => p && fs.existsSync(path.join(p, 'core', 'core.js'))) || null;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const flag = k => args.includes('--' + k);
const dataPath = args.find(a => a.endsWith('.json'));
if (!dataPath) { console.error('Thiếu file dữ liệu .json'); process.exit(2); }
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const FPS = +opt('fps', 30), SCALE = +opt('scale', 2);
const KEYS = ['hook', 'launch', 'specs', 'compare', 'big_stat', 'today', 'poll'];
const BASE = [4.5, 5, 7, 5, 4.5, 4.5, 4];
const LEAD = 0.25, TAIL = 0.35; // giọng vào sau đầu cảnh 0,25s, chừa 0,35s trước cảnh sau
const IMPACTS = new Set(['impact', 'impact_big', 'boom']);

function duration(f) { return +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim(); }
function run(cmd, a) { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 64 << 20 }); if (r.status !== 0) { console.error(r.stderr || r.stdout); throw new Error(`${cmd} lỗi (mã ${r.status})`); } return r; }

// ---------- 1. giọng từng cảnh → thời lượng cảnh ----------
const voices = {};
const VOICE_DIR = opt('voice-dir', null);
if (VOICE_DIR) {
  const durs = [...BASE];
  KEYS.forEach((k, i) => {
    const f = ['.mp3', '.wav', '.m4a'].map(e => path.join(VOICE_DIR, k + e)).find(p => fs.existsSync(p));
    if (!f) return;
    const d = duration(f); voices[k] = { file: path.resolve(f), seconds: d };
    durs[i] = Math.round(Math.max(BASE[i], LEAD + d + TAIL) * 100) / 100;
  });
  data.durations = durs;
}

// ---------- 1b. ảnh thật (hero_image, spec_image.src): file có thật, PNG có kênh alpha ----------
// Đường dẫn: tuyệt đối, hoặc tính từ thư mục file dữ liệu, rồi từ thư mục bộ dựng (ảnh mẫu ở data/). Trang nhận ảnh ở /__img/.
const IMAGES = {}, imageErrors = [];
function pngProblem(file) {
  const b = fs.readFileSync(file);
  if (b.length < 33 || b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(4) !== 0x0d0a1a0a || b.toString('ascii', 12, 16) !== 'IHDR') return 'không phải file PNG';
  const colour = b[25];
  if (colour === 4 || colour === 6) return null; // xám + alpha, màu + alpha
  for (let at = 8; at + 8 <= b.length;) { // bảng màu hoặc màu có chunk tRNS cũng có nền trong
    const len = b.readUInt32BE(at), type = b.toString('ascii', at + 4, at + 8);
    if (type === 'tRNS') return null;
    if (type === 'IDAT' || type === 'IEND') break;
    at += 12 + len;
  }
  return 'PNG không có kênh alpha (nền trong): hãy dùng ảnh đã tách nền';
}
function useImage(value, slot, what) {
  if (!value) return value;
  const dir = path.dirname(path.resolve(dataPath));
  const found = (path.isAbsolute(value) ? [value] : [path.resolve(dir, value), path.resolve(ROOT, value)])
    .find(p => fs.existsSync(p) && fs.statSync(p).isFile());
  if (!found) { imageErrors.push(`${what}: không thấy file «${value}»`); return undefined; }
  const problem = pngProblem(found);
  if (problem) { imageErrors.push(`${what}: ${problem} («${value}»)`); return undefined; }
  IMAGES[slot] = found;
  return `/__img/${slot}.png`;
}
data.hero_image = useImage(data.hero_image, 'hero', 'Ảnh mở đầu (hero_image)');
if (data.spec_image) data.spec_image = { ...data.spec_image, src: useImage(data.spec_image.src, 'spec', 'Ảnh mặt trước (spec_image)') };
// ảnh thay card 3D ở cảnh Ra mắt, So sánh, Số liệu lớn, Giờ còn ai dùng (scene_images); ô thiếu thì cảnh giữ card 3D
const SCENE_IMAGE_NAMES = { launch: 'Ảnh cảnh Ra mắt', compare: 'Ảnh cảnh So sánh', big_stat: 'Ảnh cảnh Số liệu lớn', today: 'Ảnh cảnh Giờ còn ai dùng' };
if (data.scene_images && typeof data.scene_images === 'object') {
  const own = {};
  for (const [key, name] of Object.entries(SCENE_IMAGE_NAMES)) {
    if (data.scene_images[key]) own[key] = useImage(data.scene_images[key], `scene_${key}`, `${name} (scene_images.${key})`);
  }
  data.scene_images = own;
}
// logo thương hiệu của series (brand_logo, huy hiệu tròn của Kênh): có file thì hiện ở góc, không có thì video không có logo
if (data.brand_logo) {
  const dir = path.dirname(path.resolve(dataPath)), v = data.brand_logo;
  const f = (path.isAbsolute(v) ? [v] : [path.resolve(dir, v)]).find(p => fs.existsSync(p) && fs.statSync(p).isFile());
  if (f) { IMAGES.brand = f; data.brand_logo = '/__img/brand.png'; } else delete data.brand_logo;
}
if (imageErrors.length) { for (const e of imageErrors) console.error('LỖI ẢNH: ' + e); process.exit(2); }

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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (u === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const img = /^\/__img\/(\w+)\.png$/.exec(u);
  if (img && IMAGES[img[1]]) { res.writeHead(200, { 'content-type': 'image/png' }); fs.createReadStream(IMAGES[img[1]]).pipe(res); return; }
  if (u === '/__data.json') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); return; }
  const lib = u.startsWith('/__styles/') && STYLES_DIR;
  const base = lib ? STYLES_DIR : ROOT;
  const f = path.join(base, path.normalize(lib ? u.slice('/__styles'.length) : u).replace(/^([/\\])+/, ''));
  if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && fs.existsSync(p));
// --gpu (máy render): Chrome vẽ 3D bằng card đồ họa; mặc định vẽ bằng CPU (SwiftShader) như trên VPS.
const GL = flag('gpu')
  ? ['--use-gl=angle', `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'default'}`, '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
  : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...GL, '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: SCALE });
page.on('pageerror', e => console.log('[lỗi trang]', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('[trang]', m.text()); });
const PREVIEW = opt('preview-style', '');
await page.goto(`http://127.0.0.1:${port}/huyen_thoai.html?data=__data.json${PREVIEW ? `&preview_style=${encodeURIComponent(PREVIEW)}` : ''}`);
await page.waitForFunction('window.ready===true', null, { timeout: 120000 });
await page.evaluate('document.fonts.ready');
// Card đồ họa Chrome đang dùng (SwiftShader = CPU), để log máy render cho biết có chạy bằng GPU thật không.
const gpuName = await page.evaluate(`(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g && g.getExtension('WEBGL_debug_renderer_info'); return g ? (x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : 'không có WebGL'; })()`);
console.log('GPU ' + gpuName);
if (flag('gpu') && /swiftshader/i.test(gpuName)) console.log('CẢNH BÁO: đã yêu cầu card đồ họa nhưng Chrome vẫn vẽ bằng CPU');
const scenes = await page.evaluate('window.SCENES');
const TOTAL = await page.evaluate('window.TOTAL');
const pageImageIssues = await page.evaluate('window.IMAGE_ISSUES');
if (pageImageIssues.length) { for (const e of pageImageIssues) console.error('LỖI ẢNH: ' + e); await browser.close(); server.close(); process.exit(2); }
const STYLE = await page.evaluate('window.STYLE'); // kiểu mở đầu, nền, chuyển cảnh đã chọn (data.style hoặc "auto")
const PACK = await page.evaluate('window.PACK'); // phong cách dùng chung đã chọn (data.style_pack), null = khuôn gốc
if (data.style_pack && data.style_pack !== 'classic' && !STYLES_DIR) console.log('CẢNH BÁO: không thấy thư viện tools/video-styles, dựng kiểu gốc');
console.log('TIMELINE ' + JSON.stringify({ total: TOTAL, scenes, voices, style: STYLE }));
console.log(`Thời lượng: ${TOTAL.toFixed(1)}s · ` + scenes.map(s => `${s.key} ${s.dur.toFixed(1)}s`).join(' · '));
console.log(PACK ? `Phong cách: ${PACK.label} (${PACK.name})` : `Kiểu: mở đầu ${STYLE.hook} · nền ${STYLE.bg} · chuyển cảnh ${STYLE.transition}`);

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
    await page.evaluate(`render(${t})`);
    const f = path.join(dir, `still_${String(i).padStart(2, '0')}.jpg`);
    await page.screenshot({ path: f, type: 'jpeg', quality: 85 });
    console.log(`STILL ${t} ${f}`);
  }
}
if (flag('check') || STILLS) await finish(0);

// ---------- 4b. đo tốc độ: N khung rải đều, cùng cách chụp như khi render ----------
const BENCH = +opt('bench', 0);
if (BENCH > 0) {
  const tb = fs.mkdtempSync(path.join(ROOT, '.bench-')); const b0 = Date.now();
  for (let i = 0; i < BENCH; i++) {
    await page.evaluate(`render(${((i + 0.5) * TOTAL / BENCH).toFixed(3)})`);
    await page.screenshot({ path: path.join(tb, 'f.jpg'), type: 'jpeg', quality: 90 });
  }
  const per = (Date.now() - b0) / 1000 / BENCH;
  fs.rmSync(tb, { recursive: true, force: true });
  console.log(`BENCH ${per.toFixed(3)} giây/khung · ${BENCH} khung · 60 giây video ≈ ${(per * 60 * FPS / 60).toFixed(1)} phút`);
  await finish(0);
}

// ---------- 5. render đủ ----------
const OUT = opt('out', path.join(ROOT, 'out', path.basename(dataPath, '.json') + '.mp4'));
fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
const TMP = fs.mkdtempSync(path.join(path.dirname(path.resolve(OUT)), '.ht3d-'));
const AUDIO_ONLY = flag('audio-only');
const N = AUDIO_ONLY ? 0 : Math.round(TOTAL * FPS); const t0 = Date.now();
// Hai khung đầu là ảnh bìa (khung đã hiện đủ chữ và ảnh) thay cho khung đen lúc sáng dần: nơi nào lấy khung đầu làm bìa cũng
// có bìa đúng. Thay chứ không chèn nên tiếng không lệch. Cùng số với COVER và COVER_SHARE của api (template_kinds.cover_second).
const COVER = ['hook', 3.0], COVER_SHARE = 0.7, COVER_FRAMES = 2;
const coverScene = scenes.find(s => s.key === COVER[0]);
const coverAt = coverScene ? coverScene.start + Math.min(COVER[1], coverScene.dur * COVER_SHARE) : 0;
const second = i => i < COVER_FRAMES ? coverAt : i / FPS;
for (let i = 0; i < N; i++) {
  await page.evaluate(`render(${second(i)})`);
  await page.screenshot({ path: path.join(TMP, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
  if (i % 15 === 0 || i === N - 1) console.log(`khung ${i + 1}/${N}`);
}
await browser.close(); server.close();
if (!AUDIO_ONLY) console.log(`Đã dựng hình trong ${((Date.now() - t0) / 1000).toFixed(0)}s (${((Date.now() - t0) / 1000 / Math.max(N, 1)).toFixed(3)} giây/khung)`);

// ---------- 6. tiếng: cues.json + nhạc + giọng, −14 LUFS ----------
const cues = JSON.parse(fs.readFileSync(path.join(ROOT, 'cues.json'), 'utf8'));
const durs = scenes.map(s => s.dur), starts = scenes.map(s => s.start);
const rows = (data.today && data.today.rows) || [];
const ev = [];
// kiểu mở đầu khác "scan" thay tiếng quét ở giây 0 bằng tiếng của kiểu đó; chuyển cảnh khác "scanT" dùng một tiếng chung
// Có phong cách dùng chung thì tiếng mở đầu và tiếng chuyển cảnh lấy từ sfx.json của phong cách đó.
const hookCues = PACK ? [...cues.scenes.hook.filter(c => !(c.name === 'scan' && c.t === 0)), ...(PACK.sfx.hook || [])]
  : STYLE.hook === 'scan' ? cues.scenes.hook
  : [...cues.scenes.hook.filter(c => !(c.name === 'scan' && c.t === 0)), ...(cues.hook_styles[STYLE.hook] || [])];
KEYS.forEach((k, i) => {
  for (const c of (k === 'hook' ? hookCues : cues.scenes[k])) {
    let name = c.name;
    if (name === 'ROW') { if (c.row >= rows.length) continue; name = rows[c.row].ok ? 'ok' : 'no'; }
    if (c.t > durs[i]) continue;
    ev.push([name, starts[i] + c.t, c.gain ?? -6]);
  }
});
cues.transition.forEach((name, i) => ev.push([(PACK && PACK.sfx.transition) || cues.transition_styles[STYLE.transition] || name, starts[i + 1], cues.transition_gain]));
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
  ins.push('-i', voices[k].file); const ms = Math.round((starts[KEYS.indexOf(k)] + LEAD) * 1000);
  fl.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[v${idx}]`); vl.push(`[v${idx}]`); idx++;
}
fl.push(labs.join('') + `amix=inputs=${labs.length}:normalize=0[sfx]`);
let mixIn;
if (vl.length) {
  fl.push(vl.join('') + `amix=inputs=${vl.length}:normalize=0,apad=whole_dur=${TOTAL}[voice]`, '[voice]asplit=2[vk][vm]');
  if (music) { fl.push('[mus][vk]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[musd]'); mixIn = '[musd][sfx][vm]amix=inputs=3:normalize=0[mix]'; }
  else { fl.push('[vk]anullsink'); mixIn = '[sfx][vm]amix=inputs=2:normalize=0[mix]'; }
} else mixIn = music ? '[mus][sfx]amix=inputs=2:normalize=0[mix]' : '[sfx]anull[mix]';
fl.push(mixIn, `[mix]afade=t=out:st=${Math.max(0, TOTAL - 0.7)}:d=0.7,atrim=0:${TOTAL}[out]`);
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
// Phong cách có hạt nhiễu (VHS) tự đặt cách nén: `encode: {tune, crf, maxrate}` trong style.js; không có thì crf 19 như cũ.
function encodeArgs(e) {
  if (!e) return ['-crf', '19'];
  const a = ['-crf', String(e.crf || 19)];
  if (e.tune) a.push('-tune', e.tune);
  if (e.maxrate) a.push('-maxrate', e.maxrate, '-bufsize', e.bufsize || e.maxrate.replace(/\d+/, n => String(2 * n)));
  return a;
}
run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(TMP, 'f%05d.jpg'), '-i', AUDIO,
  '-c:v', 'libx264', '-preset', 'veryfast', ...encodeArgs(PACK && PACK.encode), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.resolve(OUT)]);
fs.rmSync(TMP, { recursive: true, force: true });
console.log('→', path.resolve(OUT));
process.exit(0);
