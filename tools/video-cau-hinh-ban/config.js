// Hằng số và cách chia cảnh của khuôn Cấu hình bẩn. api/src/reels_api/cau_hinh_ban.py giữ cùng các số này (một test so hai bên).
export const BASE = { hook: 2.6, guess: 2.4, part: 2, combo: 1.6, total: 3.2, games: 3.6, ask: 4 }; // giây của cảnh khi chưa có giọng hoặc giọng ngắn hơn
export const LEAD = 0.1; // giọng vào sau khi cảnh đổi; món đã bay vào trước đó
export const TAIL = 0.14;
export const END = 0.7; // cảnh cuối ở lại thêm sau câu đọc

/** Các cảnh theo thứ tự: hook; mỗi món g<n> (đoán, nếu có), p<n>, k<n> (chốt giá cả cụm, nếu có); total, games, ask. */
export function scenesOf(data) {
  const read = data.voice_seconds || {};
  const scene = (id, kind, part, n = -1) => ({ id, kind, part, n, d: +(Math.max(BASE[kind], LEAD + (read[id] || 0) + TAIL) + (kind === 'ask' ? END : 0)).toFixed(3), read: read[id] || 0, voice: { [id]: LEAD } });
  const out = [scene('hook', 'hook', data.hook)];
  data.parts.forEach((p, i) => {
    if (p.guess) out.push(scene(`g${i + 1}`, 'guess', p.guess, i));
    out.push(scene(`p${i + 1}`, 'part', p, i));
    if (p.combo) out.push(scene(`k${i + 1}`, 'combo', p.combo, i));
  });
  out.push(scene('total', 'total', data.total), scene('games', 'games', data.games), scene('ask', 'ask', data.ask));
  let t = 0;
  for (const s of out) { s.t0 = +t.toFixed(3); t += s.d; s.chunks = chunksOf(s, (data.voice_gaps || {})[s.id] || []); }
  return out;
}

/** Phụ đề cách nhau bằng "|": chia giây đọc theo số chữ, rồi kéo mỗi chỗ đổi về nhịp nghỉ gần nhất của giọng thật. */
function chunksOf(s, gaps) {
  const texts = String(s.part.caption || '').split('|').map((x) => x.trim()).filter(Boolean);
  const len = texts.map((x) => x.replace(/\*/g, '').length + 3), all = len.reduce((a, b) => a + b, 0);
  const span = s.read || s.d - LEAD - TAIL - (s.kind === 'ask' ? END : 0);
  let sum = 0, last = 0;
  return texts.map((text, i) => {
    let at = i ? (sum / all) * span : 0;
    sum += len[i];
    if (i) { const near = gaps.filter((g) => g > last + 0.25 && Math.abs(g - at) < 0.7).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]; if (near != null) at = near; }
    last = at;
    return { text, t: +(s.t0 + (i ? LEAD + at : 0)).toFixed(3) };
  });
}

/** Các món thuộc một lần chốt giá: món có giá thì riêng nó; combo thì gom các món chưa có giá trước đó. */
export function bundle(data, n) {
  const out = [n];
  for (let i = n - 1; i >= 0 && data.parts[i].price == null && !data.parts[i].combo; i--) out.unshift(i);
  return out;
}

/** Các lần trừ ví: [{t, k: nghìn đồng, scene}]. Tem giá hiện đúng lúc này. */
export function payments(scenes) {
  const mid = (s) => (s.chunks[1] ? s.chunks[1].t : s.t0 + s.d * 0.45);
  return scenes.filter((s) => (s.kind === 'part' && s.part.price != null) || s.kind === 'combo').map((s) => ({ scene: s.id, t: +(s.kind === 'combo' ? s.t0 + s.d * 0.35 : Math.min(mid(s), s.t0 + s.d * 0.6)).toFixed(3), k: s.part.price }));
}

/** Tiếng động theo mốc cảnh: [{name, t, gain (dB)}]. */
export function cues(data, scenes) {
  const out = [], add = (name, t, gain) => out.push({ name, t: +Math.max(0, t).toFixed(3), gain });
  for (const s of scenes) {
    if (s.t0 && s.kind !== 'ask') add('whoosh', s.t0 - 0.2, -11);
    if (s.kind === 'hook') { add('fall', 0.02, -5); add('snap', 0.5, -7); if (s.chunks[1]) add('snap', s.chunks[1].t, -4); }
    if (s.kind === 'guess') add('wrong', s.t0, -10);
    if (s.kind === 'part' && s.part.guess) { add('fall', s.t0, -6); add('win', s.t0 + 0.05, -9); }
    if (s.kind === 'total') { add('count', s.t0 + 0.3, -12); add('win', stampAt(s), -9); }
    if (s.kind === 'games') rowTimes(s).forEach((t, i) => add(s.part.items[i].ok ? 'click' : 'wrong', t, s.part.items[i].ok ? -8 : -10));
    if (s.kind === 'ask') { add('snap', s.t0 + 0.1, -6); add('click', s.t0 + 0.9, -9); add('click', s.t0 + 1.08, -9); }
  }
  for (const p of payments(scenes)) add('ting', p.t, -8);
  return out;
}
export const stampAt = (s) => (s.chunks[1] ? s.chunks[1].t : s.t0 + s.d * 0.45); // tem "dư tiền"
/** Dòng ✓ hiện lần lượt ở đầu cảnh, dòng ✕ đợi tới cụm phụ đề thứ hai. */
export function rowTimes(s) {
  const no = s.chunks[1] ? s.chunks[1].t : s.t0 + s.d * 0.5;
  let yes = 0, bad = 0;
  return s.part.items.map((g) => +(g.ok ? s.t0 + 0.2 + 0.45 * yes++ : no + 0.45 * bad++).toFixed(3));
}
