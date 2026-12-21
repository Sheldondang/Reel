// Phong cách 2 · Tạp chí công nghệ: giấy ngà, tiêu đề tạp chí, ảnh trong khung trắng có bóng, số viền đỏ khổng lồ,
// chú thích đánh số, lật trang. Ý tưởng theo demo đã duyệt (demo_vhs_tapchi.html?style=mag), viết lại.
// Dùng font của khuôn: Osw (Oswald) cho tiêu đề, BVP (Be Vietnam Pro) cho chữ thường.

const RED = '#d7261e', INK = '#141414', GREY = '#555';
const HEAD = 'font-family:Osw;font-weight:700';
const BODY = 'font-family:BVP;font-weight:700;text-transform:none';
// khung ảnh trắng của từng loại cảnh: tâm, rộng, cao, góc nghiêng (độ); card nằm trong khung, rộng `card`
const FRAMES = {
  hook: { x: 270, y: 380, w: 470, h: 330, rot: -3, card: 400 },
  price: { x: 330, y: 470, w: 380, h: 270, rot: 4, card: 320 },
  specs: { x: 270, y: 330, w: 480, h: 290, rot: 0, card: 400 },
  compare: { x: 270, y: 330, w: 400, h: 270, rot: -2, card: 330 },
  stat: { x: 400, y: 760, w: 240, h: 170, rot: 6, card: 200 },
  list: { x: 270, y: 290, w: 360, h: 240, rot: 2, card: 290 },
  outro: { x: 270, y: 380, w: 420, h: 300, rot: -3, card: 350 },
};
let L = null;

const at = (top, html, extra = '') => `<div style="position:absolute;left:35px;right:35px;top:${top}px;${extra}">${html}</div>`;
const center = (top, html) => `<div style="position:absolute;left:20px;right:20px;top:${top}px;text-align:center">${html}</div>`;

function page(s, ctx) {
  const K = ctx.core, m = ctx.meta;
  return ctx.logo() +
    `<div style="position:absolute;left:35px;right:35px;top:54px;height:3px;background:${INK}"></div>` +
    `<div style="position:absolute;left:35px;top:58px;${HEAD};font-size:46px;color:${RED}">${K.esc(m.series)}</div>` +
    `<div style="position:absolute;left:35px;right:35px;top:120px;height:1px;background:${INK}"></div>` +
    `<div style="position:absolute;left:35px;top:126px;${HEAD};font-size:16px;color:${INK}">SỐ ${String(m.episode).padStart(2, '0')} · ${K.esc(m.kind)} · ${K.esc(m.year)}</div>` +
    `<div style="position:absolute;left:35px;right:35px;top:900px;height:1px;background:${INK}"></div>` +
    `<div style="position:absolute;left:35px;top:908px;${BODY};font-size:14px;color:${GREY}">reels · ${K.esc(m.brand)}</div>` +
    `<div style="position:absolute;right:35px;top:906px;${HEAD};font-size:16px;color:${GREY}">${s.i + 12}</div>`;
}
const dot = (n, size = 34) => `<span style="display:inline-flex;width:${size}px;height:${size}px;border-radius:50%;background:${RED};color:#fff;${HEAD};font-size:${Math.round(size * 0.6)}px;align-items:center;justify-content:center;flex:none">${n}</span>`;

export default {
  label: 'Tạp chí công nghệ',
  palette: 'own',
  base: '#bdb4a2',
  fonts: ['700 40px Osw', '700 40px BVP'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      // giấy ngà có hạt (hạt giống cố định), vẽ một lần
      paper: K.bake(1080, 1920, (g, w, h) => {
        g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
        const d = g.getImageData(0, 0, w, h), rnd = K.seeded('giay');
        for (let i = 0; i < d.data.length; i += 4) { const v = (rnd() - 0.5) * 14; d.data[i] += v; d.data[i + 1] += v; d.data[i + 2] += v; }
        g.putImageData(d, 0, 0);
      }),
      frames: {},
    };
    // khung trắng có bóng, vẽ sẵn một lần cho mỗi cỡ (bóng mờ không tính lại mỗi khung)
    for (const [kind, f] of Object.entries(FRAMES)) {
      const pad = 90;
      L.frames[kind] = K.bake(f.w * 2 + pad * 2, f.h * 2 + pad * 2, (g) => {
        g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 50; g.shadowOffsetY = 24; g.fillStyle = '#fff'; g.fillRect(pad, pad, f.w * 2, f.h * 2);
      });
    }
  },
  backdrop(g, T, s, ctx) {
    const K = ctx.core, f = FRAMES[s.kind], img = L.frames[s.kind];
    g.drawImage(L.paper, 0, 0);
    const k = s.kind === 'hook' ? K.backOut(K.prog(s.t, 0.1, 0.7)) : s.kind === 'stat' ? K.easeOut(K.prog(s.t, 1.2, 1.6)) : K.easeOut(K.prog(s.t, 0.05, 0.4));
    if (k <= 0) return;
    g.save(); g.translate(f.x * 2, f.y * 2); g.rotate(f.rot * Math.PI / 180); g.scale(k, k); g.drawImage(img, -img.width / 2, -img.height / 2); g.restore();
  },
  card(s, ctx) {
    const K = ctx.core, f = FRAMES[s.kind];
    const k = s.kind === 'hook' ? K.backOut(K.prog(s.t, 0.1, 0.7)) : s.kind === 'stat' ? K.easeOut(K.prog(s.t, 1.2, 1.6)) : K.easeOut(K.prog(s.t, 0.05, 0.4));
    return { x: f.x, y: f.y, w: Math.max(1, f.card * k), rot: f.rot, opacity: Math.min(1, k * 1.5) };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t, b = K.easeOut(K.prog(t, 0.6, 1.0)), r = K.easeOut(K.prog(t, 1.0, 1.4));
      return page(s, ctx) +
        `<div style="position:absolute;left:35px;right:20px;top:590px;height:120px;overflow:hidden"><div style="${HEAD};font-size:${K.fitSize(d.title.toUpperCase(), 'Osw', 700, 110, 480)}px;line-height:1.05;color:${INK};transform:translateY(${(1 - b) * 120}px)">${K.esc(d.title)}</div></div>` +
        `<div style="position:absolute;left:35px;top:730px;height:50px;width:${Math.round(440 * r)}px;background:${RED};overflow:hidden;white-space:nowrap"><span style="${HEAD};font-size:32px;line-height:50px;color:#fff;padding-left:14px;opacity:${K.prog(t, 1.2, 1.4)}">${K.esc(d.sub)}</span></div>` +
        at(800, `<div style="${BODY};font-size:20px;color:${INK};opacity:${K.prog(t, 1.4, 1.7)}">${K.esc(d.kicker)} · ${K.esc(ctx.meta.series)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t, a = K.easeOut(K.prog(t, 0.05, 0.6));
      return page(s, ctx) +
        `<div style="position:absolute;left:${20 - (1 - a) * 40}px;top:150px;${HEAD};font-size:230px;line-height:1;color:transparent;-webkit-text-stroke:3px ${RED};opacity:${a}">${K.countUp(d.year, t, 0.05, 0.8, d.year - 4)}</div>` +
        `<div style="position:absolute;left:35px;top:660px;width:5px;height:${Math.round(190 * K.easeOut(K.prog(t, 0.7, 1.1)))}px;background:${INK}"></div>` +
        at(660, `<div style="padding-left:20px"><div style="${HEAD};font-size:26px;color:${RED};opacity:${K.prog(t, 0.8, 1.0)}">${K.esc(d.kicker)}</div>
          <div style="${BODY};font-size:34px;color:${INK};opacity:${K.prog(t, 0.9, 1.1)}">${K.esc(d.yearLabel)} ${K.esc(d.year)}</div>
          <div style="${BODY};font-size:34px;color:${INK};opacity:${K.prog(t, 1.6, 1.8)}">${K.esc(d.priceLabel)} ${K.esc(d.price)}</div>
          <div style="${BODY};font-size:16px;color:${GREY};margin-top:6px;opacity:${K.prog(t, 2.2, 2.4)}">${K.esc(d.note)}</div></div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let marks = '', rows = '';
      d.items.forEach((q, i) => {
        const k = K.backOut(K.prog(t, 0.4 + i * 0.5, 0.7 + i * 0.5)), o = K.clamp(k);
        if (k <= 0) return;
        if (q.at) marks += `<div data-nocheck style="position:absolute;left:${q.at[0] - 15}px;top:${q.at[1] - 15}px;transform:scale(${k})">${dot(i + 1, 30)}</div>`;
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;align-items:center;gap:12px;padding:7px 0;border-bottom:1px solid rgba(0,0,0,.15);opacity:${o}">${dot(i + 1)}
          <span style="${BODY};font-size:${K.fitSize(q.label, 'BVP', 700, 22, 290, 13)}px;color:${INK};flex:1;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span><span style="${HEAD};font-size:28px;color:${RED};white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return page(s, ctx) + marks + at(520, rows) +
        at(862, `<div style="${BODY};font-size:16px;color:${GREY};opacity:${K.prog(t, 4.6, 5.0)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value);
      const bar = (side, st, color) => {
        const p = K.easeOut(K.prog(t, st, st + 0.9));
        return `<div style="margin-bottom:22px;opacity:${K.prog(t, st, st + 0.2)}"><div style="${HEAD};font-size:28px;color:${INK}">${K.esc(side.name)}</div>
          <div style="display:flex;align-items:center;gap:12px;margin-top:4px"><div style="height:34px;width:${Math.round(300 * (side.value / mx) * p)}px;background:${color}"></div>
          <span style="${HEAD};font-size:30px;color:${color}">${K.fmt(Math.round(side.value * p), 0, K.isYear(side.value, d.unit))} ${K.esc(d.unit)}</span></div></div>`;
      };
      const st = K.backOut(K.prog(t, 2.4, 2.8));
      return page(s, ctx) + at(500, `<div style="${HEAD};font-size:34px;color:${RED}">${K.esc(d.kicker)}</div>`) +
        at(560, bar(d.a, 0.6, RED) + bar(d.b, 1.1, '#8a8378')) +
        at(770, `<span style="display:inline-block;background:${INK};color:#fff;${HEAD};font-size:32px;padding:4px 16px;transform:scale(${st});transform-origin:left;opacity:${K.prog(t, 2.4, 2.5)}">${K.esc(d.verdict)}</span>`) +
        at(835, `<div style="${BODY};font-size:16px;color:${GREY};opacity:${K.prog(t, 3.0, 3.3)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return page(s, ctx) +
        `<div style="position:absolute;left:30px;top:130px;${HEAD};font-size:130px;line-height:1;color:${RED};opacity:${K.prog(t, 0, 0.2)}">“</div>` +
        center(170, `<div style="${HEAD};font-size:26px;color:${INK}">${K.esc(d.kicker)}</div>`) +
        center(220, `<div style="${HEAD};font-size:230px;line-height:1;color:${RED}">${K.countUp(d.value, t, 0.1, 1.4)}</div>`) +
        center(460, `<div style="${HEAD};font-size:44px;color:${INK};opacity:${K.prog(t, 0.7, 0.9)}">${K.esc(d.label)}</div>`) +
        `<div style="position:absolute;left:${270 - 110}px;top:530px;width:${Math.round(220 * K.easeOut(K.prog(t, 1.0, 1.4)))}px;height:3px;background:${INK}"></div>` +
        center(545, `<div style="${HEAD};font-size:28px;color:${GREY};opacity:${K.prog(t, 1.1, 1.3)}">${K.esc(d.from)} – ${K.esc(d.to)}</div>`) +
        `<div style="position:absolute;left:35px;width:250px;top:620px;${BODY};font-size:17px;color:${INK};opacity:${K.prog(t, 2.0, 2.3)}">${K.esc(d.note)}</div>`;
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6, o = K.prog(t, a, a + 0.25), sc = K.prog(t, a + 0.25, a + 0.45);
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid rgba(0,0,0,.15);opacity:${o}">
          <span style="${BODY};font-size:28px;color:${INK}">${K.esc(r.label)}</span>
          <span data-nocheck style="display:inline-block;width:44px;height:44px;transform:scale(${sc > 0 ? 2.2 - 1.2 * K.easeOut(sc) : 0})">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return page(s, ctx) + at(450, `<div style="${HEAD};font-size:26px;color:${INK}">${K.esc(d.kicker)}</div>`) +
        at(490, `<div style="${HEAD};font-size:66px;line-height:1;color:${RED}">${pct}${K.esc(d.stat.unit)}</div>`) +
        at(564, `<div style="${BODY};font-size:15px;color:${GREY}">${K.esc(d.stat.note)}</div>`) +
        at(610, rows) +
        at(830, `<span style="display:inline-block;background:${RED};color:#fff;${HEAD};font-size:30px;padding:3px 14px;opacity:${K.prog(t, 3.5, 3.6)}">${K.esc(d.verdict)}</span>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t, b1 = K.backOut(K.prog(t, 1.0, 1.35)), b2 = K.backOut(K.prog(t, 1.3, 1.65));
      return page(s, ctx) +
        center(590, `<div style="${HEAD};font-size:52px;line-height:1.05;color:${INK};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        center(720, `<div style="${BODY};font-size:28px;color:${INK};opacity:${K.prog(t, 0.6, 0.9)}">${K.esc(d.question)}</div>`) +
        center(772, `<div style="display:flex;justify-content:center;gap:20px"><span style="display:inline-block;background:${RED};color:#fff;${HEAD};font-size:30px;padding:6px 26px;transform:scale(${b1})">${K.esc(d.a)}</span>
          <span style="display:inline-block;border:3px solid ${INK};color:${INK};${HEAD};font-size:30px;padding:3px 26px;transform:scale(${b2})">${K.esc(d.b)}</span></div>`) +
        center(850, `<div style="${BODY};font-size:15px;color:${GREY};opacity:${K.prog(t, 2.0, 2.3)}">${K.esc(d.note)}</div>`);
    },
  },
  // lật trang: trang mới trượt vào từ phải trong 0,45 giây, mép trái có bóng
  transition(t, s, ctx, g) {
    if (t >= 0.45) return null;
    const K = ctx.core, p = K.easeInOut(t / 0.45), x = 540 * (1 - p);
    const sh = g.createLinearGradient(x * 2 - 80, 0, x * 2, 0); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = sh; g.fillRect(x * 2 - 80, 0, 80, 1920);
    return { stage: { transform: `translateX(${x.toFixed(1)}px)` } };
  },
};
