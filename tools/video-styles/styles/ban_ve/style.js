// Phong cách · Bản vẽ kỹ thuật: nền xanh blueprint có lưới, card vẽ nét trắng, đường kích thước, chú thích đánh số
// kéo ra từ điểm neo, khung tên góc dưới. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=blue), viết lại.

const MONO = 'font-family:SMono,monospace;font-weight:700';
const UI = 'font-family:TChakra;font-weight:700';
const LINE = '#e8f2ff', DIM = '#9cc2f0', BLUE = '#0d3b7a';
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:36px;right:36px;top:${top}px;${css}">${html}</div>`;
// vòng số chú thích
const num = (n, size = 24) => `<span style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:${size}px;height:${size}px;border:2px solid ${LINE};border-radius:50%;${MONO};font-size:${size * 0.55}px;color:${LINE}">${n}</span>`;
// đường kích thước có hai mũi tên, nhãn ở giữa, vẽ dần theo p
const dim = (x0, x1, y, label, p, K) => {
  const xe = K.lerp((x0 + x1) / 2, x1, p), xs = K.lerp((x0 + x1) / 2, x0, p);
  return `<svg data-nocheck style="position:absolute;left:0;top:0" width="540" height="960"><g stroke="${LINE}" stroke-width="1.5" fill="none"><line x1="${x0}" y1="${y - 12}" x2="${x0}" y2="${y + 8}"/><line x1="${x1}" y1="${y - 12}" x2="${x1}" y2="${y + 8}"/><line x1="${xs}" y1="${y}" x2="${xe}" y2="${y}"/><path d="M${xs + 8} ${y - 5} L${xs} ${y} L${xs + 8} ${y + 5}"/><path d="M${xe - 8} ${y - 5} L${xe} ${y} L${xe - 8} ${y + 5}"/></g></svg>` +
    `<div style="position:absolute;left:${x0}px;width:${Math.max(x1 - x0, 440)}px;top:${y + 8}px;text-align:${x1 - x0 < 440 ? 'left' : 'center'};${MONO};font-size:${K.fitSize(label, 'SMono', 700, 13, Math.max(x1 - x0, 440), 12)}px;color:${LINE};white-space:nowrap;opacity:${K.prog(p, 0.7, 1)}">${K.esc(label)}</div>`;
};

export default {
  label: 'Bản vẽ kỹ thuật',
  palette: 'own',
  base: BLUE,
  fonts: ['700 40px SMono', '700 40px TChakra'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      paper: K.bake(1080, 1920, (g) => {
        g.fillStyle = BLUE; g.fillRect(0, 0, 1080, 1920);
        for (let x = 0; x <= 1080; x += 40) { g.strokeStyle = x % 200 === 0 ? 'rgba(232,242,255,.22)' : 'rgba(232,242,255,.08)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1920); g.stroke(); }
        for (let y = 0; y <= 1920; y += 40) { g.strokeStyle = y % 200 === 0 ? 'rgba(232,242,255,.22)' : 'rgba(232,242,255,.08)'; g.beginPath(); g.moveTo(0, y); g.lineTo(1080, y); g.stroke(); }
        g.strokeStyle = LINE; g.lineWidth = 3; g.strokeRect(30, 30, 1020, 1860);
        // khung tên
        g.strokeRect(30, 1700, 1020, 190); g.beginPath(); g.moveTo(620, 1700); g.lineTo(620, 1890); g.moveTo(30, 1800); g.lineTo(1050, 1800); g.stroke();
      }),
    };
  },
  backdrop(g) { g.drawImage(L.paper, 0, 0); },
  // card thành nét trắng trên nền xanh: xám hoá, đảo màu, tăng tương phản
  card(s) {
    const f = 'grayscale(1) invert(1) brightness(1.15) contrast(1.6)';
    if (s.kind === 'stat' || s.kind === 'outro') return { x: 270, y: 260, w: 320, filter: f, opacity: 0.9 };
    return { x: 270, y: 270, w: 400, filter: f, opacity: 0.9 };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return sheet(s, ctx) + dim(70, 470, 400, `${ctx.meta.kind} · ${d.sub}`, K.prog(t, 0.3, 1.3), K) +
        at(460, `<div style="${MONO};font-size:14px;color:${DIM}">${K.esc(d.kicker)}</div>`) +
        at(485, `<div style="${UI};font-size:${K.fitSize(d.title.toUpperCase(), 'TChakra', 700, 64, 468)}px;line-height:1;color:${LINE};white-space:nowrap;opacity:${K.prog(t, 0.8, 1.2)}">${K.esc(d.title)}</div>`) +
        at(565, `<div style="${MONO};font-size:${K.fitSize(d.sub, 'SMono', 700, 18, 468, 12)}px;color:${DIM};white-space:nowrap;opacity:${K.prog(t, 1.3, 1.7)}">${K.esc(d.sub)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return sheet(s, ctx) + dim(70, 470, 400, `${d.yearLabel} ${d.year}`, K.prog(t, 0.3, 1.2), K) +
        at(460, `<div style="display:flex;align-items:flex-start;gap:16px">${num('A', 30)}<div><div style="${MONO};font-size:14px;color:${DIM}">${K.esc(d.yearLabel)}</div><div style="${UI};font-size:64px;line-height:1;color:${LINE}">${K.countUp(d.year, t, 0.4, 1.2, d.year - 10)}</div></div></div>`) +
        at(560, `<div style="display:flex;align-items:flex-start;gap:16px;opacity:${K.prog(t, 1.3, 1.7)}">${num('B', 30)}<div><div style="${MONO};font-size:14px;color:${DIM}">${K.esc(d.priceLabel)}</div><div style="${UI};font-size:${K.fitSize(d.price, 'TChakra', 700, 44, 400)}px;color:${LINE};white-space:nowrap">${K.esc(d.price)}</div></div></div>`) +
        at(650, `<div style="${MONO};font-size:12px;line-height:1.45;color:${DIM};opacity:${K.prog(t, 2.2, 2.6)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let marks = '', rows = '', lines = '';
      d.items.forEach((q, i) => {
        const a = 0.4 + i * 0.6, o = K.prog(t, a, a + 0.3), v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value, ry = 448 + i * 46;
        if (q.at && o > 0) {
          marks += `<div data-nocheck style="position:absolute;left:${q.at[0] - 12}px;top:${q.at[1] - 12}px;opacity:${o}">${num(i + 1)}</div>`;
          lines += `<line x1="${q.at[0]}" y1="${q.at[1] + 12}" x2="${K.lerp(q.at[0], 48, o)}" y2="${K.lerp(q.at[1] + 12, ry + 12, o)}" stroke="${LINE}" stroke-width="1" stroke-dasharray="4 4" opacity=".6"/>`;
        }
        rows += `<div style="display:flex;align-items:center;gap:12px;height:46px;opacity:${o}">${num(i + 1)}<span style="${MONO};font-size:${K.fitSize(q.label, 'SMono', 700, 15, 270, 12)}px;color:${DIM};flex:1;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span><span style="${UI};font-size:24px;color:${LINE};white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return sheet(s, ctx) + `<svg data-nocheck style="position:absolute;left:0;top:0" width="540" height="960">${lines}</svg>` + marks + at(436, rows) +
        at(680, `<div style="${MONO};font-size:13px;color:${DIM};opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const len = (q) => 60 + 400 * (q.value / mx);
      return sheet(s, ctx) +
        at(410, `<div style="${MONO};font-size:${K.fitSize(d.kicker, 'SMono', 700, 16, 468, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</div>`) +
        dim(40, len(d.a), 470, `${d.a.name} · ${K.fmt(d.a.value, 0, K.isYear(d.a.value, d.unit))} ${d.unit}`, K.prog(t, 0.4, 1.3), K) +
        dim(40, len(d.b), 545, `${d.b.name} · ${K.fmt(d.b.value, 0, K.isYear(d.b.value, d.unit))} ${d.unit}`, K.prog(t, 0.9, 1.8), K) +
        at(620, `<div style="${UI};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TChakra', 700, 28, 468, 12)}px;color:${LINE};white-space:nowrap;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.verdict)}</div>`) +
        at(665, `<div style="${MONO};font-size:12px;line-height:1.45;color:${DIM};opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return sheet(s, ctx) +
        at(400, `<div style="${MONO};font-size:${K.fitSize(d.kicker, 'SMono', 700, 16, 468, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</div>`) +
        at(430, `<div style="${UI};font-size:120px;line-height:1;color:${LINE}">${K.countUp(d.value, t, 0.3, 1.4)}</div>`) +
        at(560, `<div style="${UI};font-size:${K.fitSize(d.label.toUpperCase(), 'TChakra', 700, 26, 468, 12)}px;color:${LINE};white-space:nowrap">${K.esc(d.label)}</div>`) +
        dim(40, 500, 610, `${d.from} - ${d.to}`, K.prog(t, 1.0, 1.8), K) +
        at(660, `<div style="${MONO};font-size:12px;line-height:1.45;color:${DIM};opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px dashed rgba(232,242,255,.3);opacity:${K.prog(t, a, a + 0.25)}"><span style="${MONO};font-size:${K.fitSize(r.label, 'SMono', 700, 17, 360, 12)}px;color:${LINE};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:28px;height:28px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return sheet(s, ctx) +
        at(410, `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${MONO};font-size:${K.fitSize(d.kicker, 'SMono', 700, 15, 240, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${UI};font-size:${K.fitSize(pct + d.stat.unit, 'TChakra', 700, 44, 220, 16)}px;color:${LINE};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</span></div>`) +
        at(462, `<div style="${MONO};font-size:12px;line-height:1.4;color:${DIM}">${K.esc(d.stat.note)}</div>`) +
        at(510, rows) +
        at(660, `<div style="${UI};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TChakra', 700, 26, 468, 12)}px;color:${LINE};white-space:nowrap;opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const box = (x, st) => `<span style="display:inline-block;border:2px solid ${LINE};padding:6px 18px;margin-right:12px;${UI};font-size:${K.fitSize(x.toUpperCase(), 'TChakra', 700, 22, 150, 12)}px;color:${LINE};white-space:nowrap;opacity:${K.prog(t, st, st + 0.3)}">${K.esc(x)}</span>`;
      return sheet(s, ctx) +
        at(410, `<div style="${UI};font-size:40px;line-height:1.1;color:${LINE};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(515, `<div style="${MONO};font-size:${K.fitSize(d.question, 'SMono', 700, 18, 468, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.question)}</div>`) +
        at(560, box(d.a, 1.0) + box(d.b, 1.3)) +
        at(625, `<div style="${MONO};font-size:12px;color:${DIM};opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // vẽ lại tờ mới: lộ dần từ trái sang phải sau một vạch quét trắng trong 0,35 giây
  transition(t, s, ctx, g) {
    if (t >= 0.35) return null;
    const p = ctx.core.easeInOut(t / 0.35), x = 1080 * p;
    g.fillStyle = 'rgba(232,242,255,.8)'; g.fillRect(x - 4, 0, 8, 1920);
    return { stage: { clipPath: `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)` } };
  },
};

// khung tên: series, sản phẩm, năm, số tờ
function sheet(s, ctx) {
  const K = ctx.core;
  return ctx.logo('top:30px;right:30px') +
    `<div style="position:absolute;left:28px;width:270px;top:858px;${UI};font-size:${K.fitSize(ctx.meta.series, 'TChakra', 700, 15, 270, 12)}px;color:${LINE};white-space:nowrap">${K.esc(ctx.meta.series)}</div>` +
    `<div style="position:absolute;left:28px;width:270px;top:910px;${MONO};font-size:12px;color:${DIM}">TỈ LỆ 1:1 · TỜ ${String(s.i + 1).padStart(2, '0')}/07</div>` +
    `<div style="position:absolute;left:320px;width:195px;top:858px;${UI};font-size:${K.fitSize(ctx.meta.product, 'TChakra', 700, 15, 195, 12)}px;color:${LINE};white-space:nowrap;text-align:right">${K.esc(ctx.meta.product)}</div>` +
    `<div style="position:absolute;left:320px;width:195px;top:910px;${MONO};font-size:12px;color:${DIM};text-align:right">${K.esc(ctx.meta.kind)} · ${K.esc(ctx.meta.year)}</div>`;
}
