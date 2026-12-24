// Hằng số và cách chia cảnh của khuôn Đoán giá. api/src/reels_api/doan_gia.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 3.6, end: 4.2 }; // giây của cảnh khi chưa có giọng hoặc giọng ngắn hơn
export const SILENT = { ask: 2.4, choices: 2.8, price: 2.4, after: 1.4 }; // chưa có giọng: mỗi câu của một món chiếm chừng này giây
export const LEAD = 0.3; // giọng vào sau khi cảnh đổi
export const GAP = 0.2; // nghỉ giữa hai câu
export const TAIL = 0.4;
export const COUNT = 2.7; // đếm ngược 3, 2, 1: người xem cần ít nhất 2,5 giây để đoán
export const ROLL = 0.9; // số giá quay chừng này giây rồi dừng, lúc giọng vừa đọc xong "Đáp án …"

/** Đáp án của một món: thứ tự của lựa chọn gần giá thật nhất. */
export const answerOf = (item) => item.choices.reduce((best, c, n) => (Math.abs(c - item.price) < Math.abs(item.choices[best] - item.price) ? n : best), 0);

/** Các cảnh theo thứ tự: hook, g1..gn, end. `voice_seconds` là giây giọng theo khoá. Một món đọc bốn câu: `g1` (giới thiệu),
 * `g1_choices` (ba lựa chọn), rồi đếm ngược không lời, `g1_price` (đáp án và giá, lúc mở giá) và `g1_after` (một câu bình).
 * Câu thứ hai và thứ ba do app tự viết theo số trên màn. Các mốc `choices`, `count`, `reveal` tính từ đầu cảnh. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  const single = (id) => ({ id, d: Math.max(BASE[id], LEAD + (read[id] || 0) + TAIL), voice: { [id]: LEAD } });
  const items = data.items.map((item, n) => {
    const id = `g${n + 1}`, took = (part) => read[part === 'ask' ? id : `${id}_${part}`] || SILENT[part];
    const choices = LEAD + took('ask') + GAP, count = choices + took('choices') + GAP, reveal = count + COUNT, after = reveal + took('price') + GAP;
    return { id, item, answer: answerOf(item), d: after + took('after') + TAIL, choices, spoken: took('choices'), count, reveal, voice: { [id]: LEAD, [`${id}_choices`]: choices, [`${id}_price`]: reveal, [`${id}_after`]: after } };
  });
  return [single('hook'), ...items, single('end')];
}

/** Lựa chọn thứ n hiện ở giây nào của cảnh: rải đều trong lúc đọc ba lựa chọn. */
export const optionAt = (scene, n) => scene.choices + (n * scene.spoken) / 3;

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(scenes) {
  const out = [], add = (name, t, gain) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain });
  let t = 0;
  for (const s of scenes) {
    if (s.id === 'hook') { add('hit', 0.25, -5); add('pop', 1, -10); }
    else if (s.item) {
      add('whoosh', t - 0.1, -14);
      [0, 1, 2].forEach((n) => add('pop', t + optionAt(s, n), -12));
      [0, 1, 2].forEach((n) => add('tock', t + s.count + (n * COUNT) / 3, -9));
      add('roll', t + s.reveal, -13); add('win', t + s.reveal + ROLL, -9); add('cash', t + s.reveal + ROLL, -10);
    } else { add('whoosh', t - 0.1, -12); scenes.filter((x) => x.item).forEach((_, n) => add('pop', t + 0.25 + n * 0.2, -13)); }
    t += s.d;
  }
  return out;
}
