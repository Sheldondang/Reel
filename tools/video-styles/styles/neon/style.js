// Phong cách · Neon game thủ: nền tím đêm, sàn lưới phối cảnh chạy, quầng sáng sau card, chữ neon phát sáng có nhấp
// nháy, chuyển cảnh lệch màu. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=neon), viết lại.

const TITLE = 'font-family:TBungee;font-weight:700';
const BODY = 'font-family:TChakra;font-weight:700';
const PINK = '#ff3df2', CYAN = '#3df8ff', VIOLET = '#9d5cff', WHITE = '#fdf6ff';
const STEP_HZ = 12; // sàn lưới và nhấp nháy đổi 12 lần mỗi giây
let L = null;

const glow = (c, k = 1) => `text-shadow:0 0 ${4 * k}px #fff,0 0 ${10 * k}px ${c},0 0 ${22 * k}px ${c}`;
const at = (top, html, css = '') => `<div style="position:absolute;left:30px;right:30px;top:${top}px;${css}">${html}</div>`;
// nhấp nháy neon: hầu hết thời gian sáng, thỉnh thoảng chớp tắt (cố định theo thời gian)
const flick = (K, T, salt) => { const k = Math.floor(T * STEP_HZ); return K.noiseAt(k, salt) < 0.06 ? 0.35 : 1; };

export default {
  label: 'Neon game thủ',
  palette: 'own',
  base: '#0a0014',
  fonts: ['700 40px TBungee', '700 40px TChakra'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      sky: K.bake(1080, 1920, (g) => {
        const r = g.createLinearGradient(0, 0, 0, 1920); r.addColorStop(0, '#0a0014'); r.addColorStop(0.55, '#1c0438'); r.addColorStop(0.62, '#3a0a5c'); r.addColorStop(1, '#0a0014'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920);
        const h = g.createRadialGradient(540, 600, 20, 540, 600, 520); h.addColorStop(0, 'rgba(61,248,255,.35)'); h.addColorStop(0.5, 'rgba(157,92,255,.18)'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, 1080, 1920);
      }),
    };
  },
  // sàn lưới phối cảnh: đường ngang chạy về phía người xem theo bước
  backdrop(g, T) {
    g.drawImage(L.sky, 0, 0);
    const horizon = 1180, off = (Math.floor(T * STEP_HZ) / STEP_HZ * 0.8) % 1;
    g.strokeStyle = 'rgba(255,61,242,.55)'; g.lineWidth = 3;
    for (let k = 0; k < 14; k++) { const z = (k + off) / 14, y = horizon + (1920 - horizon) * z * z; g.beginPath(); g.moveTo(0, y); g.lineTo(1080, y); g.stroke(); }
    for (let k = -10; k <= 10; k++) { g.beginPath(); g.moveTo(540 + k * 30, horizon); g.lineTo(540 + k * 260, 1920); g.stroke(); }
  },
  card(s) {
    if (s.kind === 'stat' || s.kind === 'outro') return { x: 270, y: 280, w: 330, filter: 'saturate(1.3)' };
    return { x: 270, y: 290, w: 410, filter: 'saturate(1.3)' };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t, f = flick(K, s.T, 'h');
      return top(ctx) +
        at(430, `<div style="${TITLE};font-size:${K.fitSize(d.title.toUpperCase(), 'TBungee', 700, 60, 470)}px;line-height:1.1;color:${WHITE};text-align:center;white-space:nowrap;${glow(CYAN, 1.2)};opacity:${f * K.prog(t, 0.4, 0.6)}">${K.esc(d.title)}</div>`) +
        at(515, `<div style="${BODY};font-size:${K.fitSize(d.sub.toUpperCase(), 'TChakra', 700, 28, 470, 13)}px;color:${PINK};text-align:center;white-space:nowrap;${glow(PINK, 0.8)};opacity:${K.prog(t, 1.0, 1.3)}">${K.esc(d.sub)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return top(ctx) + at(430, `<div style="${BODY};font-size:22px;color:${CYAN};text-align:center;${glow(CYAN, 0.6)}">${K.esc(d.kicker)}</div>`) +
        at(465, `<div style="${TITLE};font-size:90px;line-height:1;color:${WHITE};text-align:center;${glow(PINK)}">${K.countUp(d.year, t, 0.3, 1.2, d.year - 10)}</div>`) +
        at(575, `<div style="${BODY};font-size:20px;color:${WHITE};text-align:center;opacity:${K.prog(t, 1.3, 1.6)}">${K.esc(d.priceLabel)}</div>`) +
        at(605, `<div style="${TITLE};font-size:${K.fitSize(d.price, 'TBungee', 700, 44, 470)}px;color:${CYAN};text-align:center;white-space:nowrap;${glow(CYAN, 0.8)};opacity:${K.prog(t, 1.6, 1.9)}">${K.esc(d.price)}</div>`) +
        at(675, `<div style="${BODY};font-size:13px;line-height:1.4;color:#cbb8e8;text-align:center;opacity:${K.prog(t, 2.3, 2.7)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t, C = [CYAN, PINK, VIOLET, CYAN, PINK];
      let rows = '';
      d.items.forEach((q, i) => {
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value, txt = `${v}${q.unit}`;
        rows += `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:10px;opacity:${K.prog(t, 0.3 + i * 0.5, 0.5 + i * 0.5)}">
          <span style="${BODY};font-size:${K.fitSize(q.label.toUpperCase(), 'TChakra', 700, 18, 260, 12)}px;color:#d8c8f0;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span>
          <span style="${TITLE};font-size:${K.fitSize(txt, 'TBungee', 700, 28, 200, 14)}px;color:${WHITE};white-space:nowrap;${glow(C[i % 5], 0.8)}">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return top(ctx) + at(420, `<div style="${BODY};font-size:20px;color:${CYAN};text-align:center;margin-bottom:12px;${glow(CYAN, 0.5)}">${K.esc(d.kicker)}</div>${rows}`) +
        at(730, `<div style="${BODY};font-size:14px;color:#cbb8e8;text-align:center;opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:18px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${BODY};font-size:20px;color:${WHITE}"><span style="white-space:nowrap;font-size:${K.fitSize(q.name.toUpperCase(), 'TChakra', 700, 20, 270, 12)}px">${K.esc(q.name)}</span><span style="white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:10px;margin-top:6px;border-radius:5px;background:rgba(255,255,255,.08)"><div style="height:10px;border-radius:5px;width:${(q.value / mx) * 100 * p}%;background:${c};box-shadow:0 0 10px ${c},0 0 20px ${c}"></div></div></div>`;
      };
      return top(ctx) + at(420, `<div style="${BODY};font-size:${K.fitSize(d.kicker.toUpperCase(), 'TChakra', 700, 22, 470, 12)}px;color:${CYAN};text-align:center;white-space:nowrap;margin-bottom:14px;${glow(CYAN, 0.5)}">${K.esc(d.kicker)}</div>` + side(d.a, 0.4, CYAN) + side(d.b, 0.9, PINK)) +
        at(615, `<div style="${TITLE};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBungee', 700, 28, 470, 12)}px;color:${WHITE};text-align:center;white-space:nowrap;${glow(PINK, 0.9)};opacity:${K.prog(t, 2.0, 2.3)}">${K.esc(d.verdict)}</div>`) +
        at(665, `<div style="${BODY};font-size:13px;line-height:1.4;color:#cbb8e8;text-align:center;opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t, f = flick(K, s.T, 's');
      return top(ctx) + at(415, `<div style="${BODY};font-size:${K.fitSize(d.kicker.toUpperCase(), 'TChakra', 700, 22, 470, 12)}px;color:${PINK};text-align:center;white-space:nowrap;${glow(PINK, 0.6)}">${K.esc(d.kicker)}</div>`) +
        at(450, `<div style="${TITLE};font-size:130px;line-height:1;color:${WHITE};text-align:center;${glow(CYAN, 1.4)};opacity:${f}">${K.countUp(d.value, t, 0.3, 1.4)}</div>`) +
        at(595, `<div style="${BODY};font-size:${K.fitSize(d.label.toUpperCase(), 'TChakra', 700, 28, 470, 12)}px;color:${CYAN};text-align:center;white-space:nowrap;${glow(CYAN, 0.6)}">${K.esc(d.label)}</div>`) +
        at(640, `<div style="${BODY};font-size:20px;color:${WHITE};text-align:center">${K.esc(d.from)} – ${K.esc(d.to)}</div>`) +
        at(680, `<div style="${BODY};font-size:13px;line-height:1.4;color:#cbb8e8;text-align:center;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;opacity:${K.prog(t, a, a + 0.25)}"><span style="${BODY};font-size:${K.fitSize(r.label.toUpperCase(), 'TChakra', 700, 22, 380, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:32px;height:32px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return top(ctx) +
        at(420, `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${BODY};font-size:${K.fitSize(d.kicker.toUpperCase(), 'TChakra', 700, 20, 240, 12)}px;color:${CYAN};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${TITLE};font-size:${K.fitSize(pct + d.stat.unit, 'TBungee', 700, 40, 210, 16)}px;color:${WHITE};white-space:nowrap;${glow(PINK, 0.8)}">${pct}${K.esc(d.stat.unit)}</span></div>`) +
        at(470, `<div style="${BODY};font-size:13px;line-height:1.35;color:#cbb8e8">${K.esc(d.stat.note)}</div>`) +
        at(520, rows) +
        at(670, `<div style="${TITLE};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBungee', 700, 28, 470, 12)}px;color:${WHITE};text-align:center;white-space:nowrap;${glow(CYAN, 0.9)};opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const opt = (x, c, st) => `<span style="display:inline-block;border:2px solid ${c};border-radius:8px;padding:6px 20px;margin:0 8px;${BODY};font-size:${K.fitSize(x.toUpperCase(), 'TChakra', 700, 24, 150, 12)}px;color:${WHITE};white-space:nowrap;box-shadow:0 0 10px ${c},inset 0 0 10px ${c};opacity:${K.prog(t, st, st + 0.3)}">${K.esc(x)}</span>`;
      return top(ctx) +
        at(420, `<div style="${TITLE};font-size:40px;line-height:1.15;color:${WHITE};text-align:center;${glow(PINK)};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(535, `<div style="${BODY};font-size:${K.fitSize(d.question.toUpperCase(), 'TChakra', 700, 24, 470, 12)}px;color:${CYAN};text-align:center;white-space:nowrap">${K.esc(d.question)}</div>`) +
        at(585, `<div style="text-align:center">${opt(d.a, CYAN, 1.0)}${opt(d.b, PINK, 1.3)}</div>`) +
        at(650, `<div style="${BODY};font-size:13px;color:#cbb8e8;text-align:center;opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // lệch màu: sân khấu giật ngang và đổi sắc trong 0,25 giây
  transition(t, s, ctx) {
    if (t >= 0.25) return null;
    const K = ctx.core, p = 1 - t / 0.25, dx = (K.noiseAt(Math.floor(t * 60), 'n' + s.i) - 0.5) * 30 * p;
    return { stage: { transform: `translateX(${dx.toFixed(1)}px)`, filter: `hue-rotate(${Math.round(90 * p)}deg) saturate(${(1 + p).toFixed(2)})` } };
  },
};

function top(ctx) {
  const K = ctx.core;
  return ctx.logo() + `<div style="position:absolute;left:30px;right:100px;top:44px;${BODY};font-size:${K.fitSize(`${ctx.meta.series} #${ctx.meta.episode}`, 'TChakra', 700, 22, 400, 12)}px;color:${PINK};white-space:nowrap;${glow(PINK, 0.6)}">${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>`;
}
