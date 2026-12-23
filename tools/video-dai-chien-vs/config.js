// Hằng số và cách chia cảnh của khuôn Đại chiến VS. api/src/reels_api/dai_chien_vs.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 3.6, turn: 4.4, end: 4.8 }; // giây của cảnh khi dữ liệu không ghi "seconds"
export const LEAD = 0.15, TAIL = 0.25; // cảnh dài ít nhất bằng giọng + 0,4 giây
export const HEADROOM = 1.3; // thanh dài nhất chiếm 1/1,3 chiều rộng, chừa chỗ cho con số
export const BPM = 124;

/** Các cảnh theo thứ tự: hook, t1..tn (lượt khịa), end; `voice_seconds` (giây giọng từng cảnh) kéo dài cảnh. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  const d = (id, kind, s) => Math.max(s.seconds || BASE[kind], read[id] ? LEAD + read[id] + TAIL : 0);
  const board = (id, s) => ({ id, side: 'N', d: d(id, id, s), lines: [s.line1, s.line2] });
  const turns = data.turns.map((s, i) => ({
    id: `t${i + 1}`, side: s.side.toUpperCase(), d: d(`t${i + 1}`, 'turn', s), claim: [s.line1, s.line2],
    src: s.source, badge: [s.badge1, s.badge2],
    bars: s.bars.map(b => ({ l: b.label, a: b.a, b: b.b, u: b.unit, m: b.max || Math.max(b.a, b.b, 0.001) * HEADROOM, dec: b.decimals || 0, seg: b.style === 'o', low_wins: b.low_wins })),
  }));
  return [board('hook', data.hook), ...turns, board('end', data.end)];
}

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(scenes) {
  const out = [], db = g => +(20 * Math.log10(g * 0.8)).toFixed(1), add = (name, t, g) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain: db(g) });
  let t = 0;
  for (const s of scenes) {
    if (s.id === 'hook') {
      add('whoosh', 0, 0.6); add('boom', 0.30, 1); add('zap', 0.30, 0.6); add('boom', 1.55, 0.95); add('zap', 1.55, 0.5); add('whoosh_long', t + s.d - 0.85, 0.6);
    } else {
      add('whoosh', t - 0.12, 0.55); add('boom', t + 0.13, 0.75); add('zap', t + 0.13, 0.4);
      if (s.bars) { add('count', t + 0.62, 0.16); add(s.side === 'A' ? 'ding_a' : 'ding_b', t + 1.17, 0.32); add('clap', t + 1.17, 0.3); }
      if (s.id === 'end') { add('boom', t + 0.72, 0.8); for (let q = 1; q * 1.15 < s.d - 0.4; q++) { add('kick', t + q * 1.15, 0.9); add('zap', t + q * 1.15, 0.3); } }
    }
    t += s.d;
  }
  return out;
}
