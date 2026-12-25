// Số đo và cách chia thời gian của khuôn "Review 3D", dùng chung cho trang (scene.js) và render.mjs. api/src/reels_api/review_3d.py
// giữ cùng các số này (có test so).
export const BASE = { hook: 4, part: 4, end: 6 };
export const LEAD = 0.3, HOOK_LEAD = 0.5, TAIL = 0.25, END_TAIL = 1.2;
// Đáy của mọi chữ: thấp hơn thì tên trang và chú thích của Reels, TikTok che mất (reels_render/layout.py, có test so).
export const FLOOR = 1530;
export const SYLLABLES = 4.5; // âm tiết mỗi giây, để ước tính khi chưa có giọng

/** Các cảnh theo thứ tự: hook, p1…p6, end. */
export const scenesOf = data => [
  { id: 'hook', kind: 'hook', tone: 'neutral', ...data.hook },
  ...(data.parts || []).map((p, i) => ({ id: `p${i + 1}`, kind: 'part', ...p })),
  { id: 'end', kind: 'end', tone: 'neutral', label: 'Kết luận', ...data.end },
];

// Lời đọc và phụ đề chia cụm bằng cùng dấu: "|" đổi hình và đổi phụ đề, "/" chỉ đổi phụ đề. Không dấu nào được đọc.
const syllables = text => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length + 0.4 * (text.match(/[,.!?;:…]/gu) || []).length;
const SNAP = 0.45, SNAP_LONG = 0.75; // kéo mốc về chỗ giọng nói lại sau quãng nghỉ gần đó (nghỉ từ 0,25 giây thì xa hơn)

/** Giây (trong file giọng) mỗi cụm bắt đầu, trừ cụm đầu; `rests` là các quãng nghỉ [bắt đầu, kết thúc]. */
export function marks(line, seconds, rests = []) {
  const parts = line.split(/[|/]/).map(p => p.trim());
  const silent = rests.reduce((n, [a, b]) => n + b - a, 0), total = syllables(parts.join(' ')) || 1, out = [];
  let before = 0, from = 0;
  for (const p of parts.slice(0, -1)) {
    before += syllables(p);
    let guess = (seconds - silent) * before / total;
    for (const [a, b] of rests) if (a <= guess + 0.1) guess += b - a;
    const near = rests.filter(([a, b]) => b > from + 0.2 && b < seconds - 0.15 && Math.abs(b - guess) < (b - a >= 0.25 ? SNAP_LONG : SNAP))
      .map(r => r[1]).sort((a, b) => Math.abs(a - guess) - Math.abs(b - guess))[0];
    from = near ?? Math.max(guess, from + 0.2);
    out.push(from);
  }
  return out;
}

/** Thời gian của một cảnh: phrases = giây mỗi cụm "|" bắt đầu, captions = [giây, chữ]. */
export function timing(scene, seconds, rests) {
  const line = String(scene.voice || ''), read = seconds ?? syllables(line.replace(/[|/]/g, ' ')) / SYLLABLES;
  const lead = scene.kind === 'hook' ? HOOK_LEAD : LEAD, starts = [0, ...marks(line, read, rests)].map(t => t + lead);
  const signs = ['|', ...(line.match(/[|/]/g) || [])], texts = String(scene.caption || '').split(/[|/]/).map(s => s.trim());
  return {
    lead, dur: Math.max(BASE[scene.kind], lead + read + (scene.kind === 'end' ? END_TAIL : TAIL)),
    phrases: starts.filter((_, i) => signs[i] === '|'), captions: starts.map((t, i) => [t, texts[i] || '']),
  };
}

/** Ảnh nào hiện ở cụm nào: `at` (cụm, từ 1) nếu có, không thì lần lượt; các ảnh cùng cụm chia đều cụm đó. */
export function shotTimes(shots, phrases, end) {
  const n = phrases.length, at = [];
  shots.forEach((s, i) => at.push(Math.min(n, Math.max(at[i - 1] || 1, s.at || (shots.length >= n ? Math.floor(i * n / shots.length) + 1 : i + 1)))));
  at[0] = 1;
  return shots.map((_, i) => {
    const same = at.filter(a => a === at[i]).length, rank = at.slice(0, i).filter(a => a === at[i]).length;
    const a = at[i] === 1 ? 0 : phrases[at[i] - 1], next = at.find(x => x > at[i]), b = next ? phrases[next - 1] : end;
    return a + (b - a) * rank / same;
  });
}

/**
 * Ảnh nền trong hay ảnh thường (thành thẻ bo góc, phóng nhẹ nên mất mép). `alpha(x, y)` là độ đục 0–255. Món hình chữ nhật
 * cắt sát chỉ trong suốt ở góc bo, dưới 1% ảnh, nên bốn góc cũng tính.
 */
export function isCutout(alpha, w, h) {
  if ([[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].some(([x, y]) => alpha(x, y) < 20)) return true;
  let clear = 0, n = 0;
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { n++; if (alpha(x, y) < 20) clear++; }
  return clear / n > .01;
}
