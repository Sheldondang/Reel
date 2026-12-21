// Phong cách · Màn chọn nhân vật: linh kiện như nhân vật game trên bệ sáng, sọc chéo tím, thanh chỉ số, hàng ô chọn
// có ô P1 sáng vàng, ĐÃ CHỌN! ở cảnh kết. Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=select), viết lại.

const TITLE = 'font-family:TBungee;font-weight:700';
const BODY = 'font-family:TChakra;font-weight:700';
const WHITE = '#ffffff', YEL = '#ffd23f', DIM = '#c9b8f0', BARS = ['#ff5a8a', '#4ad8ff', '#7dff7d', '#ffd23f', '#c56bff'];
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:30px;right:30px;top:${top}px;${css}">${html}</div>`;
const bar = (k, c) => `<span style="display:inline-block;width:150px;height:12px;border-radius:2px;background:rgba(255,255,255,.12);overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${(k * 100).toFixed(1)}%;background:${c}"></span></span>`;

export default {
  label: 'Màn chọn nhân vật',
  palette: 'own',
  base: '#2a0f52',
  fonts: ['700 40px TBungee', '700 40px TChakra'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      bg: K.bake(1080, 1920, (g) => {
        g.fillStyle = '#2a0f52'; g.fillRect(0, 0, 1080, 1920);
        g.save(); g.rotate(-0.35); for (let x = -1200; x < 1800; x += 120) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x, -400, 60, 3000); } g.restore();
        const sp = g.createRadialGradient(540, 760, 20, 540, 700, 520); sp.addColorStop(0, 'rgba(255,210,63,.35)'); sp.addColorStop(1, 'rgba(255,210,63,0)'); g.fillStyle = sp; g.fillRect(0, 0, 1080, 1920);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(540, 800, 320, 46, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(255,210,63,.7)'; g.lineWidth = 4; g.beginPath(); g.ellipse(540, 800, 320, 46, 0, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 1680, 1080, 240);
      }),
    };
  },
  backdrop(g) { g.drawImage(L.bg, 0, 0); },
  // card đứng trên bệ, nhún nhẹ như nhân vật chờ chọn
  card(s) {
    const bob = Math.sin(s.T * 2.4) * 4;
    return { x: 270, y: 300 + bob, w: 400, filter: 'saturate(1.2)' };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return head(ctx, 'CHỌN CARD ĐỒ HỌA') +
        at(450, `<div style="${TITLE};font-size:${K.fitSize(d.title.toUpperCase(), 'TBungee', 700, 58, 480)}px;line-height:1.05;color:${WHITE};text-align:center;white-space:nowrap;text-shadow:0 4px 0 #000;transform:scale(${K.backOut(K.prog(t, 0.3, 0.7)).toFixed(3)})">${K.esc(d.title)}</div>`) +
        at(530, `<div style="${BODY};font-size:${K.fitSize(d.sub.toUpperCase(), 'TChakra', 700, 24, 480, 12)}px;color:${YEL};text-align:center;white-space:nowrap;opacity:${K.prog(t, 0.9, 1.2)}">${K.esc(d.sub)}</div>`) +
        roster(s, ctx, false);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return head(ctx, d.kicker) +
        at(450, `<div style="display:flex;justify-content:space-between;align-items:baseline;${BODY};font-size:20px;color:${DIM}"><span>${K.esc(d.yearLabel)}</span><span style="${TITLE};font-size:56px;color:${WHITE}">${K.countUp(d.year, t, 0.3, 1.2, d.year - 10)}</span></div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;${BODY};font-size:20px;color:${DIM};margin-top:8px;opacity:${K.prog(t, 1.2, 1.5)}"><span>${K.esc(d.priceLabel)}</span><span style="${TITLE};font-size:${K.fitSize(d.price, 'TBungee', 700, 40, 280, 14)}px;color:${YEL};white-space:nowrap">${K.esc(d.price)}</span></div>`) +
        at(600, `<div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`) + roster(s, ctx, false);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.3 + i * 0.5, v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;align-items:center;gap:10px;margin-bottom:9px;opacity:${K.prog(t, a, a + 0.2)}">
          <span style="${BODY};font-size:${K.fitSize(q.label.toUpperCase(), 'TChakra', 700, 15, 150, 12)}px;color:${DIM};width:150px;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span>${bar(K.easeOut(K.prog(t, a, a + 0.7)), BARS[i % 5])}
          <span style="${TITLE};font-size:${K.fitSize(`${v}${q.unit}`, 'TBungee', 700, 18, 130, 12)}px;color:${WHITE};flex:1;text-align:right;white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return head(ctx, d.kicker) + at(445, rows) +
        at(700, `<div style="${BODY};font-size:14px;color:${DIM};text-align:center;opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`) + roster(s, ctx, false);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c, al) => `<div style="flex:1;text-align:${al};opacity:${K.prog(t, st, st + 0.2)}"><div style="${BODY};font-size:${K.fitSize(q.name.toUpperCase(), 'TChakra', 700, 18, 200, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(q.name)}</div>
        <div style="${TITLE};font-size:${K.fitSize(`${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${d.unit}`, 'TBungee', 700, 30, 200, 12)}px;color:${c};white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</div>
        <div style="height:12px;margin-top:6px;background:rgba(255,255,255,.12);border-radius:2px;direction:${al === 'right' ? 'rtl' : 'ltr'}"><div style="height:100%;width:${(q.value / mx) * 100 * K.easeOut(K.prog(t, st, st + 0.8))}%;background:${c}"></div></div></div>`;
      return head(ctx, d.kicker) +
        at(445, `<div style="display:flex;gap:16px;align-items:flex-end">${side(d.a, 0.4, YEL, 'left')}<div style="${TITLE};font-size:28px;color:#ff5a8a">VS</div>${side(d.b, 0.8, '#4ad8ff', 'right')}</div>`) +
        at(560, `<div style="${TITLE};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBungee', 700, 26, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap;opacity:${K.prog(t, 2.0, 2.3)}">${K.esc(d.verdict)}</div>`) +
        at(605, `<div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};text-align:center;opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`) + roster(s, ctx, false);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return head(ctx, d.kicker) +
        at(440, `<div style="${TITLE};font-size:110px;line-height:1;color:${YEL};text-align:center;text-shadow:0 5px 0 #000">${K.countUp(d.value, t, 0.3, 1.4)}</div>`) +
        at(560, `<div style="${BODY};font-size:${K.fitSize(d.label.toUpperCase(), 'TChakra', 700, 26, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap">${K.esc(d.label)}</div>`) +
        at(600, `<div style="${BODY};font-size:18px;color:${DIM};text-align:center">${K.esc(d.from)} – ${K.esc(d.to)}</div>`) +
        at(635, `<div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};text-align:center;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`) + roster(s, ctx, false);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;opacity:${K.prog(t, a, a + 0.25)}"><span style="${BODY};font-size:${K.fitSize(r.label.toUpperCase(), 'TChakra', 700, 20, 380, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:30px;height:30px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return head(ctx, d.kicker) +
        at(440, `<div style="${TITLE};font-size:${K.fitSize(pct + d.stat.unit, 'TBungee', 700, 52, 480, 18)}px;color:${YEL};text-align:center;white-space:nowrap">${pct}${K.esc(d.stat.unit)}</div>`) +
        at(505, `<div style="${BODY};font-size:13px;line-height:1.35;color:${DIM};text-align:center">${K.esc(d.stat.note)}</div>`) +
        at(550, rows) +
        at(670, `<div style="${TITLE};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBungee', 700, 24, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap;opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`) + roster(s, ctx, false);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t, chosen = K.prog(t, 1.6, 1.8);
      const opt = (x, c, st) => `<span style="display:inline-block;background:${c};color:#1a0838;${BODY};font-size:${K.fitSize(x.toUpperCase(), 'TChakra', 700, 22, 150, 12)}px;padding:6px 18px;border-radius:6px;margin:0 8px;white-space:nowrap;transform:scale(${K.backOut(K.prog(t, st, st + 0.3)).toFixed(3)})">${K.esc(x)}</span>`;
      return head(ctx, 'ĐÃ CHỌN!') +
        at(445, `<div style="${TITLE};font-size:38px;line-height:1.1;color:${WHITE};text-align:center;text-shadow:0 4px 0 #000;opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(545, `<div style="${BODY};font-size:${K.fitSize(d.question.toUpperCase(), 'TChakra', 700, 22, 480, 12)}px;color:${YEL};text-align:center;white-space:nowrap">${K.esc(d.question)}</div>`) +
        at(590, `<div style="text-align:center">${opt(d.a, YEL, 0.9)}${opt(d.b, '#4ad8ff', 1.2)}</div>`) +
        at(650, `<div style="${BODY};font-size:13px;color:${DIM};text-align:center;opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`) + roster(s, ctx, chosen >= 1);
    },
  },
  overlay() {},
  // chuyển cảnh: sân khấu lướt chéo vào từ phải trong 0,25 giây
  transition(t, s, ctx) {
    if (t >= 0.25) return null;
    const p = 1 - ctx.core.easeOut(t / 0.25);
    return { stage: { transform: `translateX(${(400 * p).toFixed(1)}px) skewX(${(-12 * p).toFixed(2)}deg)` } };
  },
};

function head(ctx, title) {
  const K = ctx.core;
  return ctx.logo() + `<div style="position:absolute;left:30px;right:100px;top:40px;${TITLE};font-size:${K.fitSize(String(title).toUpperCase(), 'TBungee', 700, 26, 400, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(title)}</div>` +
    `<div style="position:absolute;left:30px;top:78px;${BODY};font-size:14px;color:${DIM}">${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>`;
}
// hàng ô chọn ở đáy: ô giữa là card (P1, viền vàng nhấp nháy), các ô khác "?"
function roster(s, ctx, chosen) {
  const blink = Math.floor(s.T * 3) % 2 === 0 || chosen;
  let h = '';
  for (let k = 0; k < 5; k++) {
    const x = 40 + k * 96, mid = k === 2;
    h += `<div style="position:absolute;left:${x}px;width:76px;top:850px;height:76px;border-radius:8px;border:3px solid ${mid && blink ? YEL : 'rgba(255,255,255,.25)'};background:${mid ? 'rgba(255,210,63,.18)' : 'rgba(0,0,0,.25)'};display:flex;align-items:center;justify-content:center;${TITLE};font-size:26px;color:${mid ? YEL : 'rgba(255,255,255,.35)'}">${mid ? 'P1' : '?'}</div>`;
  }
  return h + (chosen ? `<div style="position:absolute;left:0;right:0;top:810px;text-align:center;${TITLE};font-size:22px;color:${YEL}">ĐÃ CHỌN!</div>` : '');
}
