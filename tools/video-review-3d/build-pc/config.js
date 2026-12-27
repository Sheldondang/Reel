// Mốc thời gian của kiểu hình "3D" cho tập Săn sale Build PC. Dữ liệu là `Episode` của khuôn Săn Sale (remotion/sansale/src/episodes.ts),
// nên độ dài từng cảnh phải bằng `layout` ở đó và `timeline` của api/src/reels_api/sansale_voice.py (có test so).
export const FPS = 30;
// Đáy của mọi chữ: thấp hơn thì tên trang và chú thích của Reels, TikTok che mất (reels_render/layout.py, có test so).
export const FLOOR = 1530;
export const FRAMES = { intro1: 90, intro2: 96, intro3: 108, intro: 90, hook: 77, product: 103, price: 120, feature: 96, featureLong: 120, fit: 90, outro: 150 };
/** Tám ô của bộ máy: mã ô → chữ trên bảng, chữ ngắn trên dải. */
export const SLOTS = { MAINBOARD: ['MAIN', 'MAIN'], CPU: ['CPU', 'CPU'], RAM: ['RAM', 'RAM'], SSD: ['SSD', 'SSD'], CASE: ['VỎ CASE', 'CASE'], GPU: ['VGA', 'VGA'], PSU: ['NGUỒN', 'PSU'], COOLER: ['TẢN NHIỆT', 'TẢN'] };
const words = text => String(text || '').trim().split(/\s+/).filter(Boolean);

/** Các cảnh theo thứ tự, tính bằng giây: {id, kind, t, dur, caption, ...}. `clip` là câu đọc của cảnh (voiceClips), không có thì null. */
export function scenesOf(ep) {
  const T = ep.timing, out = [], cap = ep.captions || [];
  const add = (id, kind, frames, more = {}) => out.push({ id, kind, frames, ...more });
  if (ep.intro?.on && ep.tap === 1) (ep.intro.variant === 'short' ? ['intro'] : ['intro1', 'intro2', 'intro3']).forEach((k, i) => add(k, 'intro', T?.intro?.[i] ?? FRAMES[k], { caption: ep.intro.captions?.[k], beat: i }));
  add('hook', 'hook', T?.hook ?? FRAMES.hook, { caption: cap[0] });
  add('product', 'product', T?.product ?? FRAMES.product, { caption: cap[1] });
  add('price', 'price', T?.price ?? FRAMES.price, { caption: cap[2] });
  const features = (ep.features || []).slice(0, 5);
  features.forEach((f, i) => add(`f${i + 1}`, 'feature', T?.extras?.[i] ?? (f.star || words(f.caption).length > 12 ? FRAMES.featureLong : FRAMES.feature), { caption: f.caption, feature: f }));
  if (ep.fit?.tags?.length) add('fit', 'fit', T?.extras?.[features.length] ?? FRAMES.fit, { caption: ep.fit.caption });
  add('outro', 'outro', T?.outro ?? FRAMES.outro, { caption: cap[3] });
  let at = 0;
  return out.map((s, i) => {
    const t = at / FPS; at += s.frames;
    return { ...s, i, t, dur: s.frames / FPS, clip: (ep.voiceClips || []).find(c => c.key === s.id) || null };
  });
}

/** Giây (trong cảnh) mỗi từ phụ đề được đọc tới; không có giọng thì chia đều trong 80% cảnh. */
export function wordTimes(scene) {
  const list = words(scene.caption), c = scene.clip;
  if (c?.times?.length === list.length) return list.map((w, i) => [w, c.from / FPS - scene.t + c.times[i][0]]);
  return list.map((w, i) => [w, 0.15 + (scene.dur * 0.8 * i) / Math.max(1, list.length)]);
}

const LINE = 26; // ký tự trên một cụm phụ đề: rộng khoảng 700 px, tránh cột nút bên phải của Reels, TikTok
/** Phụ đề thành từng cụm [giây, chữ], ngắt ở dấu câu hoặc khi đủ dài. */
export function phrases(scene) {
  const out = []; let text = '', from = 0;
  for (const [w, t] of wordTimes(scene)) {
    if (text && (text.length + w.length + 1 > LINE || /[,.!?:;]$/.test(text))) { out.push([from, text]); text = ''; }
    if (!text) from = t;
    text = text ? `${text} ${w}` : w;
  }
  if (text) out.push([from, text]);
  return out.map(([t, x]) => [t, x.replace(/[,.;:]$/, '')]);
}

/** Lúc giá mới bắt đầu chạy trong cảnh Giá: khi lời đọc tới chữ "deal", "còn" hoặc tới con số giá, không thì 38% cảnh. */
export function dealAt(scene, price) {
  const digits = String(price), found = wordTimes(scene).find(([w], i) => (i > 0 && /^(deal|còn)/i.test(w)) || w.replace(/\D/g, '') === digits);
  return Math.min(found ? found[1] : scene.dur * 0.38, Math.max(0.9, scene.dur - 1.9));
}

/** Tám ô theo thứ tự các tập: món đã săn, món tập này, món tập sau, rồi phần còn lại. */
export function board(ep) {
  const owned = ep.owned || [], label = k => SLOTS[k]?.[0] ?? k, seen = new Set([...owned.map(o => o.slot), ep.slot]);
  const plain = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/Đ/g, 'D').trim();
  const names = { MAINBOARD: ['MAIN', 'MAINBOARD'], GPU: ['GPU', 'VGA', 'CARD'], PSU: ['PSU', 'NGUON'], COOLER: ['COOLER', 'TAN', 'TAN NHIET'], CASE: ['CASE', 'VO CASE', 'VO MAY'] };
  const isNext = k => (names[k] || [k]).includes(plain(ep.next));
  const rest = Object.keys(SLOTS).filter(k => !seen.has(k)).sort((a, b) => isNext(b) - isNext(a));
  const before = owned.reduce((n, o) => n + (o.price || 0), 0);
  const slots = [...owned.map(o => ({ slot: label(o.slot), short: SLOTS[o.slot]?.[1] ?? o.slot, name: o.name, state: 'done' })),
    { slot: label(ep.slot), short: SLOTS[ep.slot]?.[1] ?? ep.slot, name: ep.shortName, state: 'now' },
    ...rest.map((k, i) => ({ slot: label(k), short: SLOTS[k][1], name: '', state: i === 0 && isNext(k) ? 'next' : 'later' }))];
  return { slots: slots.slice(0, 8), step: owned.length, before, after: before + ep.dealPrice };
}
