// Makes web/public/previews/series/<code>.webp from posters.json. From remotion/: node sansale/previews/make.mjs [code ...]
// Needs `npm ci` here, cwebp or ffmpeg with libwebp, and Chrome (CHROME_PATH, else the one Remotion downloads).
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REMOTION = path.resolve(HERE, '../..');
const REPO = path.resolve(REMOTION, '..');
const OUT = path.join(REPO, 'web/public/previews/series');
const posters = JSON.parse(fs.readFileSync(path.join(HERE, 'posters.json'), 'utf8'));
const wanted = process.argv.slice(2);

// The scenes read their pictures from one public folder: the template's own files plus the Ráp PC cut-outs.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'series-posters-'));
const pub = path.join(tmp, 'public');
fs.cpSync(path.join(REMOTION, 'sansale/public'), pub, {recursive: true});
const parts = path.join(REPO, 'tools/video-rap-pc/parts');
for (const part of fs.readdirSync(parts, {withFileTypes: true})) {
  if (!part.isDirectory()) continue;
  for (const file of fs.readdirSync(path.join(parts, part.name))) if (file.endsWith('.webp')) fs.copyFileSync(path.join(parts, part.name, file), path.join(pub, file));
}

fs.mkdirSync(OUT, {recursive: true});
const chrome = process.env.CHROME_PATH ? [`--browser-executable=${process.env.CHROME_PATH}`] : [];
try {
  const bundle = path.join(tmp, 'bundle');
  const cli = path.join(REMOTION, 'node_modules/@remotion/cli/remotion-cli.js');
  execFileSync(process.execPath, [cli, 'bundle', 'sansale/previews/index.tsx', `--public-dir=${pub}`, `--out-dir=${bundle}`, '--log=error'], {cwd: REMOTION, stdio: 'inherit'});
  for (const [code, props] of Object.entries(posters)) {
    if (wanted.length && !wanted.includes(code)) continue;
    const propsFile = path.join(tmp, `${code}.json`), png = path.join(tmp, `${code}.png`);
    fs.writeFileSync(propsFile, JSON.stringify(props));
    execFileSync(process.execPath, [cli, 'still', bundle, 'Poster', png, `--props=${propsFile}`, '--log=error', ...chrome], {cwd: REMOTION, stdio: 'inherit'});
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', 'scale=540:960:flags=lanczos', '-c:v', 'libwebp', '-quality', '82', path.join(OUT, `${code}.webp`)]);
    console.log(code);
  }
} finally {
  fs.rmSync(tmp, {recursive: true, force: true});
}
