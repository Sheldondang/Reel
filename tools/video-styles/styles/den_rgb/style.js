// Phong cách · Đèn RGB: khung LED bo góc quanh card đổi màu chạy vòng, dải đèn trên và dưới, chữ cầu vồng.
// Màu đổi theo bước 12 lần mỗi giây để video không quá nặng. Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=rgb).

const TITLE = 'font-family:TBungee;font-weight:700';
const BODY = 'font-family:TLexend;font-weight:700';
const WHITE = '#ffffff', DIM = '#a9a9c0';
const STEP_HZ = 12;
const FRAME = { x: 40, y: 120, w: 460, h: 330, r: 26 }; // khung LED trên trang 540×960
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:30px;right:30px;top:${top}px;${css}">${html}</div>`;
const hueAt = (T) => (Math.floor(T * STEP_HZ) * 9) % 360;
// chữ cầu vồng: dải màu chạy theo thời gian
const rainbow = (T) => `background:linear-gradient(90deg,hsl(${hueAt(T)},100%,62%),hsl(${(hueAt(T) + 90) % 360},100%,62%),hsl(${(hueAt(T) + 180) % 360},100%,62%),hsl(${(hueAt(T) + 270) % 360},100%,62%));-webkit-background-clip:text;background-clip:text;color:transparent`;

export default {
  label: 'Đèn RGB',
  palette: 'own',
  base: '#050508',
  fonts: ['700 40px TBungee', '700 40px TLexend'],
  setup(ctx) {
    const K = ctx.core;
    L = { bg: K.bake(1080, 1920, (g) => { g.fillStyle = '#050508'; g.fillRect(0, 0, 1080, 1920); const v = g.createRadialGradient(540, 570, 40, 540, 570, 700); v.addColorStop(0, 'rgba(80,80,140,.25)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 1080, 1920); }) };
  },
  // khung LED: viền bo góc tô dải màu xoay theo bước, quầng sáng mờ; dải đèn trên và dưới màn
  backdrop(g, T) {
    g.drawImage(L.bg, 0, 0);
    const h = hueAt(T), X = FRAME.x * 2, Y = FRAME.y * 2, W = FRAME.w * 2, H = FRAME.h * 2, R = FRAME.r * 2;
    const grad = g.createConicGradient((h * Math.PI) / 180, X + W / 2, Y + H / 2);
    for (let k = 0; k <= 6; k++) grad.addColorStop(k / 6, `hsl(${(k * 60) % 360},100%,60%)`);
    g.strokeStyle = grad; g.globalAlpha = 0.25; g.lineWidth = 34; g.beginPath(); g.roundRect(X, Y, W, H, R); g.stroke();
    g.globalAlpha = 1; g.lineWidth = 10; g.beginPath(); g.roundRect(X, Y, W, H, R); g.stroke();
    for (let i = 0; i < 36; i++) { g.fillStyle = `hsl(${(h + i * 10) % 360},100%,58%)`; g.fillRect(i * 30 + 3, 0, 24, 12); g.fillRect(i * 30 + 3, 1908, 24, 12); }
  },
  card() { return { x: 270, y: FRAME.y + FRAME.h / 2, w: 400 }; },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return top(ctx) +
        at(500, `<div style="${TITLE};font-size:${K.fitSize(d.title.toUpperCase(), 'TBungee', 700, 60, 480)}px;line-height:1.1;text-align:center;white-space:nowrap;${rainbow(s.T)};opacity:${K.prog(t, 0.4, 0.8)}">${K.esc(d.title)}</div>`) +
        at(585, `<div style="${BODY};font-size:${K.fitSize(d.sub.toUpperCase(), 'TLexend', 700, 26, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap;opacity:${K.prog(t, 1.0, 1.4)}">${K.esc(d.sub)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return top(ctx) + at(490, `<div style="${BODY};font-size:20px;color:${DIM};text-align:center">${K.esc(d.kicker)}</div>`) +
        at(520, `<div style="${TITLE};font-size:90px;line-height:1;text-align:center;${rainbow(s.T)}">${K.countUp(d.year, t, 0.3, 1.2, d.year - 10)}</div>`) +
        at(630, `<div style="${BODY};font-size:20px;color:${DIM};text-align:center;opacity:${K.prog(t, 1.3, 1.6)}">${K.esc(d.priceLabel)}</div>`) +
        at(660, `<div style="${TITLE};font-size:${K.fitSize(d.price, 'TBungee', 700, 44, 480)}px;color:${WHITE};text-align:center;white-space:nowrap;opacity:${K.prog(t, 1.6, 1.9)}">${K.esc(d.price)}</div>`) +
        at(730, `<div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};text-align:center;opacity:${K.prog(t, 2.3, 2.7)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px;opacity:${K.prog(t, 0.3 + i * 0.5, 0.5 + i * 0.5)}">
          <span style="${BODY};font-size:${K.fitSize(q.label, 'TLexend', 700, 18, 260, 12)}px;color:${DIM};white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span>
          <span style="${TITLE};font-size:${K.fitSize(`${v}${q.unit}`, 'TBungee', 700, 28, 200, 13)}px;white-space:nowrap;${rainbow(s.T + i * 0.4)}">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return top(ctx) + at(485, `<div style="${BODY};font-size:20px;color:${WHITE};text-align:center;margin-bottom:10px">${K.esc(d.kicker)}</div>${rows}`) +
        at(780, `<div style="${BODY};font-size:14px;color:${DIM};text-align:center;opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1, h = hueAt(s.T);
      const side = (q, st, hue) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:16px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${BODY};font-size:19px;color:${WHITE}"><span style="white-space:nowrap;font-size:${K.fitSize(q.name, 'TLexend', 700, 19, 270, 12)}px">${K.esc(q.name)}</span><span style="white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:10px;margin-top:6px;border-radius:5px;background:rgba(255,255,255,.1)"><div style="height:10px;border-radius:5px;width:${(q.value / mx) * 100 * p}%;background:linear-gradient(90deg,hsl(${hue},100%,60%),hsl(${(hue + 120) % 360},100%,60%))"></div></div></div>`;
      };
      return top(ctx) + at(490, `<div style="${BODY};font-size:${K.fitSize(d.kicker, 'TLexend', 700, 20, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap;margin-bottom:12px">${K.esc(d.kicker)}</div>` + side(d.a, 0.4, h) + side(d.b, 0.9, (h + 180) % 360)) +
        at(670, `<div style="${TITLE};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBungee', 700, 28, 480, 12)}px;text-align:center;white-space:nowrap;${rainbow(s.T)};opacity:${K.prog(t, 2.0, 2.3)}">${K.esc(d.verdict)}</div>`) +
        at(720, `<div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};text-align:center;opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return top(ctx) + at(480, `<div style="${BODY};font-size:${K.fitSize(d.kicker, 'TLexend', 700, 20, 480, 12)}px;color:${DIM};text-align:center;white-space:nowrap">${K.esc(d.kicker)}</div>`) +
        at(510, `<div style="${TITLE};font-size:120px;line-height:1;text-align:center;${rainbow(s.T)}">${K.countUp(d.value, t, 0.3, 1.4)}</div>`) +
        at(640, `<div style="${BODY};font-size:${K.fitSize(d.label, 'TLexend', 700, 26, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap">${K.esc(d.label)}</div>`) +
        at(680, `<div style="${BODY};font-size:18px;color:${DIM};text-align:center">${K.esc(d.from)} – ${K.esc(d.to)}</div>`) +
        at(715, `<div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};text-align:center;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;opacity:${K.prog(t, a, a + 0.25)}"><span style="${BODY};font-size:${K.fitSize(r.label, 'TLexend', 700, 21, 380, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:30px;height:30px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return top(ctx) +
        at(485, `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${BODY};font-size:${K.fitSize(d.kicker, 'TLexend', 700, 18, 240, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${TITLE};font-size:${K.fitSize(pct + d.stat.unit, 'TBungee', 700, 40, 220, 16)}px;white-space:nowrap;${rainbow(s.T)}">${pct}${K.esc(d.stat.unit)}</span></div>`) +
        at(535, `<div style="${BODY};font-size:13px;line-height:1.35;color:${DIM}">${K.esc(d.stat.note)}</div>`) +
        at(585, rows) +
        at(720, `<div style="${TITLE};font-size:${K.fitSize(d.verdict.toUpperCase(), 'TBungee', 700, 28, 480, 12)}px;text-align:center;white-space:nowrap;${rainbow(s.T)};opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t, h = hueAt(s.T);
      const opt = (x, hue, st) => `<span style="display:inline-block;border:2px solid hsl(${hue},100%,60%);border-radius:10px;padding:6px 20px;margin:0 8px;${BODY};font-size:${K.fitSize(x, 'TLexend', 700, 22, 150, 12)}px;color:${WHITE};white-space:nowrap;box-shadow:0 0 12px hsl(${hue},100%,50%);opacity:${K.prog(t, st, st + 0.3)}">${K.esc(x)}</span>`;
      return top(ctx) +
        at(490, `<div style="${TITLE};font-size:40px;line-height:1.15;text-align:center;${rainbow(s.T)};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(600, `<div style="${BODY};font-size:${K.fitSize(d.question, 'TLexend', 700, 22, 480, 12)}px;color:${WHITE};text-align:center;white-space:nowrap">${K.esc(d.question)}</div>`) +
        at(648, `<div style="text-align:center">${opt(d.a, h, 1.0)}${opt(d.b, (h + 180) % 360, 1.3)}</div>`) +
        at(715, `<div style="${BODY};font-size:13px;color:${DIM};text-align:center;opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // chuyển cảnh: chớp trắng rồi tắt dần trong 0,2 giây, như đèn đổi chế độ
  transition(t, s, ctx, g) {
    if (t >= 0.2) return null;
    g.fillStyle = `rgba(255,255,255,${(0.7 * (1 - t / 0.2)).toFixed(4)})`; g.fillRect(0, 0, 1080, 1920);
    return null;
  },
};

function top(ctx) {
  const K = ctx.core;
  return ctx.logo('top:34px') + `<div style="position:absolute;left:30px;right:100px;top:52px;${BODY};font-size:${K.fitSize(`${ctx.meta.series} #${ctx.meta.episode}`, 'TLexend', 700, 20, 400, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>`;
}
