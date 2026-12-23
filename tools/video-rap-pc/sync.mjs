// Khớp giọng với cú lắp. Lời đọc đánh dấu "|" ngay trước cụm từ phải trùng một cú lắp ("Cắm khe hai, | rồi khe bốn");
// dấu này không được đọc. Mốc của từng dấu = tỉ lệ âm tiết trước nó trên thời gian có tiếng, cộng các quãng nghỉ đã qua,
// rồi kéo về lúc giọng nói lại sau quãng nghỉ gần đó. Không cần dịch vụ nào trả mốc từng chữ.
import { spawnSync } from 'node:child_process';
import { FASTEST, HITS, LEAD } from './config.js';

const REST = 0.11; // ngắn hơn là chỗ khép âm trong một từ, không phải nghỉ
const SNAP = 0.45, SNAP_LONG = 0.75; // chỉ kéo về quãng nghỉ cách mốc ước tính dưới 0,45 giây; nghỉ dài (từ 0,25 giây, hết câu) thì 0,75
const syllables = text => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length + 0.4 * (text.match(/[,.!?;:…]/gu) || []).length; // âm cuối cụm ngân dài hơn

/** Mốc (giây trong file giọng) của từng dấu "|"; `rests` là các quãng nghỉ [bắt đầu, kết thúc]. */
export function marks(line, seconds, rests = []) {
  const parts = line.split('|').map(p => p.trim());
  const silent = rests.reduce((n, [a, b]) => n + b - a, 0);
  const total = syllables(parts.join(' '));
  const out = [];
  let before = 0, from = 0;
  for (const p of parts.slice(0, -1)) {
    before += syllables(p);
    let guess = (seconds - silent) * before / total;
    for (const [a, b] of rests) if (a <= guess + 0.1) guess += b - a;
    const near = rests.filter(([a, b]) => b > from + 0.2 && b < seconds - 0.15 && Math.abs(b - guess) < (b - a >= 0.25 ? SNAP_LONG : SNAP)).map(r => r[1]).sort((a, b) => Math.abs(a - guess) - Math.abs(b - guess))[0];
    from = near ?? Math.max(guess, from + 0.2);
    out.push(from);
  }
  return out;
}

/** Các quãng nghỉ của một file giọng. */
export function rests(file) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=-32dB:d=${REST}`, '-f', 'null', '-'], { encoding: 'utf8' });
  return [...(stderr || '').matchAll(/silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g)].map(m => [+m[1] - +m[2], +m[1]]);
}

/** {lead, seconds, cues, phrases} của một cảnh: giọng vào trễ hơn khi cú lắp đầu cần thời gian bay tới. */
export function plan(key, line, seconds, found = []) {
  const at = marks(line || '', seconds, found), hits = HITS[key] || [];
  if (!at.length || at.length !== hits.length) return { lead: LEAD, seconds, cues: [], phrases: null };
  const lead = Math.max(LEAD, ...hits.map((b, i) => b / FASTEST - at[i]));
  const round = x => Math.round(x * 1000) / 1000;
  return { lead: round(lead), seconds, cues: hits.map((b, i) => [b, round(lead + at[i])]), phrases: [round(lead), ...at.map(a => round(lead + a))] };
}
