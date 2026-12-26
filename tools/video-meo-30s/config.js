// Hằng số và cách chia cảnh của khuôn Mẹo 30 giây. api/src/reels_api/meo_30s.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 4, cause: 4, fix: 4.8, result: 5, survey: 4.4 }; // giây của cảnh khi chưa có giọng hoặc giọng ngắn hơn
export const LEAD = 0.3; // giọng vào sau khi cảnh đổi
export const TAIL = 0.35;
export const LIFT = 0.45, HOP = 1.55, DROP = 0.3; // thanh RAM: nhấc lên sau LIFT giây, chuyển khe rồi cắm xuống xong lúc HOP
export const SECOND = 1.05; // thanh thứ hai chậm hơn thanh đầu chừng này giây
export const FLY = 1.25; // từ ngoài bay vào khe
export const KEY_AT = 0.8, TOGGLE_AT = 0.52; // giây bấm phím; công tắc bật ở phần này của cảnh
export const DROP_AT = 0.36; // cảnh mở đầu: số rơi ở phần này của cảnh
export const STAMP_AT = 0.5; // cảnh kết quả: tem đóng ở phần này của cảnh

/** Các cảnh theo thứ tự: hook, c1.., f1.., result, survey; mỗi cảnh một câu đọc cùng tên. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  const scene = (id, base, kind, part) => ({ id, kind, part, d: Math.max(BASE[base], LEAD + (read[id] || 0) + TAIL), voice: { [id]: LEAD } });
  return [
    scene('hook', 'hook', 'hook', data.problem),
    ...data.causes.map((c, n) => scene(`c${n + 1}`, 'cause', 'cause', c)),
    ...data.fixes.map((f, n) => scene(`f${n + 1}`, 'fix', 'fix', f)),
    scene('result', 'result', 'result', data.result),
    scene('survey', 'survey', 'survey', data.survey),
  ];
}

/** Lịch của hai thanh RAM: mỗi cảnh đang ở khe nào, và giây (tính từ đầu video) mỗi thanh cắm xong (null: thanh đó đứng yên).
 * [{scene, from, to, land: [giây thanh A, giây thanh B]}] chỉ gồm các cảnh có đổi khe; thanh B luôn ở khe số lớn hơn. */
export function moves(data, scenes) {
  if (data.stage !== 'khe_ram') return [];
  const out = [];
  let at = null, t = 0;
  for (const s of scenes) {
    const want = s.kind === 'cause' || s.kind === 'fix' ? s.part.slots : null;
    if (want && String([...want].sort()) !== String(at)) {
      const to = [...want].sort((a, b) => a - b);
      // chuyển khe: thanh ở khe lớn đi trước để hai thanh không đi xuyên nhau
      const land = at ? [t + HOP + SECOND, t + HOP].map((sec, i) => (at[i] === to[i] ? null : sec)) : [t + FLY, t + FLY + DROP];
      out.push({ scene: s.id, from: at, to, land });
      at = to;
    }
    t += s.d;
  }
  return out;
}

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(data, scenes) {
  const out = [], add = (name, t, gain) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain });
  let t = 0;
  for (const s of scenes) {
    if (t) add('whoosh', t - 0.12, -13);
    else add('whoosh', 0.05, -10);
    if (s.kind === 'hook' && s.part.from != null && s.part.to != null) add('fall', t + s.d * DROP_AT, -9);
    if (s.kind === 'cause') add('wrong', t + (s.part.slots && s.id === 'c1' ? 1.75 : 0.55), -13);
    if (s.kind === 'fix' && s.part.toggle) { if (s.part.key) add('click', t + KEY_AT, -6); add('ting', t + s.d * TOGGLE_AT, -10); }
    if (s.kind === 'fix' && !s.part.toggle && !s.part.slots) add('ting', t + 0.7, -13);
    if (s.kind === 'result') { add('count', t + 0.4, -14); if (s.part.stamp) { add('snap', t + s.d * STAMP_AT, -5); add('win', t + s.d * STAMP_AT, -10); } }
    if (s.kind === 'survey') { add('click', t + 0.95, -11); add('click', t + 1.13, -11); }
    t += s.d;
  }
  for (const m of moves(data, scenes)) for (const at of m.land.filter((v) => v !== null)) { add('snap', at - 0.02, -4); if (m.from) add('ting', at + 0.05, -13); }
  return out;
}
