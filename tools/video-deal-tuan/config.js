// Hằng số và cách chia cảnh của khuôn Deal tuần. api/src/reels_api/deal_tuan.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 3.4, item: 5, end: 5.4 }; // giây của cảnh khi chưa có giọng hoặc giọng ngắn hơn
export const LEAD = 0.35; // giọng vào sau khi máy quay tới món
export const GAP = 0.2; // nghỉ giữa câu giới thiệu và câu đọc giá
export const TAIL = 0.45;
export const PRICE_AT = 0.56; // chưa có giọng: tem giá rơi ở phần này của cảnh
export const SLAM = 0.26; // tem giá chạm mặt sau chừng này giây

/** Các cảnh theo thứ tự: hook, i1..in, end. `voice_seconds` là giây giọng theo khoá; món có hai câu: `i1` (giới thiệu) và
 * `i1_price` (đọc giá), tem giá rơi đúng lúc câu thứ hai bắt đầu. `voice` ghi mỗi câu đọc ở giây nào của cảnh. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  const single = (id) => ({ id, d: Math.max(BASE[id], read[id] ? LEAD + read[id] + TAIL : 0), voice: { [id]: LEAD } });
  const items = data.items.map((item, n) => {
    const id = `i${n + 1}`, key = `${id}_price`;
    const second = read[id] ? LEAD + read[id] + GAP : 0;
    const d = Math.max(BASE.item, read[key] ? (second || LEAD) + read[key] + TAIL : 0);
    const price = second || d * PRICE_AT;
    return { id, item, d, price, voice: { [id]: LEAD, [key]: price } };
  });
  return [single('hook'), ...items, single('end')];
}

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(scenes) {
  const out = [], add = (name, t, gain) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain });
  let t = 0;
  for (const s of scenes) {
    if (s.id === 'hook') { add('hit', 0.28, -5); add('hit', 0.62, -3); add('pop', Math.min(2.1, s.d * 0.6), -8); }
    else if (s.item) {
      add('whoosh', t - 0.3, -9); add('pop', t + 0.5, -11);
      s.item.chips.forEach((_, n) => add('pop', t + chipAt(s, n), -14));
      add('hit', t + s.price + SLAM, -4); add('cash', t + s.price + SLAM, -8);
    } else {
      add('whoosh', t - 0.3, -9);
      scenes.filter((x) => x.item).forEach((_, n) => add('tick', t + 0.25 + n * 0.12, -12));
      add('win', t + s.d * 0.42, -8);
    }
    t += s.d;
  }
  return out;
}

/** Nhãn thứ n hiện ở giây nào của cảnh món: rải trong lúc đọc câu giới thiệu, xong trước khi tem giá rơi. */
export const chipAt = (scene, n) => Math.min(0.9 + n * 0.8, scene.price - 0.45 + n * 0.12);
