// Phong cách 4 · Thẻ bài sưu tầm: thẻ viền vàng 5 sao, ô ảnh có ánh kim quét, thanh nhãn vàng, chỉ số, lật thẻ khi
// chuyển cảnh. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=card), viết lại.
// Font của khuôn: TBungee (tên thẻ, số lớn), TChakra (nhãn, chỉ số), BVP (chữ thường).

const GOLD = '#f8d77a', GOLD2 = '#b8862b', PANEL = '#1b1430', ART = '#3b2a66', LAV = '#bba8ff';
const TITLE = 'font-family:TBungee;font-weight:700';
const LABEL = 'font-family:TChakra;font-weight:700';
const BODY = 'font-family:BVP;font-weight:700;text-transform:none';
// thẻ (trang 540×960): viền ngoài, khung trong, ô ảnh, thanh nhãn, phần thân
const CARD = { x: 55, y: 130, w: 430, h: 730, r: 22 }, IN = 13;
const ARTBOX = { x: 83, y: 212, w: 374, h: 270 };
const BAR = { y: 498, h: 36 };
const BODYTOP = 552;
const STAR = `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" fill="${GOLD}"/></svg>`;
const LABELS = { hook: 'LOẠI: HUYỀN THOẠI', price: 'RA MẮT', specs: 'CHỈ SỐ', compare: 'ĐỐI ĐẦU', stat: 'KỶ LỤC', list: 'HÔM NAY', outro: 'BÌNH CHỌN' };
let L = null;

const inBody = (top, html, extra = '') => `<div style="position:absolute;left:${CARD.x + 34}px;right:${540 - CARD.x - CARD.w + 34}px;top:${top}px;${extra}">${html}</div>`;

function frame(s, d, ctx, bar) {
  const K = ctx.core, m = ctx.meta;
  // ánh kim quét chéo qua ô ảnh, lặp mỗi 1,6 giây
  const hs = ((s.T * 0.6) % 1.6) - 0.3;
  return ctx.logo() +
    `<div style="position:absolute;left:0;right:0;top:80px;text-align:center;${LABEL};font-size:24px;color:${GOLD}">${K.esc(m.series)} #${String(m.episode).padStart(2, '0')}</div>` +
    `<div style="position:absolute;left:${ARTBOX.x}px;top:${ARTBOX.y}px;width:${ARTBOX.w}px;height:${ARTBOX.h}px;overflow:hidden;border-radius:12px;pointer-events:none">
      <div style="position:absolute;top:-40px;bottom:-40px;width:150px;left:${(hs * ARTBOX.w).toFixed(1)}px;transform:skewX(-20deg);background:linear-gradient(90deg,rgba(255,255,255,0),rgba(180,255,255,.32),rgba(255,120,255,0))"></div></div>` +
    `<div style="position:absolute;left:${CARD.x + 30}px;width:290px;top:${CARD.y + 22}px;${TITLE};font-size:${K.fitSize(m.product.toUpperCase(), 'TBungee', 700, 30, 285)}px;line-height:1.1;color:${GOLD};white-space:nowrap;overflow:hidden">${K.esc(m.product)}</div>` +
    `<div data-nocheck style="position:absolute;right:${540 - CARD.x - CARD.w + 30}px;top:${CARD.y + 26}px;display:flex;gap:2px">${STAR.repeat(5)}</div>` +
    `<div style="position:absolute;left:${ARTBOX.x}px;width:${ARTBOX.w}px;top:${BAR.y}px;height:${BAR.h}px;line-height:${BAR.h}px;text-align:center;${LABEL};font-size:22px;color:${PANEL}">${K.esc(bar)}</div>`;
}

export default {
  label: 'Thẻ bài sưu tầm',
  palette: 'own',
  base: '#09060f',
  fonts: ['700 40px TBungee', '700 40px TChakra', '700 40px BVP'],
  setup(ctx) {
    const K = ctx.core, X = (v) => v * 2;
    L = {
      bg: K.bake(1080, 1920, (g) => { const r = g.createRadialGradient(540, 960, 100, 540, 960, 1200); r.addColorStop(0, '#2c1d4a'); r.addColorStop(1, '#09060f'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920); }),
      // thẻ vẽ một lần: viền vàng có quầng sáng, khung tím, ô ảnh, thanh nhãn
      card: K.bake(1080, 1920, (g) => {
        g.save(); g.shadowColor = 'rgba(255,200,80,.35)'; g.shadowBlur = 80; g.shadowOffsetY = 30;
        const gr = g.createLinearGradient(X(CARD.x), X(CARD.y), X(CARD.x + CARD.w), X(CARD.y + CARD.h));
        gr.addColorStop(0, GOLD); gr.addColorStop(0.5, GOLD2); gr.addColorStop(1, GOLD); g.fillStyle = gr;
        g.beginPath(); g.roundRect(X(CARD.x), X(CARD.y), X(CARD.w), X(CARD.h), X(CARD.r)); g.fill(); g.restore();
        g.fillStyle = PANEL; g.beginPath(); g.roundRect(X(CARD.x + IN), X(CARD.y + IN), X(CARD.w - 2 * IN), X(CARD.h - 2 * IN), X(CARD.r - 6)); g.fill();
        const ag = g.createLinearGradient(0, X(ARTBOX.y), 0, X(ARTBOX.y + ARTBOX.h)); ag.addColorStop(0, ART); ag.addColorStop(1, '#241a40');
        g.fillStyle = ag; g.beginPath(); g.roundRect(X(ARTBOX.x), X(ARTBOX.y), X(ARTBOX.w), X(ARTBOX.h), 24); g.fill();
        g.fillStyle = GOLD; g.fillRect(X(ARTBOX.x), X(BAR.y), X(ARTBOX.w), X(BAR.h));
      }),
    };
  },
  backdrop(g, T, s, ctx) {
    const K = ctx.core;
    g.drawImage(L.bg, 0, 0);
    for (let i = 0; i < 30; i++) { // hạt vàng bay lên (vị trí theo chỉ số hạt, tất định)
      const a = (T * 0.08 + K.noiseAt(i, 'spark')) % 1;
      g.fillStyle = `rgba(255,220,120,${((1 - a) * 0.8).toFixed(3)})`; g.fillRect(K.noiseAt(i, 'sx') * 1080, 1920 - a * 1920, 6, 6);
    }
    g.drawImage(L.card, 0, 0);
  },
  card(s) {
    return { x: ARTBOX.x + ARTBOX.w / 2, y: ARTBOX.y + ARTBOX.h / 2 + 6, w: 330 };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return frame(s, d, ctx, LABELS.hook) +
        inBody(BODYTOP + 20, `<div style="${BODY};font-size:28px;line-height:1.35;color:#fff;text-align:center;opacity:${K.prog(t, 0.8, 1.2)}">${K.esc(d.sub)}</div>`) +
        inBody(BODYTOP + 150, `<div style="${LABEL};font-size:22px;color:${LAV};text-align:center;opacity:${K.prog(t, 1.4, 1.7)}">${K.esc(d.kicker)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t, sl = K.prog(t, 2.0, 2.25), sc = sl <= 0 ? 0 : 2.2 - 1.2 * K.easeOut(sl);
      return frame(s, d, ctx, `${LABELS.price}: ${d.year}`) +
        inBody(BODYTOP + 8, `<div style="display:flex;justify-content:space-between;${LABEL};font-size:24px;color:${LAV}"><span>${K.esc(d.yearLabel)}</span><span style="color:#fff">${K.countUp(d.year, t, 0.3, 1.2, d.year - 10)}</span></div>`) +
        inBody(BODYTOP + 60, `<div style="${LABEL};font-size:22px;color:${LAV};text-align:center;opacity:${K.prog(t, 1.6, 1.8)}">${K.esc(d.priceLabel)}</div>`) +
        inBody(BODYTOP + 96, `<div style="${TITLE};font-size:${K.fitSize(String(d.price).toUpperCase(), 'TBungee', 700, 64, 300)}px;line-height:1.1;color:${GOLD};text-align:center;transform:scale(${sc});opacity:${K.prog(t, 2.0, 2.1)}">${K.esc(d.price)}</div>`) +
        inBody(BODYTOP + 200, `<div style="${BODY};font-size:14px;color:${LAV};text-align:center;opacity:${K.prog(t, 2.8, 3.1)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t, small = d.items.length > 4;
      let rows = '';
      d.items.forEach((q, i) => {
        const k = K.prog(t, 0.4 + i * 0.4, 0.6 + i * 0.4), v = typeof q.value === 'number' ? K.fmt(K.countUp(q.value, t, 0.5 + i * 0.4, 1.2 + i * 0.4), 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:${small ? 6 : 12}px;opacity:${k}">
          <span style="${LABEL};font-size:${small ? 17 : 20}px;line-height:1.15;color:${LAV}">${K.esc(q.label)}</span>
          <span style="${LABEL};font-size:${small ? 22 : 26}px;color:#fff;white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return frame(s, d, ctx, LABELS.specs) + inBody(BODYTOP, rows) +
        `<div style="position:absolute;left:0;right:0;top:880px;text-align:center;${BODY};font-size:16px;color:${GOLD};opacity:${K.prog(t, 4.6, 5.0)}">${K.esc(d.footer)}</div>`;
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value);
      const bar = (side, st, color) => {
        const p = K.easeOut(K.prog(t, st, st + 0.9));
        return `<div style="margin-bottom:12px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${LABEL};font-size:20px;color:${LAV}"><span>${K.esc(side.name)}</span><span style="color:#fff">${K.fmt(Math.round(side.value * p), 0, K.isYear(side.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:14px;border-radius:7px;background:#2c2348;margin-top:4px"><div style="height:100%;width:${(100 * side.value / mx * p).toFixed(1)}%;border-radius:7px;background:${color}"></div></div></div>`;
      };
      return frame(s, d, ctx, LABELS.compare) + inBody(BODYTOP, `<div style="${LABEL};font-size:20px;color:${GOLD};margin-bottom:8px">${K.esc(d.kicker)}</div>` + bar(d.a, 0.6, GOLD) + bar(d.b, 1.1, '#7d6fb0')) +
        inBody(BODYTOP + 190, `<div style="${TITLE};font-size:24px;color:${GOLD};text-align:center;transform:scale(${K.backOut(K.prog(t, 2.4, 2.8))});opacity:${K.prog(t, 2.4, 2.5)}">${K.esc(d.verdict)}</div>`) +
        `<div style="position:absolute;left:30px;right:30px;top:875px;text-align:center;${BODY};font-size:15px;color:${LAV};opacity:${K.prog(t, 3.0, 3.3)}">${K.esc(d.note)}</div>`;
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return frame(s, d, ctx, LABELS.stat) +
        inBody(BODYTOP, `<div style="${LABEL};font-size:22px;color:${GOLD};text-align:center">${K.esc(d.kicker)}</div>`) +
        inBody(BODYTOP + 34, `<div style="${TITLE};font-size:96px;line-height:1.1;color:#fff;text-align:center">${K.countUp(d.value, t, 0.4, 2.0)}</div>`) +
        inBody(BODYTOP + 150, `<div style="${BODY};font-size:24px;color:${LAV};text-align:center;opacity:${K.prog(t, 0.8, 1.0)}">${K.esc(d.label)}</div>`) +
        inBody(BODYTOP + 190, `<div style="${LABEL};font-size:20px;color:#fff;text-align:center;opacity:${K.prog(t, 1.9, 2.1)}">${K.esc(d.from)} - ${K.esc(d.to)}</div>`) +
        `<div style="position:absolute;left:30px;right:30px;top:875px;text-align:center;${BODY};font-size:15px;color:${LAV};opacity:${K.prog(t, 2.4, 2.7)}">${K.esc(d.note)}</div>`;
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6, sp = K.prog(t, a + 0.25, a + 0.45);
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;opacity:${K.prog(t, a, a + 0.25)}">
          <span style="${LABEL};font-size:24px;color:#fff">${K.esc(r.label)}</span>
          <span data-nocheck style="display:inline-block;width:44px;height:44px;transform:scale(${sp > 0 ? (2.2 - 1.2 * K.easeOut(sp)) * 0.8 : 0})">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return frame(s, d, ctx, LABELS.list) +
        inBody(BODYTOP - 4, `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${LABEL};font-size:${K.fitSize(d.kicker.toUpperCase(), 'TChakra', 700, 20, 170, 12)}px;color:${GOLD};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${TITLE};font-size:${K.fitSize(K.fmt(d.stat.value, d.stat.decimals, K.isYear(d.stat.value, d.stat.unit)) + d.stat.unit, 'TBungee', 700, 34, 130, 16)}px;color:#fff;white-space:nowrap">${pct}${K.esc(d.stat.unit)}</span></div>`) +
        inBody(BODYTOP + 44, `<div style="${BODY};font-size:13px;color:${LAV}">${K.esc(d.stat.note)}</div>`) +
        inBody(BODYTOP + 86, rows) +
        `<div style="position:absolute;left:0;right:0;top:876px;text-align:center;${TITLE};font-size:26px;color:${GOLD};transform:scale(${K.backOut(K.prog(t, 3.5, 3.9))});opacity:${K.prog(t, 3.5, 3.6)}">${K.esc(d.verdict)}</div>`;
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t, b1 = K.backOut(K.prog(t, 1.0, 1.35)), b2 = K.backOut(K.prog(t, 1.3, 1.65));
      return frame(s, d, ctx, LABELS.outro) +
        inBody(BODYTOP + 4, `<div style="${TITLE};font-size:${K.fitSize(String(d.title).toUpperCase(), 'TBungee', 700, 30, 300)}px;line-height:1.15;color:#fff;text-align:center;opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        inBody(BODYTOP + 100, `<div style="${BODY};font-size:24px;color:${LAV};text-align:center;opacity:${K.prog(t, 0.6, 0.9)}">${K.esc(d.question)}</div>`) +
        inBody(BODYTOP + 150, `<div style="display:flex;justify-content:center;gap:16px"><span style="display:inline-block;background:${GOLD};color:${PANEL};${LABEL};font-size:${K.fitSize(String(d.a.length > d.b.length ? d.a : d.b).toUpperCase(), 'TChakra', 700, 26, 100, 14)}px;white-space:nowrap;padding:6px 22px;border-radius:10px;transform:scale(${b1})">${K.esc(d.a)}</span>
          <span style="display:inline-block;border:3px solid ${GOLD};color:${GOLD};${LABEL};font-size:${K.fitSize(String(d.a.length > d.b.length ? d.a : d.b).toUpperCase(), 'TChakra', 700, 26, 100, 14)}px;white-space:nowrap;padding:3px 22px;border-radius:10px;transform:scale(${b2})">${K.esc(d.b)}</span></div>`) +
        `<div style="position:absolute;left:30px;right:30px;top:876px;text-align:center;${BODY};font-size:15px;color:${LAV};opacity:${K.prog(t, 2.0, 2.3)}">${K.esc(d.note)}</div>`;
    },
  },
  // mở đầu: thẻ lật từ cạnh ra (0,5 giây đầu của cảnh 1)
  enter(s, ctx) {
    if (s.i !== 0 || s.t >= 0.5) return null;
    const K = ctx.core;
    return { stage: { transform: `scaleX(${(0.05 + 0.95 * K.easeOut(s.t / 0.5)).toFixed(3)})` } };
  },
  // lật thẻ: nửa sau của một vòng lật (cạnh mỏng mở ra thành thẻ) trong 0,3 giây, lóe sáng ở giữa
  transition(t, s, ctx) {
    if (t >= 0.3) return null;
    const K = ctx.core, p = K.easeOut(t / 0.3);
    return { stage: { transform: `scaleX(${Math.max(0.03, p).toFixed(3)})`, filter: `brightness(${(1 + 0.8 * (1 - p)).toFixed(2)})` } };
  },
};
