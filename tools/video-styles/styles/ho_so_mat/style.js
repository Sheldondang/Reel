// Phong cách · Hồ sơ mật: bìa hồ sơ giấy kraft trên bàn gỗ, chữ máy đánh chữ, vạch bôi đen rút đi để lộ số liệu,
// dấu đỏ TUYỆT MẬT / XÁC NHẬN. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=secret), viết lại.

const MONO = 'font-family:SMono,monospace;font-weight:700';
const INK = '#2a2117', RED = '#c0261d', PAPER = '#f2ead6', KRAFT = '#c9a46a';
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:64px;right:64px;top:${top}px;${css}">${html}</div>`;
// vạch bôi đen phủ chữ rồi rút về bên phải, lộ ra từ thời điểm a
const redact = (html, t, a, K) => {
  const p = K.easeInOut(K.prog(t, a, a + 0.45));
  return `<span style="position:relative;display:inline-block;white-space:nowrap">${html}${p < 1 ? `<span data-nocheck style="position:absolute;top:-2px;bottom:-2px;right:-2px;width:calc(${((1 - p) * 100).toFixed(1)}% + 4px);background:#111"></span>` : ''}</span>`;
};
// dấu đóng: phóng to rồi đập xuống, xoay nghiêng
const stamp = (text, t, a, K, top, left, rot = -12) => {
  const p = K.prog(t, a, a + 0.18), k = p < 1 ? 2.2 - 1.2 * K.easeOut(p) : 1;
  return K.prog(t, a, a + 0.01) ? `<div data-nocheck style="position:absolute;top:${top}px;left:${left}px;transform:rotate(${rot}deg) scale(${k.toFixed(4)});transform-origin:center;border:4px solid ${RED};padding:4px 14px;font-family:Osw;font-weight:700;font-size:34px;letter-spacing:3px;color:${RED};opacity:${0.85 * K.prog(t, a, a + 0.06)}">${text}</div>` : '';
};

export default {
  label: 'Hồ sơ mật',
  palette: 'own',
  base: '#3a2a1c',
  fonts: ['700 40px SMono', '700 40px Osw'],
  setup(ctx) {
    const K = ctx.core, r = K.seeded('secret-desk');
    L = {
      desk: K.bake(1080, 1920, (g) => {
        g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, 1080, 1920);
        for (let i = 0; i < 220; i++) { g.strokeStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; g.lineWidth = 1 + r() * 3; const y = r() * 1920; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(360, y + r() * 30 - 15, 720, y + r() * 30 - 15, 1080, y + r() * 20 - 10); g.stroke(); }
        // bìa kraft có tab, tờ giấy bên trong
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(70, 150, 960, 1640);
        g.fillStyle = KRAFT; g.fillRect(56, 130, 960, 1640); g.fillRect(56, 84, 300, 60);
        g.fillStyle = PAPER; g.fillRect(96, 180, 880, 1540);
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,90,40,${r() * 0.06})`; g.fillRect(96 + r() * 880, 180 + r() * 1540, 2, 2); }
        g.strokeStyle = 'rgba(42,33,23,.25)'; g.lineWidth = 2; g.strokeRect(116, 200, 840, 1500);
      }),
      vig: K.vignette(1080, 1920, 0.55, 0.45),
    };
  },
  backdrop(g) { g.drawImage(L.desk, 0, 0); },
  // ảnh card như tấm ảnh kẹp vào hồ sơ: nghiêng nhẹ, ngả màu
  card(s) {
    return { x: 290, y: 250, w: 330, rot: -2, filter: 'sepia(.35) saturate(.8) contrast(1.05)' };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return file(s, ctx, d.kicker) +
        at(420, `<div style="${MONO};font-size:15px;color:${INK}">${K.esc(K.typed('ĐỐI TƯỢNG:', t, 0.3, 30))}</div>`) +
        at(445, `<div style="${MONO};font-size:${K.fitSize(d.title.toUpperCase(), 'SMono', 700, 48, 410)}px;color:${INK};white-space:nowrap">${redact(K.esc(d.title), t, 0.8, K)}</div>`) +
        at(515, `<div style="${MONO};font-size:${K.fitSize(d.sub, 'SMono', 700, 20, 410, 12)}px;color:${INK};white-space:nowrap">${K.esc(K.typed(d.sub, t, 1.4, 28))}</div>`) +
        stamp('TUYỆT MẬT', t, 2.2, K, 590, 150);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return file(s, ctx, d.kicker) +
        at(420, `<div style="${MONO};font-size:20px;color:${INK};margin-bottom:14px">${K.esc(d.yearLabel)}: ${redact(String(d.year), t, 0.5, K)}</div>
          <div style="${MONO};font-size:20px;color:${INK};white-space:nowrap">${K.esc(d.priceLabel)}: ${redact(`<span style="font-size:${K.fitSize(d.price, 'SMono', 700, 30, 220, 14)}px">${K.esc(d.price)}</span>`, t, 1.4, K)}</div>`) +
        at(530, `<div style="${MONO};font-size:13px;line-height:1.45;color:${INK};opacity:.8">${K.esc(K.typed(`Nguồn: ${d.note}`, t, 2.0, 50))}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.4 + i * 0.6, v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;align-items:baseline;gap:10px;margin-bottom:14px;opacity:${K.prog(t, a - 0.2, a)}">
          <span style="font-size:${K.fitSize(q.label, 'SMono', 700, 17, 230, 12)}px;white-space:nowrap;overflow:hidden;width:230px">${K.esc(q.label)}</span>
          <span style="flex:1;text-align:right;font-size:20px">${redact(`${K.esc(v)}${K.esc(q.unit)}`, t, a + 0.2, K)}</span></div>`;
      });
      return file(s, ctx, d.kicker) + at(415, `<div style="${MONO};color:${INK}">${rows}</div>`) +
        at(680, `<div style="${MONO};font-size:13px;color:${INK};opacity:${0.8 * K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;${MONO};font-size:17px;color:${INK}"><span style="white-space:nowrap">${K.esc(q.name)}</span><span style="white-space:nowrap">${redact(`${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}`, t, st + 0.3, K)}</span></div>
          <div style="height:12px;margin-top:6px;border:2px solid ${INK}"><div style="height:100%;width:${(q.value / mx) * 100 * p}%;background:${INK}"></div></div></div>`;
      };
      return file(s, ctx, d.kicker) + at(420, side(d.a, 0.4) + side(d.b, 0.9)) +
        at(560, `<div style="${MONO};font-size:${K.fitSize(d.verdict, 'SMono', 700, 24, 410, 12)}px;color:${RED};white-space:nowrap">${K.esc(K.typed(`KẾT LUẬN: ${d.verdict}`, t, 2.0, 30))}</div>`) +
        at(600, `<div style="${MONO};font-size:13px;line-height:1.45;color:${INK};opacity:${0.8 * K.prog(t, 2.8, 3.2)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return file(s, ctx, d.kicker) +
        at(410, `<div style="${MONO};font-size:120px;line-height:1;color:${INK};text-align:center">${redact(K.esc(String(d.value)), t, 0.5, K)}</div>`) +
        at(545, `<div style="${MONO};font-size:${K.fitSize(d.label, 'SMono', 700, 24, 410, 12)}px;color:${INK};text-align:center;white-space:nowrap">${K.esc(d.label)}</div>`) +
        at(585, `<div style="${MONO};font-size:18px;color:${INK};text-align:center">${K.esc(d.from)} -&gt; ${K.esc(d.to)}</div>`) +
        at(625, `<div style="${MONO};font-size:13px;line-height:1.45;color:${INK};opacity:.8">${K.esc(d.note)}</div>`) +
        stamp('XÁC NHẬN', t, 1.6, K, 700, 170, 8);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(d.stat.value, d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;opacity:${K.prog(t, a, a + 0.2)}"><span style="${MONO};font-size:${K.fitSize(r.label, 'SMono', 700, 19, 330, 12)}px;color:${INK};white-space:nowrap">[${r.ok ? 'x' : ' '}] ${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:30px;height:30px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return file(s, ctx, d.kicker) +
        at(415, `<div style="${MONO};font-size:${K.fitSize(pct + d.stat.unit, 'SMono', 700, 50, 410, 20)}px;color:${INK};white-space:nowrap">${redact(`${pct}${K.esc(d.stat.unit)}`, t, 0.4, K)}</div>`) +
        at(480, `<div style="${MONO};font-size:13px;line-height:1.4;color:${INK};opacity:.8">${K.esc(d.stat.note)}</div>`) +
        at(530, rows) +
        at(660, `<div style="${MONO};font-size:${K.fitSize(d.verdict, 'SMono', 700, 24, 410, 12)}px;color:${RED};white-space:nowrap">${K.esc(K.typed(`KẾT LUẬN: ${d.verdict}`, t, 3.4, 30))}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const box = (x, st) => `<span style="display:inline-flex;align-items:center;gap:8px;margin-right:22px;${MONO};font-size:${K.fitSize(x, 'SMono', 700, 22, 150, 12)}px;color:${INK};white-space:nowrap;opacity:${K.prog(t, st, st + 0.2)}"><span style="display:inline-block;width:20px;height:20px;border:3px solid ${INK}"></span>${K.esc(x)}</span>`;
      return file(s, ctx, 'BÁO CÁO CUỐI') +
        at(415, `<div style="${MONO};font-size:36px;line-height:1.15;color:${INK}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(520, `<div style="${MONO};font-size:${K.fitSize(d.question, 'SMono', 700, 20, 410, 12)}px;color:${INK};white-space:nowrap">${K.esc(K.typed(d.question, t, 0.5, 28))}</div>`) +
        at(565, box(d.a, 1.0) + box(d.b, 1.2)) +
        at(615, `<div style="${MONO};font-size:13px;color:${INK};opacity:.8">${K.esc(d.note)}</div>`) +
        stamp('XÁC NHẬN', t, 1.6, K, 690, 190, -6);
    },
  },
  overlay(g) { g.drawImage(L.vig, 0, 0); },
  // tờ mới đặt xuống: trượt từ trên, hơi xoay, trong 0,3 giây
  transition(t, s, ctx) {
    if (t >= 0.3) return null;
    const p = ctx.core.easeOut(t / 0.3);
    return { stage: { transform: `translateY(${(-70 * (1 - p)).toFixed(1)}px) rotate(${(-2 * (1 - p)).toFixed(2)}deg)` } };
  },
};

// đầu hồ sơ: số hồ sơ trên tab, mục, kẹp giấy giữ ảnh
function file(s, ctx, section) {
  const K = ctx.core;
  return `<div style="position:absolute;left:44px;top:50px;${MONO};font-size:16px;color:${INK}">HỒ SƠ #${String(ctx.meta.episode).padStart(2, '0')}</div>` +
    `<div style="position:absolute;left:64px;top:110px;${MONO};font-size:13px;color:${INK};opacity:.75">${K.esc(ctx.meta.series)} · ${K.esc(ctx.meta.year)}</div>` +
    `<div data-nocheck style="position:absolute;left:150px;top:150px;width:18px;height:56px;border:3px solid #8a8f96;border-radius:9px;transform:rotate(-8deg)"></div>` +
    `<div style="position:absolute;left:64px;top:380px;${MONO};font-size:${K.fitSize(`MỤC: ${section}`, 'SMono', 700, 16, 410, 12)}px;color:${RED};white-space:nowrap">MỤC: ${K.esc(section)}</div>` + ctx.logo('top:60px;right:60px');
}
