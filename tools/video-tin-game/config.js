// Hằng số và cách chia cảnh của khuôn Tin game. api/src/reels_api/tin_game.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 4.6, story: 7, end: 5 }; // giây ít nhất của cảnh
export const LEAD = 0.35; // giọng vào sau khi cảnh đổi
export const GAP = 0.12; // nghỉ giữa hai câu trong cảnh
export const TAIL = 0.45;
export const DATE_SECONDS = 2.4; // câu "Bản tin game ngày …" do app viết, khi chưa có giọng
export const SYLLABLES_PER_SECOND = 4.5; // ước lượng khi chưa có giọng
export const FLOOR = 1530; // không chữ nào thấp hơn: tên trang và chú thích của Reels, TikTok che (reels_render/layout.py)
export const TONES = { canh_bao: '#ff2f3f', tin_vui: '#19c37d', su_kien: '#ffb800', cap_nhat: '#3f7bff' };

const words = (line) => line.voice.split(/\s+/).filter(Boolean).length;

/** Các cảnh theo thứ tự: hook, s1..sn, end. `lines` là [{key, at, d, caption}]; `voice_seconds` là giây giọng theo khoá. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  const scene = (id, base, lines, more = {}) => {
    let at = LEAD;
    const placed = lines.map(({ key, line, d }) => {
      const one = { key, at, d: read[key] ?? d ?? words(line) / SYLLABLES_PER_SECOND, caption: line.caption };
      at += one.d + GAP;
      return one;
    });
    return { id, d: Math.max(base, at - GAP + TAIL), lines: placed, voice: Object.fromEntries(placed.map((l) => [l.key, l.at])), ...more };
  };
  const [, month, day] = data.date.split('-').map(Number);
  const opening = { caption: `Bản tin game ngày ${day} tháng ${month}` };
  return [
    scene('hook', BASE.hook, [{ key: 'hook_date', line: opening, d: DATE_SECONDS }, { key: 'hook', line: data.hook }]),
    ...data.stories.map((story, n) => scene(`s${n + 1}`, BASE.story, story.lines.map((line, i) => ({ key: `s${n + 1}_${i + 1}`, line })), { story, n: n + 1 })),
    scene('end', BASE.end, [{ key: 'end', line: data.end }]),
  ];
}

/** Giây (trong cảnh) hình minh hoạ của tin bắt đầu: lúc đọc câu thứ `graphic.at`, không sớm hơn khi tiêu đề đã vào. */
export function graphicAt(scene) {
  const line = scene.lines[Math.min(scene.story.graphic.at || 1, scene.lines.length) - 1];
  return Math.max(0.8, line.at);
}
export const STEP = 0.55; // các dòng, các mốc của hình hiện cách nhau
export const COUNT = 1.3; // số lớn đếm lên trong chừng này giây

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(scenes) {
  const out = [], add = (name, t, gain) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain });
  let t = 0;
  for (const s of scenes) {
    if (s.id === 'hook') { add('hit', 0.05, -4); add('hit', 0.75, -9); }
    else { add('rise', t - 1.1, -21); add('whoosh', t - 0.4, -11); add('hit', t - 0.06, -7); }
    if (s.story) {
      const g = s.story.graphic, at = t + graphicAt(s);
      if (g.kind === 'number') { add('count', at, -20); add('ting', at + COUNT * 0.75, -13); }
      if (g.kind === 'timeline') g.points.forEach((_, i) => add('pop', at + i * STEP, -11));
      if (g.kind === 'list') g.rows.forEach((r, i) => add(r.mark === 'bad' ? 'alarm' : 'pop', at + i * STEP, r.mark === 'bad' ? -17 : -11));
      if (g.kind === 'note') add('pop', at, -11);
    }
    t += s.d;
  }
  return out;
}
