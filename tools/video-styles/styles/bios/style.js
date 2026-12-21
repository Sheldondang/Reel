// Phong cách 3 · BIOS khởi động: nền đen chữ trắng, dò linh kiện "OK", màn SETUP xanh cho số liệu lớn và cảnh kết.
// Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=bios), viết lại. Chỉ gợi kiểu màn hình khởi động, ghi thương hiệu
// của kênh, không giả một hãng BIOS thật.

const FG = '#d8d8d8', DIM = '#9a9a9a', BRIGHT = '#ffffff', OK = '#7dff7d', ERR = '#ff5555';
const BLUE = '#0000a8', GREY = '#a8a8a8', YELLOW = '#ffff55', CYAN = '#00a8a8', LIGHT = '#a8a8ff';
const MONO = 'font-family:SMono,monospace;font-weight:700';
const SETUP = new Set(['stat', 'outro']); // hai cảnh này là màn SETUP xanh
let L = null;

const line = (top, html, size = 22, color = FG, left = 24) => `<div style="position:absolute;left:${left}px;right:24px;top:${top}px;${MONO};font-size:${size}px;color:${color}">${html}</div>`;
const cursorOn = (s) => Math.floor(s.T * 2.5) % 2 === 1;
const cursor = (s) => (cursorOn(s) ? `<span style="display:inline-block;width:14px;height:5px;background:${FG};margin-left:4px"></span>` : '');

function post(s, ctx) {
  const K = ctx.core;
  return ctx.logo() +
    line(52, `${K.esc(ctx.meta.series)} BIOS v${K.esc(ctx.meta.year)}`, 20, FG) +
    line(80, `Copyright (C) ${K.esc(ctx.meta.brand)}`, 16, DIM) +
    line(900, 'Nhấn DEL để vào SETUP', 18, DIM);
}
function setup(s, ctx, title) {
  const K = ctx.core;
  return `<div style="position:absolute;left:0;right:0;top:14px;text-align:center;${MONO};font-size:22px;color:${BLUE}">${K.esc(title)}</div>` + ctx.logo('top:70px');
}
// một dòng "nhãn ..... giá trị" (nhãn dài thì xuống dòng, chấm nối co lại)
const row = (label, value, color = FG, valueColor = BRIGHT) => `<div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:12px;color:${color}">
  <span>${label}</span><span style="flex:1;border-bottom:3px dotted ${DIM};margin-bottom:7px;min-width:16px"></span><span style="white-space:nowrap;color:${valueColor}">${value}</span></div>`;

export default {
  label: 'BIOS khởi động',
  palette: 'own',
  base: '#000',
  fonts: ['700 40px SMono'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      setup: K.bake(1080, 1920, (g) => {
        g.fillStyle = BLUE; g.fillRect(0, 0, 1080, 1920); g.fillStyle = GREY; g.fillRect(0, 0, 1080, 100);
        g.strokeStyle = '#e8e8e8'; g.lineWidth = 4; g.strokeRect(40, 200, 1000, 1460); g.fillStyle = CYAN; g.fillRect(0, 1720, 1080, 200);
      }),
      scan: K.scanlines(1080, 1920, 6, 2, 0.12),
      vig: K.vignette(1080, 1920, 0.4, 0.5),
    };
  },
  backdrop(g, T, s) {
    if (SETUP.has(s.kind)) g.drawImage(L.setup, 0, 0); else { g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1920); }
  },
  // card nhỏ góc phải như ảnh thiết bị được dò thấy; màn SETUP không có card
  card(s) {
    if (SETUP.has(s.kind)) return null;
    return { x: 400, y: 250, w: 220, filter: 'saturate(.8) contrast(1.1)' };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const L1 = 'Đang dò thiết bị đồ họa ...', L2 = d.title, L3 = `Trạng thái: ${d.sub}`, L4 = `Hồ sơ ${d.kicker} ... OK`;
      return post(s, ctx) +
        line(400, K.esc(K.typed(L1, t, 0.2, 40)), 22) +
        line(440, K.esc(K.typed(L2, t, 0.8, 30)), 44, BRIGHT, 44) +
        line(510, K.esc(K.typed(L3, t, 1.4, 30)), 22, FG, 44) +
        line(560, K.esc(K.typed(L4, t, 2.2, 40)) + cursor(s), 22, OK);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const yr = K.prog(t, 0.2, 0.3) ? K.countUp(d.year, t, 0.3, 1.2, d.year - 10) : '';
      return post(s, ctx) +
        line(400, row(K.esc(K.typed(d.yearLabel, t, 0.1, 30)), yr), 24) +
        line(450, row(K.esc(K.typed(d.priceLabel, t, 1.4, 30)), K.prog(t, 2.0, 2.05) ? K.esc(d.price) : ''), 24) +
        line(510, K.esc(K.typed(`Nguồn: ${d.note}`, t, 2.6, 50)) + cursor(s), 16, DIM);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.3 + i * 0.6, shown = K.typed(q.label, t, a, 40);
        if (!shown) return;
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value, ok = K.prog(t, a + 0.45, a + 0.5) >= 1;
        rows += row(`<span style="white-space:nowrap;font-size:${K.fitSize(q.label, 'SMono', 700, 22, 250, 12)}px">${K.esc(shown)}</span>`, ok ? `${K.esc(v)}${K.esc(q.unit)} <span style="color:${OK}">OK</span>` : '');
      });
      return post(s, ctx) + line(400, rows, 22) + line(860, K.esc(K.typed(d.footer, t, 4.6, 30)), 16, DIM);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value), W = 14;
      const bar = (side, st) => {
        const p = K.easeOut(K.prog(t, st, st + 0.9)), n = Math.round(W * (side.value / mx) * p);
        return `<div style="margin-bottom:16px;opacity:${K.prog(t, st, st + 0.1)}"><div>${K.esc(side.name)}</div>
          <div style="color:${BRIGHT}">[${'#'.repeat(n)}${'.'.repeat(W - n)}] ${K.fmt(Math.round(side.value * p), 0, K.isYear(side.value, d.unit))} ${K.esc(d.unit)}</div></div>`;
      };
      return post(s, ctx) + line(400, `So sánh: ${K.esc(d.kicker)}`, 22, YELLOW) +
        line(450, bar(d.a, 0.6) + bar(d.b, 1.1), 22) +
        line(620, `<span style="background:${FG};color:#000;padding:2px 10px">${K.esc(K.typed(d.verdict, t, 2.4, 25))}</span>`, 26) +
        line(680, K.esc(d.note), 16, DIM);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return setup(s, ctx, `${ctx.meta.series} BIOS SETUP`) +
        line(130, `> ${K.esc(d.kicker)}`, 22, YELLOW, 44) +
        `<div style="position:absolute;left:0;right:0;top:250px;text-align:center;${MONO};font-size:190px;line-height:1;color:${YELLOW}">${K.countUp(d.value, t, 0.3, 1.1)}</div>` +
        `<div style="position:absolute;left:0;right:0;top:450px;text-align:center;${MONO};font-size:34px;color:#e8e8e8;opacity:${K.prog(t, 0.6, 0.8)}">${K.esc(d.label)}</div>` +
        `<div style="position:absolute;left:0;right:0;top:510px;text-align:center;${MONO};font-size:26px;color:${LIGHT};opacity:${K.prog(t, 0.9, 1.1)}">${K.esc(d.from)} -> ${K.esc(d.to)}</div>` +
        line(600, K.esc(d.note), 16, '#e8e8e8', 44) +
        `<div style="position:absolute;left:0;right:0;top:885px;text-align:center;${MONO};font-size:18px;color:#000">F10: Lưu &amp; Thoát   ESC: Về lại ${K.esc(ctx.meta.year)}</div>`;
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6, shown = K.typed(r.label, t, a, 40);
        if (!shown) return;
        const done = K.prog(t, a + 0.35, a + 0.4) >= 1;
        rows += row(K.esc(shown), done ? (r.ok ? `<span style="color:${OK}">[ OK ]</span>` : `<span style="color:${ERR}">[LỖI]</span>`) : '');
      });
      return post(s, ctx) + line(400, row(K.esc(d.kicker), `${pct}${K.esc(d.stat.unit)}`, FG, YELLOW), 22) +
        line(440, K.esc(d.stat.note), 15, DIM) +
        line(500, rows, 24) +
        line(700, K.prog(t, 3.5, 3.55) ? `<span style="background:${FG};color:#000;padding:2px 10px">${K.esc(d.verdict)}</span>` : '', 28);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t, sel = Math.floor(s.T * 2) % 2 === 0;
      const opt = (txt, on) => `<span style="display:inline-block;padding:4px 18px;background:${on ? CYAN : 'transparent'};color:${on ? '#000' : '#e8e8e8'};border:2px solid #e8e8e8">${K.esc(txt)}</span>`;
      return setup(s, ctx, `${ctx.meta.series} BIOS SETUP`) +
        `<div style="position:absolute;left:44px;right:44px;top:150px;${MONO};font-size:44px;line-height:1.15;color:${YELLOW};opacity:${K.prog(t, 0.2, 0.4)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>` +
        line(560, K.esc(K.typed(d.question, t, 0.6, 30)), 28, '#e8e8e8', 44) +
        line(620, K.prog(t, 1.0, 1.05) ? `${opt(d.a, sel)}  ${opt(d.b, !sel)}` : '', 28, '#e8e8e8', 44) +
        line(700, K.esc(d.note), 16, '#e8e8e8', 44) +
        `<div style="position:absolute;left:0;right:0;top:885px;text-align:center;${MONO};font-size:18px;color:#000">Lên/Xuống: Chọn   ENTER: Bình luận</div>`;
    },
  },
  overlay(g) { g.drawImage(L.scan, 0, 0); g.drawImage(L.vig, 0, 0); },
  // màn hình CRT bật lại: tối hẳn 0,08 giây, rồi một vệt sáng ngang mở ra thành cả màn trong 0,3 giây
  transition(t, s, ctx, g) {
    if (t >= 0.3) return null;
    if (t < 0.08) { g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1920); return null; }
    const K = ctx.core, p = K.easeOut(K.prog(t, 0.08, 0.3));
    return { stage: { transform: `scaleY(${Math.max(0.01, p).toFixed(3)})`, filter: `brightness(${(1 + 1.5 * (1 - p)).toFixed(2)})` } };
  },
};
