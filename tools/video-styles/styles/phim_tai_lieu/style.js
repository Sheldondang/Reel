// Phong cách · Phim tài liệu: khung đen trên dưới, card zoom chậm, chữ có chân (Lora), "Chương I, II…", mờ qua đen.
// Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=doc), viết lại.

const SERIF = 'font-family:SSerif,serif';
const CREAM = '#efe6d2', DIM = '#a89f8c', GOLD = '#c9a45c';
const BAR = 92; // chiều cao khung đen trên và dưới (trên trang 540×960)
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const GRAIN_HZ = 12;
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:40px;right:40px;top:${top}px;${css}">${html}</div>`;
const chapter = (s, K, name) => at(BAR + 380, `<div style="${SERIF};font-weight:400;font-size:${K.fitSize(`CHƯƠNG ${ROMAN[s.i] || s.i + 1} · ${name}`, 'SSerif', 400, 15, 380, 12)}px;letter-spacing:4px;white-space:nowrap;color:${GOLD};text-align:center;opacity:${K.prog(s.t, 0.1, 0.6)}">CHƯƠNG ${ROMAN[s.i] || s.i + 1} · ${K.esc(name)}</div>`);
const rule = (top, K, s) => `<div style="position:absolute;left:${270 - 60 * K.easeOut(K.prog(s.t, 0.3, 1.0))}px;width:${120 * K.easeOut(K.prog(s.t, 0.3, 1.0))}px;top:${top}px;height:1px;background:${GOLD}"></div>`;

export default {
  label: 'Phim tài liệu',
  palette: 'own',
  base: '#000',
  fonts: ['400 40px SSerif', '700 40px SSerif'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      bg: K.bake(1080, 1920, (g) => { const r = g.createRadialGradient(540, 700, 80, 540, 800, 1200); r.addColorStop(0, '#2a2118'); r.addColorStop(1, '#060504'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920); }),
      bars: K.bake(1080, 1920, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 1080, BAR * 2); g.fillRect(0, 1920 - BAR * 2, 1080, BAR * 2); }),
      grain: K.noiseFrames(3, 180, 320, 'doc', 60, 200),
      vig: K.vignette(1080, 1920, 0.7, 0.35),
    };
  },
  backdrop(g) { g.drawImage(L.bg, 0, 0); },
  // card zoom chậm suốt cảnh (kiểu máy quay đẩy vào), màu ấm hơi phai
  card(s) {
    const z = 1 + 0.07 * Math.min(1, s.t / Math.max(1, s.dur));
    const y = s.kind === 'stat' || s.kind === 'outro' ? 290 : 300;
    return { x: 270, y, w: 430 * z, filter: 'sepia(.25) saturate(.85) contrast(1.05)' };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return ctx.logo(`top:${BAR + 12}px`) + chapter(s, K, d.kicker) +
        at(BAR + 410, `<div style="${SERIF};font-weight:700;font-style:italic;font-size:${K.fitSize(d.title, 'SSerif', 700, 64, 460)}px;line-height:1.1;color:${CREAM};text-align:center;white-space:nowrap;opacity:${K.prog(t, 0.5, 1.3)}">${K.esc(d.title)}</div>`) +
        rule(BAR + 500, K, s) +
        at(BAR + 518, `<div style="${SERIF};font-weight:400;font-size:${K.fitSize(d.sub, 'SSerif', 400, 24, 460, 14)}px;color:${DIM};text-align:center;white-space:nowrap;letter-spacing:1px;opacity:${K.prog(t, 1.2, 1.9)}">${K.esc(d.sub)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return ctx.logo(`top:${BAR + 12}px`) + chapter(s, K, d.kicker) +
        at(BAR + 405, `<div style="${SERIF};font-weight:700;font-size:96px;line-height:1;color:${CREAM};text-align:center;opacity:${K.prog(t, 0.3, 1.0)}">${K.countUp(d.year, t, 0.3, 1.4, d.year - 12)}</div>`) +
        at(BAR + 520, `<div style="${SERIF};font-weight:400;font-style:italic;font-size:22px;color:${DIM};text-align:center;opacity:${K.prog(t, 1.2, 1.7)}">${K.esc(d.priceLabel)}</div>`) +
        at(BAR + 550, `<div style="${SERIF};font-weight:700;font-size:${K.fitSize(d.price, 'SSerif', 700, 44, 460)}px;color:${GOLD};text-align:center;white-space:nowrap;opacity:${K.prog(t, 1.6, 2.2)}">${K.esc(d.price)}</div>`) +
        at(BAR + 620, `<div style="${SERIF};font-weight:400;font-style:italic;font-size:14px;line-height:1.35;color:${DIM};text-align:center;opacity:${K.prog(t, 2.4, 3.0)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const o = K.prog(t, 0.5 + i * 0.6, 1.0 + i * 0.6), v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;align-items:baseline;gap:12px;padding:7px 0;border-bottom:1px solid rgba(201,164,92,.35);opacity:${o}">
          <span style="${SERIF};font-weight:400;font-style:italic;font-size:${K.fitSize(q.label, 'SSerif', 400, 20, 290, 12)}px;color:${CREAM};flex:1;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span>
          <span style="${SERIF};font-weight:700;font-size:24px;color:${GOLD};white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return ctx.logo(`top:${BAR + 12}px`) + chapter(s, K, d.kicker) + at(BAR + 410, rows) +
        at(BAR + 680, `<div style="${SERIF};font-weight:400;font-size:14px;letter-spacing:2px;color:${DIM};text-align:center;opacity:${K.prog(t, 4.0, 4.6)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, color) => {
        const p = K.easeOut(K.prog(t, st, st + 1.0));
        return `<div style="margin-bottom:18px;opacity:${K.prog(t, st, st + 0.3)}">
          <div style="display:flex;justify-content:space-between;${SERIF};font-size:20px;color:${CREAM}"><span style="font-style:italic;white-space:nowrap">${K.esc(q.name)}</span><span style="font-weight:700;white-space:nowrap">${K.fmt(Math.round(q.value * p), 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:3px;margin-top:8px;background:rgba(255,255,255,.12)"><div style="height:3px;width:${(q.value / mx) * 100 * p}%;background:${color}"></div></div></div>`;
      };
      return ctx.logo(`top:${BAR + 12}px`) + chapter(s, K, d.kicker) +
        at(BAR + 420, side(d.a, 0.5, GOLD) + side(d.b, 1.0, DIM)) +
        at(BAR + 560, `<div style="${SERIF};font-weight:700;font-style:italic;font-size:${K.fitSize(d.verdict, 'SSerif', 700, 30, 460)}px;color:${CREAM};text-align:center;white-space:nowrap;opacity:${K.prog(t, 2.2, 2.8)}">${K.esc(d.verdict)}</div>`) +
        at(BAR + 615, `<div style="${SERIF};font-weight:400;font-style:italic;font-size:14px;line-height:1.35;color:${DIM};text-align:center;opacity:${K.prog(t, 2.8, 3.3)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return ctx.logo(`top:${BAR + 12}px`) + chapter(s, K, d.kicker) +
        at(BAR + 400, `<div style="${SERIF};font-weight:700;font-size:130px;line-height:1;color:${CREAM};text-align:center">${K.countUp(d.value, t, 0.3, 1.6)}</div>`) +
        at(BAR + 545, `<div style="${SERIF};font-weight:400;font-style:italic;font-size:${K.fitSize(d.label, 'SSerif', 400, 28, 460)}px;color:${GOLD};text-align:center;white-space:nowrap;opacity:${K.prog(t, 0.9, 1.4)}">${K.esc(d.label)}</div>`) +
        rule(BAR + 592, K, s) +
        at(BAR + 605, `<div style="${SERIF};font-weight:400;font-size:18px;letter-spacing:2px;color:${CREAM};text-align:center;opacity:${K.prog(t, 1.5, 2.0)}">${K.esc(d.from)} – ${K.esc(d.to)}</div>`) +
        at(BAR + 645, `<div style="${SERIF};font-weight:400;font-style:italic;font-size:14px;line-height:1.35;color:${DIM};text-align:center;opacity:${K.prog(t, 2.0, 2.6)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;align-items:center;justify-content:space-between;padding:5px 0;opacity:${K.prog(t, a, a + 0.4)}">
          <span style="${SERIF};font-style:italic;font-size:${K.fitSize(r.label, 'SSerif', 400, 22, 360, 13)}px;color:${CREAM};white-space:nowrap">${K.esc(r.label)}</span>
          <span data-nocheck style="display:inline-block;width:30px;height:30px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return ctx.logo(`top:${BAR + 12}px`) + chapter(s, K, d.kicker) +
        at(BAR + 405, `<div style="${SERIF};font-weight:700;font-size:${K.fitSize(pct + d.stat.unit, 'SSerif', 700, 64, 460, 24)}px;line-height:1;color:${GOLD};text-align:center;white-space:nowrap">${pct}${K.esc(d.stat.unit)}</div>`) +
        at(BAR + 480, `<div style="${SERIF};font-style:italic;font-size:14px;line-height:1.3;color:${DIM};text-align:center">${K.esc(d.stat.note)}</div>`) +
        at(BAR + 530, rows) +
        at(BAR + 690, `<div style="${SERIF};font-weight:700;font-style:italic;font-size:${K.fitSize(d.verdict, 'SSerif', 700, 28, 460)}px;color:${CREAM};text-align:center;white-space:nowrap;opacity:${K.prog(t, 3.4, 3.9)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const opt = (x, st) => `<span style="display:inline-block;border:1px solid ${GOLD};padding:6px 22px;margin:0 8px;${SERIF};font-size:${K.fitSize(x, 'SSerif', 700, 22, 150, 13)}px;font-weight:700;color:${CREAM};white-space:nowrap;opacity:${K.prog(t, st, st + 0.4)}">${K.esc(x)}</span>`;
      return ctx.logo(`top:${BAR + 12}px`) +
        at(BAR + 395, `<div style="${SERIF};font-weight:700;font-style:italic;font-size:40px;line-height:1.15;color:${CREAM};text-align:center;opacity:${K.prog(t, 0.2, 0.9)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(BAR + 510, `<div style="${SERIF};font-size:${K.fitSize(d.question, 'SSerif', 400, 22, 460, 13)}px;color:${DIM};text-align:center;white-space:nowrap;opacity:${K.prog(t, 0.8, 1.3)}">${K.esc(d.question)}</div>`) +
        at(BAR + 555, `<div style="text-align:center">${opt(d.a, 1.1)}${opt(d.b, 1.4)}</div>`) +
        at(BAR + 625, `<div style="${SERIF};font-style:italic;font-size:14px;color:${DIM};text-align:center;opacity:${K.prog(t, 1.8, 2.3)}">${K.esc(d.note)}</div>`);
    },
  },
  // khung đen và hạt phim ở trên cùng (hạt đổi 12 lần mỗi giây), viền tối
  overlay(g, T) {
    g.globalAlpha = 0.06; g.drawImage(L.grain[Math.floor(T * GRAIN_HZ) % 3], 0, 0, 1080, 1920); g.globalAlpha = 1;
    g.drawImage(L.vig, 0, 0); g.drawImage(L.bars, 0, 0);
  },
  // mờ qua đen: cảnh mới hiện dần từ màn đen trong 0,5 giây
  transition(t, s, ctx, g) {
    if (t >= 0.5) return null;
    g.fillStyle = `rgba(0,0,0,${(1 - ctx.core.easeInOut(t / 0.5)).toFixed(3)})`; g.fillRect(0, BAR * 2, 1080, 1920 - BAR * 4);
    return null;
  },
};
