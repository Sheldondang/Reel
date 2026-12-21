// Phong cách · Phần mềm đo GPU: giao diện tối kiểu phần mềm xem thông số, ô dữ liệu tự gõ, đồng hồ vòng, biểu đồ
// đường, đồng hồ chạy. Chỉ gợi kiểu giao diện, không dùng tên hay logo phần mềm thật; không bịa số đo: mọi số là dữ liệu
// của tập. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=gpuz), viết lại.

const UI = 'font-family:TChakra;font-weight:700';
const MONO = 'font-family:SMono,monospace;font-weight:700';
const TXT = '#e6ebf2', DIM = '#8892a2', ACC = '#46e08a', WARN = '#ffb347', FIELD = '#11151c';
const PANEL = { left: 18, right: 18, top: 116, bottom: 40 };
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:36px;right:36px;top:${top}px;${css}">${html}</div>`;
const field = (label, value, w = '100%') => `<div style="width:${w};margin-bottom:10px"><div style="${UI};font-size:12px;color:${DIM};margin-bottom:3px;white-space:nowrap">${label}</div><div style="background:${FIELD};border:1px solid #2a3240;border-radius:3px;padding:5px 8px;${MONO};font-size:16px;color:${ACC};white-space:nowrap;overflow:hidden;min-height:20px">${value}</div></div>`;
// đồng hồ vòng (SVG): cung theo tỉ lệ k, chữ ở giữa
const gauge = (k, big, small, size = 170) => {
  const r = 68, c = 2 * Math.PI * r, arc = c * 0.75;
  return `<div data-nocheck style="position:relative;width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 170 170" style="position:absolute;inset:0"><circle cx="85" cy="85" r="${r}" fill="none" stroke="#2a3240" stroke-width="12" stroke-dasharray="${arc} ${c}" transform="rotate(135 85 85)" stroke-linecap="round"/><circle cx="85" cy="85" r="${r}" fill="none" stroke="${ACC}" stroke-width="12" stroke-dasharray="${arc * k} ${c}" transform="rotate(135 85 85)" stroke-linecap="round"/></svg>
    <div style="position:absolute;left:0;right:0;top:${size * 0.36}px;text-align:center;${UI};font-size:${size * 0.2}px;color:${TXT};white-space:nowrap">${big}</div><div style="position:absolute;left:0;right:0;top:${size * 0.6}px;text-align:center;${UI};font-size:12px;color:${DIM};white-space:nowrap">${small}</div></div>`;
};

export default {
  label: 'Phần mềm đo GPU',
  palette: 'own',
  base: '#0c0f14',
  fonts: ['700 40px TChakra', '700 40px SMono'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      ui: K.bake(1080, 1920, (g) => {
        g.fillStyle = '#0c0f14'; g.fillRect(0, 0, 1080, 1920);
        const P = [PANEL.left * 2, PANEL.top * 2, 1080 - (PANEL.left + PANEL.right) * 2, 1920 - (PANEL.top + PANEL.bottom) * 2];
        g.fillStyle = '#171c25'; g.fillRect(...P); g.fillStyle = '#202734'; g.fillRect(P[0], P[1], P[2], 56);
        g.strokeStyle = '#2a3240'; g.lineWidth = 2; g.strokeRect(...P);
        // thẻ tab
        ['Card', 'Cảm biến', 'Kiểm tra'].forEach((_, i) => { g.fillStyle = i === 0 ? '#171c25' : '#1b212c'; g.fillRect(P[0] + 16 + i * 200, P[1] + 70, 188, 46); });
        g.fillStyle = '#11151c'; g.fillRect(P[0] + 24, P[1] + 130, P[2] - 48, 420);
      }),
    };
  },
  backdrop(g) { g.drawImage(L.ui, 0, 0); },
  // card trong ô ảnh của phần mềm
  card() { return { x: 270, y: 300, w: 380 }; },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return chrome(s, ctx) +
        at(430, field('Tên', K.esc(K.typed(d.title, t, 0.3, 24))) + field('Ghi chú', K.esc(K.typed(d.sub, t, 1.0, 24))) + field('Hồ sơ', K.esc(K.typed(d.kicker, t, 1.7, 24)))) +
        at(640, `<div style="${UI};font-size:${K.fitSize(d.title.toUpperCase(), 'TChakra', 700, 54, 468)}px;color:${TXT};white-space:nowrap;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.title)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return chrome(s, ctx) +
        at(430, `<div style="display:flex;gap:12px">${field(K.esc(d.yearLabel), K.esc(K.typed(String(d.year), t, 0.3, 12)), '45%')}${field(K.esc(d.priceLabel), `<span style="font-size:${K.fitSize(d.price, 'SMono', 700, 16, 200, 12)}px">${K.esc(K.typed(d.price, t, 0.9, 16))}</span>`, '55%')}</div>`) +
        at(505, field('Nguồn', `<span style="font-size:${K.fitSize(d.note, 'SMono', 700, 13, 450, 12)}px">${K.esc(K.typed(d.note, t, 1.5, 40))}</span>`)) +
        at(590, `<div style="${UI};font-size:90px;line-height:1;color:${TXT};opacity:${K.prog(t, 0.4, 0.7)}">${K.countUp(d.year, t, 0.4, 1.4, d.year - 10)}</div>`) +
        at(690, `<div style="${UI};font-size:${K.fitSize(d.price, 'TChakra', 700, 40, 468)}px;color:${ACC};white-space:nowrap;opacity:${K.prog(t, 1.4, 1.8)}">${K.esc(d.price)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.3 + i * 0.6, v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += field(`<span style="font-size:${K.fitSize(q.label, 'TChakra', 700, 12, 460, 12)}px">${K.esc(q.label)}</span>`, K.esc(K.typed(`${v}${q.unit}`, t, a, 18)));
      });
      return chrome(s, ctx) + at(425, rows) +
        at(760, `<div style="${UI};font-size:13px;color:${DIM};opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const g = (q, st) => gauge(K.easeOut(K.prog(t, st, st + 1.0)) * (q.value / mx), `${K.fmt(Math.round(q.value * K.easeOut(K.prog(t, st, st + 1.0))), 0, K.isYear(q.value, d.unit))}`, K.esc(d.unit), 160);
      return chrome(s, ctx) +
        at(425, `<div style="${UI};font-size:${K.fitSize(d.kicker, 'TChakra', 700, 18, 468, 12)}px;color:${TXT};white-space:nowrap">${K.esc(d.kicker)}</div>`) +
        at(460, `<div style="display:flex;justify-content:space-around"><div style="text-align:center">${g(d.a, 0.4)}<div style="${UI};font-size:${K.fitSize(d.a.name, 'TChakra', 700, 16, 200, 12)}px;color:${TXT};white-space:nowrap">${K.esc(d.a.name)}</div></div><div style="text-align:center">${g(d.b, 0.9)}<div style="${UI};font-size:${K.fitSize(d.b.name, 'TChakra', 700, 16, 200, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.b.name)}</div></div></div>`) +
        at(670, `<div style="${UI};font-size:${K.fitSize(d.verdict, 'TChakra', 700, 26, 468, 12)}px;color:${ACC};white-space:nowrap;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.verdict)}</div>`) +
        at(710, `<div style="${UI};font-size:13px;line-height:1.4;color:${DIM};opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t, p = K.easeOut(K.prog(t, 0.3, 1.4));
      return chrome(s, ctx) +
        at(425, `<div style="${UI};font-size:${K.fitSize(d.kicker, 'TChakra', 700, 18, 468, 12)}px;color:${WARN};white-space:nowrap">${K.esc(d.kicker)}</div>`) +
        at(455, `<div style="display:flex;align-items:center;gap:18px">${gauge(p, K.fmt(Math.round(d.value * p), 0, K.isYear(d.value)), '', 200)}<div style="flex:1"><div style="${UI};font-size:${K.fitSize(d.label, 'TChakra', 700, 24, 230, 12)}px;color:${TXT};white-space:nowrap">${K.esc(d.label)}</div><div style="${MONO};font-size:15px;color:${ACC};margin-top:8px">${K.esc(d.from)}<br>-&gt; ${K.esc(d.to)}</div></div></div>`) +
        at(680, `<div style="${UI};font-size:13px;line-height:1.4;color:${DIM};opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`) + graph(K, s.T, 750);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6, done = K.prog(t, a + 0.3, a + 0.35) >= 1;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;margin-bottom:6px;background:${FIELD};border:1px solid #2a3240;border-radius:3px;opacity:${K.prog(t, a, a + 0.2)}"><span style="${UI};font-size:${K.fitSize(r.label, 'TChakra', 700, 17, 330, 12)}px;color:${TXT};white-space:nowrap">${K.esc(r.label)}</span><span style="${MONO};font-size:15px;color:${r.ok ? ACC : '#ff6b6b'}">${done ? (r.ok ? 'ĐẠT' : 'KHÔNG') : '...'}</span></div>`;
      });
      return chrome(s, ctx) +
        at(425, `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${UI};font-size:${K.fitSize(d.kicker, 'TChakra', 700, 17, 240, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${UI};font-size:${K.fitSize(pct + d.stat.unit, 'TChakra', 700, 40, 220, 16)}px;color:${ACC};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</span></div>`) +
        at(475, `<div style="${UI};font-size:12px;line-height:1.35;color:${DIM}">${K.esc(d.stat.note)}</div>`) +
        at(520, rows) +
        at(680, `<div style="${UI};font-size:${K.fitSize(d.verdict, 'TChakra', 700, 26, 468, 12)}px;color:${TXT};white-space:nowrap;opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const btn = (x, on) => `<span style="display:inline-block;padding:7px 18px;margin-right:12px;border:1px solid ${on ? ACC : '#2a3240'};background:${on ? 'rgba(70,224,138,.15)' : FIELD};border-radius:3px;${UI};font-size:${K.fitSize(x, 'TChakra', 700, 20, 150, 12)}px;color:${on ? ACC : TXT};white-space:nowrap">${K.esc(x)}</span>`;
      return chrome(s, ctx) +
        at(430, `<div style="${UI};font-size:38px;line-height:1.15;color:${TXT};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(540, `<div style="${UI};font-size:${K.fitSize(d.question, 'TChakra', 700, 20, 468, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.question)}</div>`) +
        at(585, `<div style="opacity:${K.prog(t, 0.9, 1.2)}">${btn(d.a, true)}${btn(d.b, false)}</div>`) +
        at(650, `<div style="${UI};font-size:13px;color:${DIM};opacity:${K.prog(t, 1.6, 2.0)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // đổi tab: sân khấu trượt nhẹ sang trái và hiện dần trong 0,2 giây
  transition(t, s, ctx) {
    if (t >= 0.2) return null;
    const p = ctx.core.easeOut(t / 0.2);
    return { stage: { transform: `translateX(${(30 * (1 - p)).toFixed(1)}px)`, opacity: p.toFixed(4) } };
  },
};

// thanh tiêu đề, tab, đồng hồ chạy (thời gian của video, không phải số đo)
function chrome(s, ctx) {
  const K = ctx.core, sec = Math.floor(s.T), clock = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  return ctx.logo('top:28px') +
    `<div style="position:absolute;left:30px;right:100px;top:${PANEL.top + 7}px;${UI};font-size:${K.fitSize(`Thông tin GPU · ${ctx.meta.series} #${ctx.meta.episode}`, 'TChakra', 700, 15, 400, 12)}px;color:${TXT};white-space:nowrap">Thông tin GPU · ${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>` +
    `<div style="position:absolute;right:34px;top:${PANEL.top + 7}px;${MONO};font-size:14px;color:${WARN}">${clock}</div>` +
    ['Card', 'Cảm biến', 'Kiểm tra'].map((n, i) => `<div style="position:absolute;left:${PANEL.left + 8 + i * 100}px;width:94px;top:${PANEL.top + 42}px;text-align:center;${UI};font-size:13px;color:${i === 0 ? TXT : DIM}">${n}</div>`).join('');
}
// biểu đồ đường trang trí (không có số), chạy theo thời gian
function graph(K, T, top) {
  const pts = [];
  for (let i = 0; i <= 40; i++) pts.push(`${i * 11.7},${30 - 22 * K.noiseAt(i + Math.floor(T * 6), 'g')}`);
  return `<svg data-nocheck style="position:absolute;left:36px;top:${top}px" width="468" height="60" viewBox="0 0 468 60"><rect width="468" height="60" fill="${FIELD}"/><polyline points="${pts.join(' ')}" fill="none" stroke="${ACC}" stroke-width="2"/></svg>`;
}
