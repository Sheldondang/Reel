// Phong cách · Đập hộp: thùng carton, dao rạch băng keo, card bay lên phát sáng, nhãn giá treo, thẻ thông số như nhãn
// dán. Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=unbox), viết lại.

const HEAD = 'font-family:TBevn;font-weight:700';
const BODY = 'font-family:BVP;font-weight:700;text-transform:none';
const INK = '#2b1d10', CARD = '#fffdf6', TAPE = 'rgba(214,190,140,.92)', RED = '#d6402b';
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:30px;right:30px;top:${top}px;${css}">${html}</div>`;
// nhãn dán trắng hơi nghiêng, bật lên khi xuất hiện
const sticker = (html, rot, k, css = '') => `<div style="display:inline-block;background:${CARD};border-radius:6px;padding:10px 14px;box-shadow:0 6px 12px rgba(0,0,0,.35);transform:rotate(${rot}deg) scale(${+k.toFixed(3)});${css}">${html}</div>`;

export default {
  label: 'Đập hộp',
  palette: 'own',
  base: '#8a6238',
  fonts: ['700 40px TBevn', '700 40px BVP'],
  setup(ctx) {
    const K = ctx.core, r = K.seeded('box');
    L = {
      box: K.bake(1080, 1920, (g) => {
        g.fillStyle = '#a77a48'; g.fillRect(0, 0, 1080, 1920);
        for (let i = 0; i < 1600; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '60,35,10' : '230,200,150'},${0.04 + r() * 0.06})`; g.lineWidth = 1; const x = r() * 1080, y = r() * 1920; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 40 - 20, y + r() * 6 - 3); g.stroke(); }
        // lòng thùng tối và nắp gấp
        g.fillStyle = '#5a3c1c'; g.fillRect(90, 260, 900, 560);
        const sh = g.createLinearGradient(0, 260, 0, 820); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,.1)'); g.fillStyle = sh; g.fillRect(90, 260, 900, 560);
        g.fillStyle = '#b98a55'; g.beginPath(); g.moveTo(90, 260); g.lineTo(0, 170); g.lineTo(0, 900); g.lineTo(90, 820); g.fill();
        g.beginPath(); g.moveTo(990, 260); g.lineTo(1080, 170); g.lineTo(1080, 900); g.lineTo(990, 820); g.fill();
      }),
      glow: K.bake(1080, 1920, (g) => { const h = g.createRadialGradient(540, 560, 20, 540, 560, 520); h.addColorStop(0, 'rgba(255,240,190,.55)'); h.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = h; g.fillRect(0, 0, 1080, 1920); }),
    };
  },
  backdrop(g, T, s, ctx) {
    g.drawImage(L.box, 0, 0);
    const k = s.kind === 'hook' ? ctx.core.prog(s.t, 1.4, 2.2) : 1;
    if (k > 0) { g.globalAlpha = k; g.drawImage(L.glow, 0, 0); g.globalAlpha = 1; }
  },
  // mở đầu: card nằm trong thùng rồi bay lên sau khi băng keo bị rạch
  card(s, ctx) {
    const K = ctx.core;
    if (s.kind === 'hook') { const p = K.backOut(K.prog(s.t, 1.4, 2.3)); return { x: 270, y: K.lerp(380, 280, p), w: K.lerp(300, 400, p), filter: `brightness(${(0.55 + 0.45 * K.prog(s.t, 1.4, 2.0)).toFixed(2)})` }; }
    return { x: 270, y: 280, w: 400 };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t, cut = K.easeInOut(K.prog(t, 0.3, 1.3)), open = K.prog(t, 1.3, 1.6);
      // băng keo dọc giữa nắp: dao rạch từ trên xuống, hai mép tách ra
      const tape = open < 1 ? `<div data-nocheck style="position:absolute;left:${246 - 30 * open}px;width:24px;top:130px;height:280px;background:${TAPE}"></div><div data-nocheck style="position:absolute;left:${270 + 30 * open}px;width:24px;top:130px;height:280px;background:${TAPE}"></div>
        <div data-nocheck style="position:absolute;left:268px;width:4px;top:130px;height:${280 * cut}px;background:rgba(60,35,10,.7)"></div>` : '';
      const flaps = open < 1 ? `<div data-nocheck style="position:absolute;left:45px;width:225px;top:130px;height:280px;background:#b98a55;transform-origin:left;transform:scaleX(${+(1 - open).toFixed(3)})"></div><div data-nocheck style="position:absolute;left:270px;width:225px;top:130px;height:280px;background:#b98a55;transform-origin:right;transform:scaleX(${(1 - open).toFixed(3)})"></div>` : '';
      return ctx.logo() + top(ctx) + flaps + tape +
        at(470, `<div style="${HEAD};font-size:${K.fitSize(d.title.toUpperCase(), 'TBevn', 700, 62, 480)}px;line-height:1.05;color:${CARD};text-align:center;white-space:nowrap;text-shadow:0 4px 10px rgba(0,0,0,.5);opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.title)}</div>`) +
        at(550, `<div style="text-align:center">${sticker(`<span style="${BODY};font-size:${K.fitSize(d.sub, 'BVP', 700, 22, 380, 12)}px;color:${INK};white-space:nowrap">${K.esc(d.sub)}</span>`, -2, K.backOut(K.prog(t, 2.4, 2.8)))}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t, sw = Math.sin(s.t * 3) * 3 * (1 - K.prog(t, 0, 3));
      // nhãn giá treo bằng dây, lắc nhẹ rồi đứng yên
      return ctx.logo() + top(ctx) +
        `<svg data-nocheck style="position:absolute;left:0;top:0" width="540" height="960"><line x1="270" y1="400" x2="270" y2="470" stroke="${CARD}" stroke-width="2" opacity="${K.prog(t, 0.3, 0.5)}"/></svg>` +
        `<div style="position:absolute;left:105px;width:330px;top:470px;transform-origin:50% 0;transform:rotate(${sw.toFixed(2)}deg) scale(${+K.backOut(K.prog(t, 0.3, 0.7)).toFixed(3)});background:${CARD};border-radius:10px;padding:18px 20px;box-shadow:0 10px 20px rgba(0,0,0,.4);text-align:center">
           <div style="width:14px;height:14px;border-radius:50%;border:3px solid #a77a48;margin:-6px auto 8px"></div>
           <div style="${BODY};font-size:16px;color:#7a6a58">${K.esc(d.yearLabel)} ${K.countUp(d.year, t, 0.5, 1.2, d.year - 10)}</div>
           <div style="${BODY};font-size:16px;color:#7a6a58;margin-top:6px">${K.esc(d.priceLabel)}</div>
           <div style="${HEAD};font-size:${K.fitSize(d.price, 'TBevn', 700, 50, 290)}px;color:${RED};white-space:nowrap">${K.esc(d.price)}</div></div>` +
        at(700, `<div style="${BODY};font-size:13px;line-height:1.4;color:${CARD};text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.6);opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let tags = '';
      d.items.forEach((q, i) => {
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value, k = K.backOut(K.prog(t, 0.3 + i * 0.5, 0.6 + i * 0.5));
        tags += `<div style="margin-bottom:10px;text-align:${i % 2 ? 'right' : 'left'}">${sticker(`<span style="${BODY};font-size:${K.fitSize(`${q.label} ${v}${q.unit}`, 'BVP', 700, 20, 390, 12)}px;color:${INK};white-space:nowrap">${K.esc(q.label)} <span style="color:${RED}">${K.esc(v)}${K.esc(q.unit)}</span></span>`, i % 2 ? 1.5 : -1.5, Math.max(0, k))}</div>`;
      });
      return ctx.logo() + top(ctx) + at(440, tags) +
        at(745, `<div style="${BODY};font-size:14px;color:${CARD};text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.6);opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;${BODY};font-size:18px;color:${INK}"><span style="white-space:nowrap">${K.esc(q.name)}</span><span style="white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, q.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:14px;margin-top:5px;border-radius:7px;background:#eadfca"><div style="height:14px;border-radius:7px;width:${(q.value / mx) * 100 * p}%;background:${c}"></div></div></div>`;
      };
      return ctx.logo() + top(ctx) +
        at(440, sticker(`<div style="width:440px"><div style="${HEAD};font-size:${K.fitSize(d.kicker.toUpperCase(), 'TBevn', 700, 20, 440, 12)}px;color:${INK};white-space:nowrap;margin-bottom:12px">${K.esc(d.kicker)}</div>${side(d.a, 0.5, RED)}${side(d.b, 1.0, '#8c7a62')}
          <div style="${HEAD};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBevn', 700, 26, 440, 12)}px;color:${RED};white-space:nowrap;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.verdict)}</div></div>`, -1, K.backOut(K.prog(t, 0.2, 0.5)))) +
        at(690, `<div style="${BODY};font-size:13px;line-height:1.4;color:${CARD};text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.6);opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return ctx.logo() + top(ctx) +
        at(430, `<div style="text-align:center">${sticker(`<div style="width:400px;text-align:center"><div style="${BODY};font-size:${K.fitSize(d.kicker, 'BVP', 700, 18, 400, 12)}px;color:#7a6a58;white-space:nowrap">${K.esc(d.kicker)}</div>
          <div style="${HEAD};font-size:110px;line-height:1;color:${RED}">${K.countUp(d.value, t, 0.4, 1.4)}</div>
          <div style="${HEAD};font-size:${K.fitSize(d.label.toUpperCase(), 'TBevn', 700, 26, 400, 12)}px;color:${INK};white-space:nowrap">${K.esc(d.label)}</div>
          <div style="${BODY};font-size:17px;color:#7a6a58;margin-top:4px">${K.esc(d.from)} – ${K.esc(d.to)}</div></div>`, 1.5, K.backOut(K.prog(t, 0.2, 0.5)))}</div>`) +
        at(700, `<div style="${BODY};font-size:13px;line-height:1.4;color:${CARD};text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.6);opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;opacity:${K.prog(t, a, a + 0.25)}"><span style="${BODY};font-size:${K.fitSize(r.label, 'BVP', 700, 20, 360, 12)}px;color:${INK};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:30px;height:30px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return ctx.logo() + top(ctx) +
        at(430, sticker(`<div style="width:440px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${HEAD};font-size:${K.fitSize(d.kicker.toUpperCase(), 'TBevn', 700, 18, 230, 12)}px;color:${INK};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${HEAD};font-size:${K.fitSize(pct + d.stat.unit, 'TBevn', 700, 40, 200, 16)}px;color:${RED};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</span></div>
          <div style="${BODY};font-size:12px;line-height:1.35;color:#7a6a58;margin:4px 0 8px">${K.esc(d.stat.note)}</div>${rows}</div>`, -1, K.backOut(K.prog(t, 0.2, 0.5)))) +
        at(700, `<div style="text-align:center;opacity:${K.prog(t, 3.5, 3.8)}"><span style="display:inline-block;background:${RED};color:${CARD};${HEAD};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBevn', 700, 26, 420, 12)}px;padding:6px 18px;border-radius:6px;white-space:nowrap">${K.esc(d.verdict)}</span></div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const opt = (x, c, st) => `<span style="display:inline-block;background:${c};color:${CARD};${HEAD};font-size:${K.fitSize(x.toUpperCase(), 'TBevn', 700, 24, 150, 12)}px;padding:8px 20px;border-radius:8px;margin:0 8px;white-space:nowrap;transform:scale(${+K.backOut(K.prog(t, st, st + 0.35)).toFixed(3)})">${K.esc(x)}</span>`;
      return ctx.logo() + top(ctx) +
        at(440, `<div style="${HEAD};font-size:42px;line-height:1.1;color:${CARD};text-align:center;text-shadow:0 4px 10px rgba(0,0,0,.5);opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(555, `<div style="${BODY};font-size:${K.fitSize(d.question, 'BVP', 700, 22, 480, 12)}px;color:${CARD};text-align:center;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,.6)">${K.esc(d.question)}</div>`) +
        at(600, `<div style="text-align:center">${opt(d.a, RED, 1.0)}${opt(d.b, INK, 1.3)}</div>`) +
        at(670, `<div style="${BODY};font-size:13px;color:${CARD};text-align:center;text-shadow:0 1px 3px rgba(0,0,0,.6);opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // chuyển cảnh: rung thùng và thu từ 1,06 về 1 trong 0,25 giây
  transition(t, s, ctx) {
    if (t >= 0.25) return null;
    const p = 1 - t / 0.25;
    return { stage: { transform: `scale(${(1 + 0.06 * p).toFixed(3)}) rotate(${(Math.sin(t * 90) * 1.5 * p).toFixed(2)}deg)` } };
  },
};

function top(ctx) {
  const K = ctx.core;
  return `<div style="position:absolute;left:30px;right:100px;top:44px;${HEAD};font-size:${K.fitSize(`${ctx.meta.series} #${ctx.meta.episode}`, 'TBevn', 700, 22, 400, 12)}px;color:${CARD};white-space:nowrap;text-shadow:0 2px 4px rgba(0,0,0,.5)">${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>`;
}
