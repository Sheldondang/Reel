// Khớp giọng với phụ đề và hình. Lời đọc và phụ đề chia cùng số cụm bằng "|"; "||" trong lời đọc là cụm trùng mốc hình
// (số tụt, đóng dấu). Dấu không được đọc. Mốc cụm = tỉ lệ âm tiết đứng trước trên thời gian có tiếng, cộng các quãng nghỉ
// đã qua, rồi kéo về lúc giọng nói lại sau quãng nghỉ gần đó (như tools/video-rap-pc/sync.mjs).
import { spawnSync } from 'node:child_process';
import { LEAD, MOMENT, SYLLABLES_PER_SECOND } from './config.js';

const SNAP = 0.4, SNAP_LONG = 0.7; // nghỉ dài (từ 0,25 giây, hết câu) thì kéo về từ xa hơn
const PAUSE = /[,.!?;:…]/gu;
const syllables = text => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length + 0.4 * (text.match(PAUSE) || []).length;

/** Các quãng nghỉ [bắt đầu, kết thúc] của một file giọng. */
export function rests(file) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'silencedetect=noise=-32dB:d=0.11', '-f', 'null', '-'], { encoding: 'utf8' });
  return [...(stderr || '').matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map(m => [+m[1] - +m[2], +m[1]]);
}

/** Giây trong file giọng mà mỗi cụm bắt đầu; cụm đầu là 0. */
export function starts(phrases, seconds, found = []) {
  const silent = found.reduce((n, [a, b]) => n + b - a, 0);
  const total = Math.max(phrases.reduce((n, p) => n + syllables(p), 0), 1);
  const out = [0];
  let before = 0;
  for (const p of phrases.slice(0, -1)) {
    before += syllables(p);
    let guess = (seconds - silent) * before / total;
    for (const [a, b] of found) if (a <= guess + 0.1) guess += b - a;
    const last = out[out.length - 1];
    const near = found.filter(([a, b]) => b > last + 0.2 && b < seconds - 0.1 && Math.abs(b - guess) < (b - a >= 0.25 ? SNAP_LONG : SNAP))
      .map(r => r[1]).sort((a, b) => Math.abs(a - guess) - Math.abs(b - guess))[0];
    out.push(near ?? Math.max(guess, last + 0.2));
  }
  return out;
}

/** {seconds, phrases, moment} của một cảnh, tính bằng giây trong cảnh. `seconds` trống: ước tính theo âm tiết. */
export function plan(key, line, seconds, found = []) {
  const marks = [...String(line || '').matchAll(/\|+/g)].map(m => m[0].length);
  const phrases = String(line || '').split(/\|+/).map(p => p.trim());
  const length = seconds ?? phrases.reduce((n, p) => n + syllables(p), 0) / SYLLABLES_PER_SECOND;
  const at = starts(phrases, length, found).map(s => Math.round((LEAD + s) * 1000) / 1000);
  const hit = marks.findIndex(n => n > 1);
  return { seconds: length, phrases: at, moment: Math.max(MOMENT[key] ?? 0, hit < 0 ? 0 : at[hit + 1]) };
}
