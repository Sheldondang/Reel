// Phong cách · Game 8-bit: trời sao xanh đêm, nền cỏ khối, thanh HP, chữ điểm ảnh (Tiny5), chỉ số dạng thanh khối,
// cảnh con số ghi THÀNH TÍCH, chuyển cảnh vỡ ô vuông. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=pixel), viết lại.

const PX = 'font-family:SPixel,monospace;font-weight:400';
const WHITE = '#ffffff', YEL = '#ffd84a', RED = '#ff4a4a', CYAN = '#4ad8ff', GRN = '#4aff6a', NAVY = '#0b0c3a';
const STEP_HZ = 12; // mọi chuyển động nhích theo bước, 12 lần mỗi giây, như game cũ
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:30px;right:30px;top:${top}px;${css}">${html}</div>`;
// khung hộp thoại viền trắng dày, nền xanh đêm
const panel = (top, html, h = 0) => `<div style="position:absolute;left:24px;right:24px;top:${top}px;${h ? `height:${h}px;` : ''}border:4px solid ${WHITE};box-shadow:0 0 0 4px #000,inset 0 0 0 4px #000;background:${NAVY};padding:16px 18px">${html}</div>`;
// thanh khối: n ô, sáng k ô
const blocks = (k, n, color) => Array.from({ length: n }, (_, i) => `<span style="display:inline-block;width:${Math.floor(140 / n) - 3}px;height:16px;margin-right:3px;background:${i < k ? color : 'rgba(255,255,255,.15)'}"></span>`).join('');
const stepT = (t) => Math.floor(t * STEP_HZ) / STEP_HZ;

export default {
  label: 'Game 8-bit',
  palette: 'own',
  base: NAVY,
  fonts: ['400 40px SPixel'],
  setup(ctx) {
    const K = ctx.core, r = K.seeded('8bit-stars');
    L = {
      sky: K.bake(1080, 1920, (g) => {
        g.fillStyle = NAVY; g.fillRect(0, 0, 1080, 1920);
        for (let i = 0; i < 140; i++) { const sz = r() < 0.2 ? 8 : 4; g.fillStyle = r() < 0.3 ? '#9fb4ff' : '#ffffff'; g.fillRect(Math.floor(r() * 135) * 8, Math.floor(r() * 200) * 8, sz, sz); }
        g.fillStyle = '#2bbf3a'; g.fillRect(0, 1660, 1080, 260); g.fillStyle = '#1e8a2a';
        for (let x = 0; x < 1080; x += 32) g.fillRect(x, 1660, 16, 16);
        g.fillStyle = '#7a4a1e'; g.fillRect(0, 1708, 1080, 212); g.fillStyle = '#5c3614';
        for (let y = 1708; y < 1920; y += 32) for (let x = (y / 32) % 2 ? 0 : 16; x < 1080; x += 32) g.fillRect(x, y, 16, 16);
      }),
    };
  },
  backdrop(g) { g.drawImage(L.sky, 0, 0); },
  // card nhún nhảy theo bước 4 điểm ảnh
  card(s) {
    const bob = (Math.floor(s.T * 3) % 2) * 4;
    if (s.kind === 'stat') return { x: 270, y: 250 + bob, w: 300, filter: 'saturate(1.4) contrast(1.15)' };
    return { x: 270, y: 255 + bob, w: 380, filter: 'saturate(1.4) contrast(1.15)' };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t);
      return hud(s, ctx) +
        at(430, `<div style="${PX};font-size:${K.fitSize(d.title.toUpperCase(), 'SPixel', 400, 60, 470)}px;line-height:1;color:${YEL};text-align:center;white-space:nowrap;text-shadow:4px 4px 0 #000;opacity:${K.prog(t, 0.4, 0.5)}">${K.esc(d.title)}</div>`) +
        panel(530, `<div style="${PX};font-size:${K.fitSize(d.sub, 'SPixel', 400, 26, 420, 12)}px;color:${WHITE};white-space:nowrap">${K.esc(K.typed(d.sub, t, 1.0, 20))}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t);
      return hud(s, ctx) +
        at(420, `<div style="${PX};font-size:24px;color:${CYAN};text-align:center">VẬT PHẨM HUYỀN THOẠI</div>`) +
        panel(470, `<div style="display:flex;justify-content:space-between;${PX};font-size:24px;color:${WHITE};margin-bottom:14px"><span>${K.esc(d.yearLabel)}</span><span style="color:${YEL}">${K.countUp(d.year, t, 0.3, 1.0, d.year - 10)}</span></div>
          <div style="display:flex;justify-content:space-between;align-items:center;${PX};font-size:24px;color:${WHITE};opacity:${K.prog(t, 1.2, 1.3)}"><span>${K.esc(d.priceLabel)}</span><span style="display:flex;align-items:center;gap:8px;white-space:nowrap;color:${YEL};font-size:${K.fitSize(d.price, 'SPixel', 400, 30, 230, 14)}px"><span style="display:inline-block;width:16px;height:16px;background:${YEL};box-shadow:inset -4px -4px 0 #c79a00"></span>${K.esc(d.price)}</span></div>`) +
        at(620, `<div style="${PX};font-size:14px;line-height:1.4;color:#c8ccff;text-align:center;opacity:${K.prog(t, 2.0, 2.1)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t);
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.4 + i * 0.5, v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value, k = Math.round(8 * K.prog(t, a, a + 0.6));
        rows += `<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;opacity:${K.prog(t, a, a + 0.1)}">
          <span style="${PX};font-size:${K.fitSize(q.label.toUpperCase(), 'SPixel', 400, 18, 150, 12)}px;color:${WHITE};width:150px;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span>
          <span style="white-space:nowrap">${blocks(k, 8, [RED, CYAN, YEL, GRN, '#c56bff'][i % 5])}</span>
          <span style="${PX};font-size:${K.fitSize(`${v}${q.unit}`, 'SPixel', 400, 20, 110, 12)}px;color:${YEL};flex:1;text-align:right;white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return hud(s, ctx) + at(410, `<div style="${PX};font-size:22px;color:${CYAN};text-align:center">CHỈ SỐ</div>`) + panel(450, rows) +
        at(700, `<div style="${PX};font-size:15px;color:#c8ccff;text-align:center;opacity:${K.prog(t, 3.8, 3.9)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t), mx = Math.max(d.a.value, d.b.value) || 1;
      const hp = (q, st, color) => {
        const n = Math.round(12 * (q.value / mx) * K.easeOut(K.prog(t, st, st + 0.8)));
        return `<div style="margin-bottom:16px;opacity:${K.prog(t, st, st + 0.1)}"><div style="display:flex;justify-content:space-between;${PX};font-size:20px;color:${WHITE}"><span style="white-space:nowrap;font-size:${K.fitSize(q.name.toUpperCase(), 'SPixel', 400, 20, 250, 12)}px">${K.esc(q.name)}</span><span style="color:${YEL};white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="margin-top:6px;white-space:nowrap">${Array.from({ length: 12 }, (_, i) => `<span style="display:inline-block;width:29px;height:18px;margin-right:4px;background:${i < n ? color : 'rgba(255,255,255,.15)'}"></span>`).join('')}</div></div>`;
      };
      return hud(s, ctx) + at(410, `<div style="${PX};font-size:${K.fitSize(`ĐỐI ĐẦU: ${d.kicker}`, 'SPixel', 400, 22, 470, 12)}px;color:${CYAN};text-align:center;white-space:nowrap">ĐỐI ĐẦU: ${K.esc(d.kicker)}</div>`) +
        panel(450, hp(d.a, 0.5, GRN) + hp(d.b, 1.0, RED)) +
        at(640, `<div style="${PX};font-size:${K.fitSize(d.verdict.toUpperCase(), 'SPixel', 400, 28, 470, 12)}px;color:${YEL};text-align:center;white-space:nowrap;text-shadow:3px 3px 0 #000;opacity:${K.prog(t, 2.2, 2.3)}">${K.esc(d.verdict)}</div>`) +
        at(690, `<div style="${PX};font-size:14px;line-height:1.4;color:#c8ccff;text-align:center;opacity:${K.prog(t, 2.6, 2.7)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t), blink = Math.floor(s.T * 4) % 2 === 0;
      return hud(s, ctx) +
        at(390, `<div style="${PX};font-size:34px;color:${blink ? YEL : RED};text-align:center;text-shadow:3px 3px 0 #000;opacity:${K.prog(t, 1.4, 1.5)}">THÀNH TÍCH</div>`) +
        at(440, `<div style="${PX};font-size:120px;line-height:1;color:${WHITE};text-align:center;text-shadow:6px 6px 0 #000">${K.countUp(d.value, t, 0.2, 1.3)}</div>`) +
        at(570, `<div style="${PX};font-size:${K.fitSize(d.label.toUpperCase(), 'SPixel', 400, 28, 470, 12)}px;color:${CYAN};text-align:center;white-space:nowrap">${K.esc(d.label)}</div>`) +
        at(615, `<div style="${PX};font-size:20px;color:${WHITE};text-align:center">${K.esc(d.from)} &gt;&gt; ${K.esc(d.to)}</div>`) +
        at(655, `<div style="${PX};font-size:16px;color:${YEL};text-align:center;white-space:nowrap;font-size:${K.fitSize(d.kicker.toUpperCase(), 'SPixel', 400, 16, 470, 12)}px">${K.esc(d.kicker)}</div>`) +
        at(690, `<div style="${PX};font-size:14px;line-height:1.4;color:#c8ccff;text-align:center;opacity:${K.prog(t, 2.0, 2.1)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t);
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;opacity:${K.prog(t, a, a + 0.1)}"><span style="${PX};font-size:${K.fitSize(r.label.toUpperCase(), 'SPixel', 400, 22, 330, 12)}px;color:${WHITE};white-space:nowrap">&gt; ${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:30px;height:30px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return hud(s, ctx) +
        at(405, `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${PX};font-size:${K.fitSize(d.kicker.toUpperCase(), 'SPixel', 400, 20, 250, 12)}px;color:${CYAN};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${PX};font-size:${K.fitSize(pct + d.stat.unit, 'SPixel', 400, 40, 200, 16)}px;color:${YEL};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</span></div>`) +
        at(455, `<div style="${PX};font-size:13px;line-height:1.4;color:#c8ccff">${K.esc(d.stat.note)}</div>`) +
        panel(500, rows) +
        at(690, `<div style="${PX};font-size:${K.fitSize(d.verdict.toUpperCase(), 'SPixel', 400, 28, 470, 12)}px;color:${YEL};text-align:center;white-space:nowrap;text-shadow:3px 3px 0 #000;opacity:${K.prog(t, 3.5, 3.6)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = stepT(s.t), sel = Math.floor(s.T * 2) % 2 === 0;
      const opt = (x, on) => `<div style="display:flex;align-items:center;gap:10px;margin:8px 0;${PX};font-size:${K.fitSize(x.toUpperCase(), 'SPixel', 400, 26, 320, 12)}px;color:${on ? YEL : WHITE};white-space:nowrap"><span style="display:inline-block;width:0;height:0;border-top:9px solid transparent;border-bottom:9px solid transparent;border-left:12px solid ${on ? YEL : 'transparent'}"></span>${K.esc(x)}</div>`;
      return hud(s, ctx) +
        at(400, `<div style="${PX};font-size:40px;line-height:1.1;color:${WHITE};text-align:center;text-shadow:4px 4px 0 #000;opacity:${K.prog(t, 0.2, 0.3)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        panel(510, `<div style="${PX};font-size:${K.fitSize(d.question.toUpperCase(), 'SPixel', 400, 22, 420, 12)}px;color:${CYAN};white-space:nowrap;margin-bottom:6px">${K.esc(K.typed(d.question, t, 0.6, 24))}</div>` + (K.prog(t, 1.2, 1.3) ? opt(d.a, sel) + opt(d.b, !sel) : '')) +
        at(700, `<div style="${PX};font-size:14px;color:#c8ccff;text-align:center;opacity:${K.prog(t, 1.8, 1.9)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // vỡ ô vuông: màn đen 12×22 ô, ô tắt dần theo thứ tự ngẫu nhiên cố định trong 0,35 giây
  transition(t, s, ctx, g) {
    if (t >= 0.35) return null;
    const K = ctx.core, p = Math.floor((t / 0.35) * 8) / 8;
    g.fillStyle = '#000';
    for (let y = 0; y < 22; y++) for (let x = 0; x < 12; x++) if (K.noiseAt(y * 12 + x, 'px' + s.i) >= p) g.fillRect(x * 90, y * 90, 90, 90);
    return null;
  },
};

// thanh trên: HP đầy, cấp = năm ra mắt, tên series
function hud(s, ctx) {
  const K = ctx.core;
  return `<div style="position:absolute;left:24px;top:30px;display:flex;align-items:center;gap:8px;${PX};font-size:20px;color:${WHITE}">HP <span style="white-space:nowrap">${blocks(10, 10, RED)}</span></div>` +
    `<div style="position:absolute;left:24px;top:62px;${PX};font-size:18px;color:${YEL}">LV ${K.esc(ctx.meta.year)} · ${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>` + ctx.logo();
}
