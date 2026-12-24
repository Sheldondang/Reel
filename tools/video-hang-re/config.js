// Hằng số và cách chia cảnh của khuôn Hàng rẻ. api/src/reels_api/hang_re.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 4.4, check: 5.4, final: 6, end: 3.6 }; // giây của cảnh khi chưa có giọng hoặc giọng ngắn hơn
export const LEAD = 0.3; // giọng vào sau khi cảnh đổi
export const GAP = 0.2; // nghỉ trước câu thứ hai của cảnh
export const TAIL = 0.4;
export const MARK_AT = { hook: 0.55, check: 0.68 }; // chưa có giọng: giá, dấu hiện ở phần này của cảnh
export const SLAM = 0.22; // giá, dấu đứng yên sau chừng này giây

/** Các cảnh theo thứ tự: hook, c1..cn, final, end. `voice_seconds` là giây giọng theo khoá. Mỗi cảnh trừ `end` có hai câu; câu do app
 * tự viết theo dữ liệu (giá, "Đạt.", "Kết luận, đáng mua.") bắt đầu đúng lúc hình của nó hiện (`mark`), nên lời và dấu không lệch. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  /** Cảnh đọc câu `first` rồi câu `second`; dấu hiện lúc câu thứ hai bắt đầu. */
  const two = (id, base, first, second, part) => {
    const after = read[first] ? LEAD + read[first] + GAP : 0;
    const d = Math.max(base, (after || LEAD) + (read[second] || 0) + TAIL);
    const mark = after || d * part;
    return { id, d, mark, voice: { [first]: LEAD, [second]: mark } };
  };
  const checks = data.checks.map((check, n) => ({ ...two(`c${n + 1}`, BASE.check, `c${n + 1}`, `c${n + 1}_mark`, MARK_AT.check), check }));
  // cảnh kết luận ngược lại: dấu lớn trước, giải thích sau
  const why = read.final_mark ? LEAD + read.final_mark + GAP : 1.8;
  const final = { id: 'final', mark: LEAD, d: Math.max(BASE.final, why + (read.final || 0) + TAIL), voice: { final_mark: LEAD, final: why } };
  const end = { id: 'end', d: Math.max(BASE.end, LEAD + (read.end || 0) + TAIL), voice: { end: LEAD } };
  return [two('hook', BASE.hook, 'hook', 'hook_price', MARK_AT.hook), ...checks, final, end];
}

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(scenes) {
  const out = [], add = (name, t, gain) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain });
  let t = 0;
  for (const s of scenes) {
    if (s.id === 'hook') { add('hit', 0.2, -6); add('hit', t + s.mark + SLAM, -8); add('cash', t + s.mark + SLAM, -8); }
    else if (s.check) { add('scan', t + 0.15, -20); add(s.check.verdict === 'pass' ? 'right' : 'wrong', t + s.mark, -11); }
    else if (s.id === 'final') { add('hit', t + s.mark + SLAM, -4); add('win', t + s.mark + SLAM, -10); }
    else add('pop', t + 0.1, -12);
    t += s.d;
  }
  return out;
}
