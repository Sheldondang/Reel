// Phong cách · Biên lai in: máy in nhiệt nhả biên lai từng dòng, gạch ngang, dòng tổng, dấu đỏ. Chỉ ghi "HÓA ĐƠN MINH
// HỌA" và thương hiệu của kênh, không mô phỏng cửa hàng thật. Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=receipt).

const MONO = 'font-family:SMono,monospace;font-weight:700';
const INK = '#26221c', DIM = '#6b645a', PAPER = '#fbfaf5', RED = '#c8322a';
const R = { left: 40, right: 40, top: 214 }; // biên lai trên trang 540×960, mép trên ở khe máy in
const LH = 34; // một dòng in
let L = null;

const DASH = '-'.repeat(30);
const line = (txt, css = '') => `<div style="height:${LH}px;line-height:${LH}px;white-space:nowrap;overflow:hidden;${css}">${txt}</div>`;
// nhãn bên trái, giá trị bên phải
const pair = (K, label, value, size = 20) => `<div style="display:flex;justify-content:space-between;gap:8px;height:${LH}px;line-height:${LH}px;font-size:${size}px"><span style="white-space:nowrap;overflow:hidden;font-size:${K.fitSize(label, 'SMono', 700, size, 250, 12)}px">${K.esc(label)}</span><span style="white-space:nowrap">${value}</span></div>`;
// dấu đỏ đóng ở cuối tờ biên lai (dòng cuối cùng được in): phóng to rồi đập xuống
const stamp = (txt, K, t, a) => {
  const p = K.prog(t, a, a + 0.18), k = p < 1 ? 2 - K.easeOut(p) : 1;
  return `<div style="height:64px;display:flex;align-items:center;justify-content:center">${K.prog(t, a, a + 0.01) ? `<span data-nocheck style="display:inline-block;transform:rotate(-8deg) scale(${+k.toFixed(3)});border:3px solid ${RED};border-radius:6px;padding:4px 18px;font-family:Osw;font-weight:700;font-size:30px;letter-spacing:2px;color:${RED};white-space:nowrap;opacity:${0.85 * K.prog(t, a, a + 0.05)}">${txt}</span>` : ''}</div>`;
};

export default {
  label: 'Biên lai in',
  palette: 'own',
  base: '#2b2a2e',
  fonts: ['700 40px SMono', '700 40px Osw'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      desk: K.bake(1080, 1920, (g) => {
        const r = g.createLinearGradient(0, 0, 0, 1920); r.addColorStop(0, '#3a383e'); r.addColorStop(1, '#1d1c20'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920);
        // máy in: thân xám, khe đen
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(70, 330, 940, 120);
        g.fillStyle = '#5b5960'; g.fillRect(60, 300, 960, 130); g.fillStyle = '#48464c'; g.fillRect(60, 300, 960, 20);
        g.fillStyle = '#121114'; g.fillRect(120, 410, 840, 22);
        g.fillStyle = '#7dff7d'; g.beginPath(); g.arc(950, 420, 10, 0, Math.PI * 2); g.fill();
      }),
    };
  },
  backdrop(g) { g.drawImage(L.desk, 0, 0); },
  // card nhỏ phía trên máy in, như món hàng đặt trên quầy
  card() { return { x: 270, y: 92, w: 230 }; },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core;
      return receipt(s, ctx, [
        line(K.esc(ctx.meta.brand.toUpperCase()), 'text-align:center;font-size:24px'),
        line('HÓA ĐƠN MINH HỌA', 'text-align:center;font-size:18px'),
        line(`${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}`, 'text-align:center;font-size:17px;color:' + DIM),
        line(DASH, `color:${DIM}`),
        line(K.esc(d.title), `font-size:${K.fitSize(d.title, 'SMono', 700, 36, 420, 12)}px;height:48px;line-height:48px`),
        line(K.esc(d.sub), `font-size:${K.fitSize(d.sub, 'SMono', 700, 19, 420, 12)}px`),
        line(DASH, `color:${DIM}`),
      ]);
    },
    price(s, d, ctx) {
      const K = ctx.core;
      return receipt(s, ctx, [
        line(K.esc(d.kicker), 'font-size:18px;color:' + DIM),
        pair(K, d.yearLabel, String(d.year)),
        pair(K, d.priceLabel, ''),
        line(K.esc(d.price), `text-align:right;font-size:${K.fitSize(d.price, 'SMono', 700, 36, 420, 12)}px;height:48px;line-height:48px`),
        line(DASH, `color:${DIM}`),
        `<div style="font-size:14px;line-height:1.4;color:${DIM};white-space:normal;max-height:${LH * 2}px;overflow:hidden">${K.esc(d.note)}</div>`,
      ]);
    },
    specs(s, d, ctx) {
      const K = ctx.core;
      return receipt(s, ctx, [
        line(K.esc(d.kicker), 'font-size:18px;color:' + DIM),
        ...d.items.map(q => pair(K, q.label, `${K.esc(typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value)}${K.esc(q.unit)}`)),
        line(DASH, `color:${DIM}`),
        line(K.esc(d.footer), `font-size:${K.fitSize(d.footer, 'SMono', 700, 16, 420, 12)}px;color:${DIM}`),
      ]);
    },
    compare(s, d, ctx) {
      const K = ctx.core;
      return receipt(s, ctx, [
        line(K.esc(d.kicker), `font-size:${K.fitSize(d.kicker, 'SMono', 700, 18, 420, 12)}px;color:${DIM}`),
        pair(K, d.a.name, `${K.fmt(d.a.value, 0, K.isYear(d.a.value, d.unit))} ${K.esc(d.unit)}`),
        pair(K, d.b.name, `${K.fmt(d.b.value, 0, K.isYear(d.b.value, d.unit))} ${K.esc(d.unit)}`),
        line(DASH, `color:${DIM}`),
        line(K.esc(d.verdict), `font-size:${K.fitSize(d.verdict, 'SMono', 700, 24, 420, 12)}px`),
        `<div style="font-size:14px;line-height:1.4;color:${DIM};white-space:normal;max-height:${LH * 2}px;overflow:hidden">${K.esc(d.note)}</div>`,
      ]);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return receipt(s, ctx, [
        line(K.esc(d.kicker), `font-size:${K.fitSize(d.kicker, 'SMono', 700, 18, 420, 12)}px;color:${DIM}`),
        line('TỔNG', 'font-size:18px'),
        `<div style="height:116px;line-height:116px;text-align:right;font-size:110px">${K.esc(String(d.value))}</div>`,
        line(K.esc(d.label), `text-align:right;font-size:${K.fitSize(d.label, 'SMono', 700, 22, 420, 12)}px`),
        pair(K, 'Từ', K.esc(d.from)), pair(K, 'Đến', K.esc(d.to)),
        line(DASH, `color:${DIM}`),
        `<div style="font-size:14px;line-height:1.4;color:${DIM};white-space:normal;max-height:${LH * 2}px;overflow:hidden">${K.esc(d.note)}</div>`,
        stamp('ĐÃ XÁC NHẬN', K, t, 2.6),
      ]);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t, pct = `${K.fmt(d.stat.value, d.stat.decimals, K.isYear(d.stat.value, d.stat.unit))}${d.stat.unit}`;
      return receipt(s, ctx, [
        pair(K, d.kicker, K.esc(pct), 18),
        `<div style="font-size:14px;line-height:1.4;color:${DIM};white-space:normal;max-height:${LH * 2}px;overflow:hidden">${K.esc(d.stat.note)}</div>`,
        line(DASH, `color:${DIM}`),
        ...d.rows.map(r => pair(K, r.label, r.ok ? 'CÓ' : 'KHÔNG')),
        line(DASH, `color:${DIM}`),
        line(K.esc(d.verdict), `font-size:${K.fitSize(d.verdict, 'SMono', 700, 24, 420, 12)}px`),
        stamp(K.esc(d.verdict.length <= 12 ? d.verdict.toUpperCase() : 'ĐÃ KIỂM'), K, t, 3.6),
      ]);
    },
    outro(s, d, ctx) {
      const K = ctx.core;
      return receipt(s, ctx, [
        ...String(d.title).split('\n').map(x => line(K.esc(x), `text-align:center;font-size:${K.fitSize(x, 'SMono', 700, 31, 420, 12)}px;height:44px;line-height:44px`)),
        line(DASH, `color:${DIM}`),
        line(K.esc(d.question), `text-align:center;font-size:${K.fitSize(d.question, 'SMono', 700, 20, 420, 12)}px`),
        line(`[ ] ${K.esc(d.a)}    [ ] ${K.esc(d.b)}`, `text-align:center;font-size:${K.fitSize(`[ ] ${d.a}    [ ] ${d.b}`, 'SMono', 700, 20, 420, 12)}px`),
        line(DASH, `color:${DIM}`),
        line(K.esc(d.note), `text-align:center;font-size:${K.fitSize(d.note, 'SMono', 700, 14, 420, 12)}px;color:${DIM}`),
        line('CẢM ƠN ANH EM!', 'text-align:center;font-size:18px'),
      ]);
    },
  },
  overlay() {},
  // biên lai mới: giấy cũ bị xé, tờ mới bắt đầu nhả từ khe (sân khấu giật nhẹ lên trong 0,15 giây)
  transition(t) {
    if (t >= 0.15) return null;
    return { stage: { transform: `translateY(${(-8 * (1 - t / 0.15)).toFixed(1)}px)` } };
  },
};

// tờ biên lai nhả dần từ khe máy in: mỗi dòng in sau dòng trước 0,22 giây, giấy dài theo số dòng đã in
function receipt(s, ctx, rows) {
  const K = ctx.core, t = s.t, step = Math.min(0.22, Math.max(0.12, (s.dur - 1.2) / Math.max(1, rows.length)));
  const shown = Math.min(rows.length, Math.floor(t / step) + 1);
  return ctx.logo('top:24px;right:24px') +
    `<div style="position:absolute;left:${R.left}px;right:${R.right}px;top:${R.top}px;background:${PAPER};box-shadow:0 10px 24px rgba(0,0,0,.45);padding:14px 16px 22px;${MONO};color:${INK};overflow:hidden;clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),95% 100%,90% calc(100% - 8px),85% 100%,80% calc(100% - 8px),75% 100%,70% calc(100% - 8px),65% 100%,60% calc(100% - 8px),55% 100%,50% calc(100% - 8px),45% 100%,40% calc(100% - 8px),35% 100%,30% calc(100% - 8px),25% 100%,20% calc(100% - 8px),15% 100%,10% calc(100% - 8px),5% 100%,0 calc(100% - 8px))">${rows.slice(0, shown).join('')}</div>`;
}
