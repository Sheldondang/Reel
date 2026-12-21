// Phong cách · Windows quán net: màn hình nền xanh kiểu máy quán net những năm 2010, cửa sổ bật lên, thanh cài đặt,
// danh sách thiết bị có dấu tích, hộp thoại OK, con trỏ chuột. Chỉ gợi giao diện chung, không dùng logo hay tên hãng
// phần mềm thật. Ý tưởng theo demo đã duyệt (demo_8_kieu_a.html?style=win), viết lại.

const UI = 'font-family:BVP;font-weight:700;text-transform:none';
const TXT = '#1b2430', DIM = '#5b6675', BLUE = '#2b6cd8';
const WIN = { left: 22, right: 22, top: 140, bottom: 92 }; // cửa sổ chính trên trang 540×960
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:44px;right:44px;top:${top}px;${css}">${html}</div>`;
// con trỏ chuột (mũi tên trắng viền đen) đi từ điểm a tới điểm b
const cursor = (K, t, a, b, t0, t1) => {
  const p = K.easeInOut(K.prog(t, t0, t1)), x = K.lerp(a[0], b[0], p), y = K.lerp(a[1], b[1], p);
  return `<svg data-nocheck style="position:absolute;left:${x}px;top:${y}px" width="22" height="32" viewBox="0 0 22 32"><path d="M1 1 L1 25 L7 19 L11 29 L15 27 L11 18 L19 18 Z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>`;
};
const button = (txt, on = false) => `<span style="display:inline-block;min-width:84px;text-align:center;padding:6px 16px;border:1px solid ${on ? BLUE : '#8a96a8'};border-radius:4px;background:linear-gradient(#fdfdfd,#e2e6ec);${UI};font-size:16px;color:${TXT};box-shadow:${on ? `0 0 0 2px rgba(43,108,216,.35)` : 'none'};white-space:nowrap">${txt}</span>`;

export default {
  label: 'Windows quán net',
  palette: 'own',
  base: '#1d5fb8',
  fonts: ['700 40px BVP'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      desk: K.bake(1080, 1920, (g) => {
        const r = g.createLinearGradient(0, 0, 1080, 1920); r.addColorStop(0, '#2f8ae0'); r.addColorStop(0.55, '#1d5fb8'); r.addColorStop(1, '#0f3f86'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920);
        const glow = g.createRadialGradient(760, 520, 40, 760, 520, 900); glow.addColorStop(0, 'rgba(255,255,255,.22)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = glow; g.fillRect(0, 0, 1080, 1920);
        // biểu tượng trên màn hình nền
        [[44, 40], [44, 170]].forEach(([x, y]) => { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 20, y, 70, 56); g.fillStyle = '#4a90e2'; g.fillRect(x + 28, y + 8, 54, 38); });
        // cửa sổ: viền, thanh tiêu đề, thân trắng
        const W = [WIN.left * 2, WIN.top * 2, 1080 - (WIN.left + WIN.right) * 2, 1920 - (WIN.top + WIN.bottom) * 2];
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(W[0] + 10, W[1] + 14, W[2], W[3]);
        const tb = g.createLinearGradient(0, W[1], 0, W[1] + 64); tb.addColorStop(0, '#c9dcf4'); tb.addColorStop(1, '#9dbde6'); g.fillStyle = tb; g.fillRect(W[0], W[1], W[2], 64);
        g.fillStyle = '#ffffff'; g.fillRect(W[0] + 8, W[1] + 64, W[2] - 16, W[3] - 72);
        g.fillStyle = '#d9473b'; g.fillRect(W[0] + W[2] - 84, W[1] + 10, 70, 40);
        // thanh tác vụ, nút bắt đầu tròn
        const bar = g.createLinearGradient(0, 1820, 0, 1920); bar.addColorStop(0, '#2b3f5c'); bar.addColorStop(1, '#141f30'); g.fillStyle = bar; g.fillRect(0, 1820, 1080, 100);
        const st = g.createRadialGradient(64, 1870, 4, 64, 1870, 38); st.addColorStop(0, '#9ff07a'); st.addColorStop(1, '#2f9a2a'); g.fillStyle = st; g.beginPath(); g.arc(64, 1870, 36, 0, Math.PI * 2); g.fill();
      }),
    };
  },
  backdrop(g) { g.drawImage(L.desk, 0, 0); },
  card(s) {
    if (s.kind === 'stat' || s.kind === 'outro') return { x: 270, y: 300, w: 330 };
    return { x: 270, y: 300, w: 400 };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t, p = K.prog(t, 1.0, 2.6);
      return frame(s, ctx, 'Trình quản lý thiết bị') +
        at(450, `<div style="${UI};font-size:15px;color:${DIM}">Đã tìm thấy thiết bị mới:</div>`) +
        at(475, `<div style="${UI};font-size:${K.fitSize(d.title, 'BVP', 700, 44, 450)}px;color:${TXT};white-space:nowrap">${K.esc(d.title)}</div>`) +
        at(535, `<div style="${UI};font-size:${K.fitSize(d.sub, 'BVP', 700, 20, 450, 12)}px;color:${BLUE};white-space:nowrap">${K.esc(d.sub)}</div>`) +
        at(590, `<div style="${UI};font-size:14px;color:${DIM};margin-bottom:6px">Đang cài trình điều khiển... ${Math.round(p * 100)}%</div>
          <div style="height:18px;border:1px solid #8a96a8;background:#eef1f5"><div style="height:100%;width:${p * 100}%;background:repeating-linear-gradient(90deg,#3bbf4a 0 14px,#55d864 14px 18px)"></div></div>`) +
        cursor(K, t, [420, 820], [300, 610], 0.6, 2.4);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return frame(s, ctx, 'Thuộc tính') +
        at(450, `<div style="display:flex;justify-content:space-between;${UI};font-size:18px;color:${DIM};padding:8px 0;border-bottom:1px solid #e3e7ee"><span>${K.esc(d.yearLabel)}</span><span style="color:${TXT};font-size:28px">${K.countUp(d.year, t, 0.3, 1.2, d.year - 10)}</span></div>
          <div style="display:flex;justify-content:space-between;align-items:center;${UI};font-size:18px;color:${DIM};padding:8px 0;border-bottom:1px solid #e3e7ee;opacity:${K.prog(t, 1.2, 1.5)}"><span>${K.esc(d.priceLabel)}</span><span style="color:${BLUE};white-space:nowrap;font-size:${K.fitSize(d.price, 'BVP', 700, 28, 230, 13)}px">${K.esc(d.price)}</span></div>`) +
        at(570, `<div style="${UI};font-size:13px;line-height:1.4;color:${DIM};opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`) +
        at(660, `<div style="text-align:right;opacity:${K.prog(t, 2.4, 2.6)}">${button('OK', true)}</div>`) +
        cursor(K, t, [200, 820], [440, 676], 2.4, 3.6);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const a = 0.4 + i * 0.55, v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:4px;background:${i % 2 ? '#f2f6fc' : 'transparent'};opacity:${K.prog(t, a, a + 0.2)}">
          <span data-nocheck style="display:inline-block;width:22px;height:22px;flex:none">${ctx.marks.ok}</span>
          <span style="${UI};font-size:${K.fitSize(`${q.label}: ${v}${q.unit}`, 'BVP', 700, 18, 400, 12)}px;color:${TXT};white-space:nowrap">${K.esc(q.label)}: <span style="color:${BLUE}">${K.esc(v)}${K.esc(q.unit)}</span></span></div>`;
      });
      return frame(s, ctx, 'Trình quản lý thiết bị') + at(445, rows) +
        at(700, `<div style="${UI};font-size:13px;color:${DIM};opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`) +
        cursor(K, t, [430, 820], [380, 520], 0.6, 3.6);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c) => {
        const p = K.easeOut(K.prog(t, st, st + 0.9));
        return `<div style="margin-bottom:14px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${UI};font-size:17px;color:${TXT}"><span style="white-space:nowrap">${K.esc(q.name)}</span><span style="white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:18px;margin-top:5px;border:1px solid #8a96a8;background:#eef1f5"><div style="height:100%;width:${(q.value / mx) * 100 * p}%;background:${c}"></div></div></div>`;
      };
      return frame(s, ctx, `So sánh: ${d.kicker}`) + at(450, side(d.a, 0.4, '#3bbf4a') + side(d.b, 0.9, '#9aa6b8')) +
        at(580, `<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid #c9d3e0;background:#f6f8fb;opacity:${K.prog(t, 2.0, 2.3)}"><span style="display:inline-flex;align-items:center;justify-content:center;flex:none;width:30px;height:30px;border-radius:50%;background:${BLUE};color:#fff;${UI};font-size:20px">i</span><span style="${UI};font-size:${K.fitSize(d.verdict, 'BVP', 700, 22, 360, 12)}px;color:${TXT};white-space:nowrap">${K.esc(d.verdict)}</span></div>`) +
        at(650, `<div style="${UI};font-size:13px;line-height:1.4;color:${DIM};opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return frame(s, ctx, d.kicker) +
        at(440, `<div style="${UI};font-size:110px;line-height:1;color:${BLUE};text-align:center">${K.countUp(d.value, t, 0.3, 1.4)}</div>`) +
        at(560, `<div style="${UI};font-size:${K.fitSize(d.label, 'BVP', 700, 26, 450, 12)}px;color:${TXT};text-align:center;white-space:nowrap">${K.esc(d.label)}</div>`) +
        at(600, `<div style="${UI};font-size:18px;color:${DIM};text-align:center">${K.esc(d.from)} – ${K.esc(d.to)}</div>`) +
        at(640, `<div style="${UI};font-size:13px;line-height:1.4;color:${DIM};text-align:center;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;align-items:center;gap:10px;padding:4px 0;opacity:${K.prog(t, a, a + 0.25)}"><span data-nocheck style="display:inline-block;width:26px;height:26px;flex:none">${r.ok ? ctx.marks.ok : ctx.marks.no}</span><span style="${UI};font-size:${K.fitSize(r.label, 'BVP', 700, 20, 400, 12)}px;color:${TXT};white-space:nowrap">${K.esc(r.label)}</span></div>`;
      });
      return frame(s, ctx, d.kicker) +
        at(445, `<div style="${UI};font-size:${K.fitSize(pct + d.stat.unit, 'BVP', 700, 48, 450, 20)}px;color:${BLUE};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</div>`) +
        at(505, `<div style="${UI};font-size:13px;line-height:1.35;color:${DIM}">${K.esc(d.stat.note)}</div>`) +
        at(550, rows) +
        at(680, `<div style="display:flex;justify-content:space-between;align-items:center;opacity:${K.prog(t, 3.5, 3.8)}"><span style="${UI};font-size:${K.fitSize(d.verdict, 'BVP', 700, 22, 320, 12)}px;color:${TXT};white-space:nowrap">${K.esc(d.verdict)}</span>${button('OK', true)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return frame(s, ctx, 'Thông báo') +
        at(440, `<div style="${UI};font-size:34px;line-height:1.15;color:${TXT};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(535, `<div style="${UI};font-size:${K.fitSize(d.question, 'BVP', 700, 20, 450, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.question)}</div>`) +
        at(580, `<div style="display:flex;gap:14px;opacity:${K.prog(t, 0.9, 1.1)}">${button(`<span style="font-size:${K.fitSize(d.a, 'BVP', 700, 16, 140, 12)}px">${K.esc(d.a)}</span>`, true)}${button(`<span style="font-size:${K.fitSize(d.b, 'BVP', 700, 16, 140, 12)}px">${K.esc(d.b)}</span>`)}</div>`) +
        at(640, `<div style="${UI};font-size:13px;color:${DIM};opacity:${K.prog(t, 1.6, 2.0)}">${K.esc(d.note)}</div>`) +
        cursor(K, t, [420, 830], [110, 596], 1.0, 2.2);
    },
  },
  overlay() {},
  // cửa sổ bật lên: phóng từ 0,9 và hiện dần trong 0,2 giây
  transition(t, s, ctx) {
    if (t >= 0.2) return null;
    const p = ctx.core.easeOut(t / 0.2);
    return { stage: { transform: `scale(${(0.9 + 0.1 * p).toFixed(4)})`, opacity: String(p.toFixed(4)) } };
  },
};

// nhãn biểu tượng, tiêu đề cửa sổ, đồng hồ thanh tác vụ
function frame(s, ctx, title) {
  const K = ctx.core;
  const icon = (top, txt) => `<div style="position:absolute;left:10px;width:90px;top:${top}px;text-align:center;${UI};font-size:12px;color:#fff;text-shadow:0 1px 2px #000">${txt}</div>`;
  return icon(52, 'Máy tính') + icon(117, 'Thùng rác') + ctx.logo() +
    `<div style="position:absolute;left:${WIN.left + 14}px;right:${WIN.right + 60}px;top:${WIN.top + 8}px;${UI};font-size:${K.fitSize(`${title} · ${ctx.meta.series} #${ctx.meta.episode}`, 'BVP', 700, 15, 400, 12)}px;color:${TXT};white-space:nowrap">${K.esc(title)} · ${K.esc(ctx.meta.series)} #${String(ctx.meta.episode).padStart(2, '0')}</div>` +
    `<div style="position:absolute;right:${WIN.right + 13}px;top:${WIN.top + 5}px;width:35px;text-align:center;${UI};font-size:16px;color:#fff">x</div>` +
    `<div style="position:absolute;right:14px;top:917px;text-align:right;${UI};font-size:12px;line-height:1.25;color:#fff">21:14<br>07/${K.esc(ctx.meta.year)}</div>`;
}
