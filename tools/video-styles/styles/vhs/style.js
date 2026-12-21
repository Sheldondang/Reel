// Phong cách 1 · VHS hoài niệm: màu cũ, nhiễu, sọc băng, ▶ PLAY / ● REC, năm và đồng hồ chạy, chữ máy lệch màu,
// chuyển cảnh giật băng. Ý tưởng theo demo đã duyệt (tham-khao/phong-cach/demo_vhs_tapchi.html?style=vhs), viết lại.
// Toạ độ chữ theo trang 540×960; canvas nền và lớp phủ 1080×1920.

const CREAM = '#fff6e6', AMBER = '#ffcf7a', RED = '#ff3b3b', GREEN = '#7dff9a';
const MONO = "font-family:SMono,monospace;font-weight:700";
// chữ lệch màu đỏ/xanh như băng từ: bóng chữ tĩnh, không đổi theo khung
const RGB = (off = 3) => `text-shadow:${-off}px 0 rgba(255,40,60,.75),${off}px 0 rgba(40,220,255,.75)`;
let L = null; // lớp vẽ sẵn

const at = (top, html, extra = '') => `<div style="position:absolute;left:0;right:0;top:${top}px;text-align:center;${extra}">${html}</div>`;

function osd(s, ctx) {
  const K = ctx.core, sec = Math.floor(s.T);
  const clock = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  const rec = Math.floor(s.T * 1.6) % 2 === 0;
  return ctx.logo() +
    `<div style="position:absolute;left:22px;top:30px;${MONO};font-size:26px;color:${CREAM}"><span style="display:inline-block;width:0;height:0;border-left:16px solid ${CREAM};border-top:10px solid transparent;border-bottom:10px solid transparent;margin-right:8px"></span>PLAY</div>` +
    `<div style="position:absolute;left:180px;top:30px;${MONO};font-size:26px;color:${CREAM}"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:6px;background:${rec ? RED : 'transparent'}"></span>REC</div>` +
    `<div style="position:absolute;left:22px;top:66px;${MONO};font-size:18px;color:${AMBER}">${K.esc(ctx.meta.year)} · ${clock}</div>` +
    `<div style="position:absolute;left:22px;top:900px;${MONO};font-size:18px;color:${CREAM}">SP · ${K.esc(ctx.meta.series)}</div>`;
}
const kicker = (text) => at(112, `<span style="${MONO};font-size:22px;color:${AMBER};border:2px solid ${AMBER};padding:3px 12px">${text}</span>`);
const cursor = (s) => (Math.floor(s.T * 2) % 2 ? `<span style="display:inline-block;width:14px;height:5px;background:${CREAM};margin-left:4px"></span>` : '');

const GRAIN_HZ = 12; // hạt và rung đổi 12 lần mỗi giây, như băng chiếu chậm, không phải mỗi khung
export default {
  label: 'VHS hoài niệm',
  palette: 'own',
  base: '#0d0806',
  fonts: ['700 40px SMono'],
  // hạt nhiễu khó nén: nén giữ hạt, chặn bitrate để 60 giây khoảng 15–20 MB
  encode: { tune: 'grain', crf: 26, maxrate: '2200k' },
  setup(ctx) {
    const K = ctx.core;
    L = {
      bg: K.bake(1080, 1920, (g) => { const r = g.createRadialGradient(540, 860, 100, 540, 960, 1250); r.addColorStop(0, '#3a2a1f'); r.addColorStop(1, '#0d0806'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920); }),
      scan: K.scanlines(1080, 1920, 6, 3, 0.26),
      noise: K.noiseFrames(4, 180, 320, 'vhs'), // hạt thô: phóng 6 lần, mịn mép khi phóng
      vig: K.vignette(1080, 1920, 0.65, 0.42),
    };
  },
  backdrop(g, T) {
    g.drawImage(L.bg, 0, 0);
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 1660 + Math.sin(T * 2) * 30, 1080, 26); // vệt dò băng ở đáy
  },
  // card trong màu băng cũ, rung nhẹ theo dò băng
  card(s, ctx) {
    const K = ctx.core, wob = Math.sin(s.T * 9) * 1.5 + (K.noiseAt(Math.floor(s.T * GRAIN_HZ), 'wob') - 0.5) * 2;
    const filter = 'sepia(.35) saturate(.7) contrast(1.15) brightness(.95)';
    const boxes = { hook: [270, 400, 400], price: [270, 300, 330], specs: [270, 320, 380], compare: [270, 330, 360], stat: [270, 420, 360], list: [270, 300, 320], outro: [270, 420, 360] };
    const [x, y, w] = boxes[s.kind];
    const opacity = s.kind === 'stat' ? 0.3 : s.kind === 'hook' ? K.easeOut(K.prog(s.t, 0.15, 0.9)) : 1;
    return { x: x + wob, y: y - (s.kind === 'hook' ? (1 - opacity) * 30 : 0), w, filter, opacity };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t, off = 3 + 6 * (1 - K.prog(t, 0.9, 1.4));
      return osd(s, ctx) + kicker(K.esc(d.kicker)) +
        at(620, `<div style="${MONO};font-size:${K.fitSize(d.title.toUpperCase(), 'SMono', 700, 84, 490)}px;line-height:1;color:${CREAM};${RGB(off.toFixed(1))};opacity:${K.prog(t, 0.8, 1.0)}">${K.esc(d.title)}</div>`) +
        at(726, `<div style="${MONO};font-size:28px;color:${AMBER}">${K.esc(K.typed(d.sub, t, 1.3, 14))}${cursor(s)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return osd(s, ctx) + kicker(K.esc(d.kicker)) +
        at(480, `<div style="${MONO};font-size:24px;color:${AMBER};opacity:${K.prog(t, 0.1, 0.3)}">${K.esc(d.yearLabel.toUpperCase())}</div>`) +
        at(516, `<div style="${MONO};font-size:120px;line-height:1;color:${CREAM};${RGB(3)}">${K.countUp(d.year, t, 0.2, 1.1, d.year - 6)}</div>`) +
        at(660, `<div style="${MONO};font-size:24px;color:${AMBER}">${K.esc(K.typed(d.priceLabel.toUpperCase() + ':', t, 1.2, 18))}</div>`) +
        at(694, `<div style="${MONO};font-size:60px;color:${CREAM};${RGB(2)};opacity:${K.prog(t, 2.0, 2.15)}">${K.esc(d.price)}</div>`) +
        at(790, `<div style="${MONO};font-size:15px;color:${AMBER};opacity:${K.prog(t, 2.6, 2.9)};padding:0 30px">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.4 + i * 0.6, shown = K.typed('> ' + q.label, t, a, 30);
        if (!shown) return;
        const v = typeof q.value === 'number' ? K.fmt(K.countUp(q.value, t, a + 0.3, a + 1.0), 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:14px;color:${i % 2 ? CREAM : AMBER}">
          <span style="max-width:300px;white-space:nowrap;overflow:hidden;font-size:${K.fitSize('> ' + q.label, 'SMono', 700, 22, 300, 13)}px">${K.esc(shown)}</span><span style="flex:1;border-bottom:3px dotted currentColor;margin-bottom:7px;min-width:20px"></span>
          <span style="white-space:nowrap;opacity:${K.prog(t, a + 0.3, a + 0.4)}">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return osd(s, ctx) + kicker(K.esc(d.kicker)) +
        `<div style="position:absolute;left:34px;right:34px;top:540px;${MONO};font-size:22px">${rows}</div>` +
        at(880, `<div style="${MONO};font-size:16px;color:${AMBER};opacity:${K.prog(t, 4.6, 5.0)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value);
      const bar = (side, st, color) => {
        const p = K.easeOut(K.prog(t, st, st + 0.9)), cells = Math.round(16 * (side.value / mx) * p);
        return `<div style="margin-bottom:22px;opacity:${K.prog(t, st, st + 0.2)}"><div style="font-size:24px;color:${CREAM}">${K.esc(side.name)}</div>
          <div style="display:flex;align-items:center;gap:10px;margin-top:6px"><span style="display:flex;gap:3px">${Array.from({ length: 16 }, (_, k) => `<span style="width:11px;height:26px;background:${color};opacity:${k < cells ? 1 : 0.18}"></span>`).join('')}</span>
          <span style="font-size:24px;color:${color}">${K.fmt(Math.round(side.value * p), 0, K.isYear(side.value, d.unit))} ${K.esc(d.unit)}</span></div></div>`;
      };
      return osd(s, ctx) + kicker(K.esc(d.kicker)) +
        `<div style="position:absolute;left:40px;right:30px;top:540px;${MONO}">${bar(d.a, 0.6, AMBER)}${bar(d.b, 1.1, '#a89a86')}</div>` +
        at(790, `<div style="${MONO};font-size:30px;color:${CREAM};${RGB(2)};opacity:${K.prog(t, 2.4, 2.5)}">${K.esc(K.typed(d.verdict, t, 2.4, 20))}</div>`) +
        at(850, `<div style="${MONO};font-size:15px;color:${AMBER};opacity:${K.prog(t, 3.0, 3.3)};padding:0 30px">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t, k = K.prog(t, 0.3, 1.6);
      return osd(s, ctx) + kicker(K.esc(d.kicker)) +
        at(280, `<div style="${MONO};font-size:200px;line-height:1;color:${CREAM};${RGB((3 + 6 * (1 - k)).toFixed(1))}">${K.countUp(d.value, t, 0.3, 1.6)}</div>`) +
        at(500, `<div style="${MONO};font-size:36px;color:${CREAM};opacity:${K.prog(t, 0.8, 1.0)}">${K.esc(d.label)}</div>`) +
        at(570, `<div style="${MONO};font-size:24px;color:${AMBER};opacity:${K.prog(t, 1.0, 1.2)}">${K.esc(d.from)}  >>  ${K.esc(d.to)}</div>`) +
        at(740, `<div style="${MONO};font-size:16px;color:${AMBER};opacity:${K.prog(t, 2.4, 2.7)};padding:0 30px">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6, shown = K.typed('> ' + r.label, t, a, 30);
        if (!shown) return;
        rows += `<div style="display:flex;align-items:flex-end;gap:8px;margin-bottom:16px;color:${CREAM}"><span>${K.esc(shown)}</span>
          <span style="flex:1;border-bottom:3px dotted currentColor;margin-bottom:7px"></span>
          <span style="color:${r.ok ? GREEN : RED};opacity:${K.prog(t, a + 0.3, a + 0.35)}">${r.ok ? '[OK]' : '[X]'}</span></div>`;
      });
      return osd(s, ctx) + kicker(K.esc(d.kicker)) +
        at(470, `<div style="${MONO};font-size:60px;color:${CREAM};${RGB(2)};opacity:${K.prog(t, 0.2, 0.4)}">${pct}${K.esc(d.stat.unit)}</div>`) +
        at(546, `<div style="${MONO};font-size:15px;color:${AMBER};padding:0 30px">${K.esc(d.stat.note)}</div>`) +
        `<div style="position:absolute;left:50px;right:50px;top:620px;${MONO};font-size:28px">${rows}</div>` +
        at(850, `<div style="${MONO};font-size:30px;color:${AMBER};opacity:${K.prog(t, 3.5, 3.6)}">${K.esc(K.typed(d.verdict, t, 3.5, 20))}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t, sel = Math.floor(s.T * 2) % 2 === 0;
      const opt = (txt, on, st) => `<div style="${MONO};font-size:30px;color:${on ? '#111' : CREAM};background:${on ? AMBER : 'transparent'};border:3px solid ${AMBER};padding:6px 20px;opacity:${K.prog(t, st, st + 0.15)}">${K.esc(txt)}</div>`;
      return osd(s, ctx) +
        at(120, `<div style="${MONO};font-size:50px;line-height:1.1;color:${CREAM};${RGB(3)};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(660, `<div style="${MONO};font-size:30px;color:${AMBER};opacity:${K.prog(t, 0.6, 0.9)}">${K.esc(K.typed(d.question, t, 0.6, 20))}</div>`) +
        at(720, `<div style="display:flex;justify-content:center;gap:24px">${opt(d.a, sel, 1.0)}${opt(d.b, !sel, 1.3)}</div>`) +
        at(800, `<div style="${MONO};font-size:15px;color:${AMBER};opacity:${K.prog(t, 2.0, 2.3)};padding:0 30px">${K.esc(d.note)}</div>`);
    },
  },
  // sọc quét, nhiễu (4 khung dựng sẵn, lặp), viền tối; vệt sáng lướt gần mỗi lần chuyển cảnh
  overlay(g, T) {
    g.drawImage(L.scan, 0, 0);
    g.globalAlpha = 0.08; g.drawImage(L.noise[Math.floor(T * GRAIN_HZ) % 4], 0, 0, 1080, 1920); g.globalAlpha = 1;
    g.drawImage(L.vig, 0, 0);
  },
  // giật băng 0,3 giây đầu cảnh mới: dải nhiễu trắng, sân khấu lệch ngang, sáng chói rồi dịu
  transition(t, s, ctx, g) {
    if (t >= 0.3) return null;
    const K = ctx.core, p = 1 - t / 0.3, seed = Math.floor(s.T * 30);
    for (let k = 0; k < 7; k++) {
      const y = K.noiseAt(k, seed) * 1920, h = 30 + K.noiseAt(k + 9, seed) * 140;
      g.globalAlpha = 0.25 + 0.5 * p; g.drawImage(L.noise[(seed + k) % 4], 0, y / 6, 180, h / 6, 0, y, 1080, h);
    }
    g.globalAlpha = 1;
    return { stage: { transform: `translateX(${((K.noiseAt(seed, 'dx') - 0.5) * 40 * p).toFixed(1)}px)`, filter: `brightness(${(1 + 0.6 * p).toFixed(2)}) saturate(${(1 - 0.5 * p).toFixed(2)})` } };
  },
};
