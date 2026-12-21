// Phong cách · Bản tin thời sự: phòng tin xanh đậm, nhãn TRỰC TIẾP, khung màn hình lớn, dải chữ dưới (lower third),
// dải TIN NÓNG chữ chạy. Thương hiệu của kênh ("PC TV" của Săn Deal PC), không giả kênh truyền hình thật.
// Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=news), viết lại.

const HEAD = 'font-family:Osw;font-weight:700';
const BODY = 'font-family:BVP;font-weight:700;text-transform:none';
const RED = '#d6202a', NAVY = '#0c1f4a', WHITE = '#ffffff', DIM = '#b8c4dc', INK = '#0c1f4a';
const SCREEN = { x: 30, y: 110, w: 480, h: 360 }; // khung màn hình trên trang 540×960
let L = null;

// dải dưới: nhãn đỏ (kicker) + băng trắng nội dung
const lower = (K, t, tag, html, top = 600) => {
  const p = K.easeOut(K.prog(t, 0.2, 0.55));
  return `<div style="position:absolute;left:0;top:${top}px;width:${(p * 100).toFixed(1)}%;overflow:hidden;white-space:nowrap">
    <div style="display:inline-block;background:${RED};${HEAD};font-size:${K.fitSize(String(tag).toUpperCase(), 'Osw', 700, 22, 440, 12)}px;color:${WHITE};padding:4px 16px 4px 30px">${K.esc(tag)}</div></div>
    <div style="position:absolute;left:0;right:0;top:${top + 38}px;background:${WHITE};padding:12px 30px;opacity:${K.prog(t, 0.45, 0.6)};white-space:normal">${html}</div>`;
};

export default {
  label: 'Bản tin thời sự',
  palette: 'own',
  base: NAVY,
  fonts: ['700 40px Osw', '700 40px BVP'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      studio: K.bake(1080, 1920, (g) => {
        const r = g.createLinearGradient(0, 0, 0, 1920); r.addColorStop(0, '#16336e'); r.addColorStop(1, '#081430'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920);
        for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(120,170,255,${0.03 + (i % 3) * 0.015})`; g.fillRect(i * 130 - 40, 0, 60, 1920); }
        // khung màn hình có viền
        const S = [SCREEN.x * 2, SCREEN.y * 2, SCREEN.w * 2, SCREEN.h * 2];
        g.fillStyle = '#04091a'; g.fillRect(S[0] - 10, S[1] - 10, S[2] + 20, S[3] + 20);
        const sc = g.createRadialGradient(S[0] + S[2] / 2, S[1] + S[3] / 2, 40, S[0] + S[2] / 2, S[1] + S[3] / 2, S[2] * 0.7); sc.addColorStop(0, '#2a4f96'); sc.addColorStop(1, '#10224d'); g.fillStyle = sc; g.fillRect(...S);
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.strokeRect(...S);
        // dải chữ chạy ở đáy
        g.fillStyle = '#04091a'; g.fillRect(0, 1830, 1080, 90); g.fillStyle = RED; g.fillRect(0, 1830, 220, 90);
      }),
    };
  },
  backdrop(g) { g.drawImage(L.studio, 0, 0); },
  card() { return { x: SCREEN.x + SCREEN.w / 2, y: SCREEN.y + SCREEN.h / 2, w: 400 }; },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return chrome(s, ctx, d) + lower(K, t, d.kicker,
        `<div style="${HEAD};font-size:${K.fitSize(d.title.toUpperCase(), 'Osw', 700, 48, 480)}px;line-height:1.1;color:${INK};white-space:nowrap">${K.esc(d.title)}</div>
         <div style="${BODY};font-size:${K.fitSize(d.sub, 'BVP', 700, 20, 480, 12)}px;color:${RED};white-space:nowrap">${K.esc(d.sub)}</div>`, 560);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return chrome(s, ctx, d) + lower(K, t, d.kicker,
        `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${BODY};font-size:18px;color:#5a6a8a">${K.esc(d.yearLabel)}</span><span style="${HEAD};font-size:52px;line-height:1.1;color:${INK}">${K.countUp(d.year, t, 0.5, 1.3, d.year - 10)}</span></div>
         <div style="display:flex;justify-content:space-between;align-items:baseline;opacity:${K.prog(t, 1.3, 1.6)}"><span style="${BODY};font-size:18px;color:#5a6a8a">${K.esc(d.priceLabel)}</span><span style="${HEAD};font-size:${K.fitSize(d.price, 'Osw', 700, 40, 280, 14)}px;color:${RED};white-space:nowrap">${K.esc(d.price)}</span></div>
         <div style="${BODY};font-size:12px;line-height:1.4;color:#5a6a8a;margin-top:6px;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`, 540);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const rows = d.items.map((q, i) => {
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        return `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:3px 0;border-bottom:1px solid #e3e7ef;opacity:${K.prog(t, 0.6 + i * 0.5, 0.9 + i * 0.5)}"><span style="${BODY};font-size:${K.fitSize(q.label, 'BVP', 700, 17, 290, 12)}px;color:#3a4a6a;white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span><span style="${HEAD};font-size:24px;color:${INK};white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      }).join('');
      return chrome(s, ctx, d) + lower(K, t, d.kicker, rows + `<div style="${BODY};font-size:12px;color:#5a6a8a;margin-top:6px;opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`, 505);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:10px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${BODY};font-size:17px;color:${INK}"><span style="white-space:nowrap">${K.esc(q.name)}</span><span style="white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, q.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:10px;margin-top:4px;background:#e3e7ef"><div style="height:10px;width:${(q.value / mx) * 100 * p}%;background:${c}"></div></div></div>`;
      };
      return chrome(s, ctx, d) + lower(K, t, d.kicker, side(d.a, 0.6, RED) + side(d.b, 1.0, '#8a96ad') +
        `<div style="${HEAD};font-size:${K.fitSize(d.verdict.toUpperCase(), 'Osw', 700, 28, 480, 12)}px;color:${INK};white-space:nowrap;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.verdict)}</div>
         <div style="${BODY};font-size:12px;line-height:1.4;color:#5a6a8a;opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`, 520);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return chrome(s, ctx, d) + lower(K, t, d.kicker,
        `<div style="display:flex;align-items:baseline;gap:16px"><span style="${HEAD};font-size:96px;line-height:1;color:${RED}">${K.countUp(d.value, t, 0.5, 1.6)}</span><span style="${HEAD};font-size:${K.fitSize(d.label.toUpperCase(), 'Osw', 700, 26, 280, 12)}px;color:${INK};white-space:nowrap">${K.esc(d.label)}</span></div>
         <div style="${BODY};font-size:17px;color:#3a4a6a">${K.esc(d.from)} – ${K.esc(d.to)}</div>
         <div style="${BODY};font-size:12px;line-height:1.4;color:#5a6a8a;margin-top:6px;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`, 530);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      const rows = d.rows.map((r, i) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:2px 0;opacity:${K.prog(t, 1.6 + i * 0.6, 1.9 + i * 0.6)}"><span style="${BODY};font-size:${K.fitSize(r.label, 'BVP', 700, 19, 380, 12)}px;color:${INK};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:28px;height:28px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`).join('');
      return chrome(s, ctx, d) + lower(K, t, d.kicker,
        `<div style="${HEAD};font-size:${K.fitSize(pct + d.stat.unit, 'Osw', 700, 48, 480, 18)}px;line-height:1.1;color:${RED};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</div>
         <div style="${BODY};font-size:12px;line-height:1.35;color:#5a6a8a;margin-bottom:6px">${K.esc(d.stat.note)}</div>${rows}
         <div style="${HEAD};font-size:${K.fitSize(d.verdict.toUpperCase(), 'Osw', 700, 26, 480, 12)}px;color:${INK};white-space:nowrap;margin-top:4px;opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`, 505);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const opt = (x, c, st) => `<span style="display:inline-block;background:${c};color:${WHITE};${HEAD};font-size:${K.fitSize(x.toUpperCase(), 'Osw', 700, 24, 150, 12)}px;padding:4px 18px;margin-right:12px;white-space:nowrap;opacity:${K.prog(t, st, st + 0.3)}">${K.esc(x)}</span>`;
      return chrome(s, ctx, d) + lower(K, t, 'BÌNH CHỌN',
        `<div style="${HEAD};font-size:34px;line-height:1.1;color:${INK}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>
         <div style="${BODY};font-size:${K.fitSize(d.question, 'BVP', 700, 19, 480, 12)}px;color:#3a4a6a;white-space:nowrap;margin:8px 0">${K.esc(d.question)}</div>
         <div>${opt(d.a, RED, 1.0)}${opt(d.b, INK, 1.3)}</div>
         <div style="${BODY};font-size:12px;color:#5a6a8a;margin-top:8px;opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`, 520);
    },
  },
  overlay() {},
  // chuyển cảnh: một băng đỏ quét ngang màn hình trong 0,3 giây
  transition(t, s, ctx, g) {
    if (t >= 0.3) return null;
    const x = -1200 + 2400 * ctx.core.easeInOut(t / 0.3);
    g.fillStyle = RED; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 500, 0); g.lineTo(x + 900, 1920); g.lineTo(x + 400, 1920); g.fill();
    return null;
  },
};

// nhãn kênh, TRỰC TIẾP có chấm đỏ nhấp nháy, đồng hồ chạy, dải TIN NÓNG chữ chạy từ ghi chú của cảnh
function chrome(s, ctx, d) {
  const K = ctx.core, on = Math.floor(s.T * 2) % 2 === 0, sec = Math.floor(s.T);
  const crawl = [d.note, d.footer, d.sub, ctx.meta.series].filter(Boolean).join('   ·   ') || ctx.meta.series;
  const x = 540 - ((s.T * 60) % (crawl.length * 9 + 540));
  return `<div style="position:absolute;left:30px;top:44px;display:flex;gap:0;${HEAD};font-size:20px"><span style="background:${RED};color:${WHITE};padding:3px 12px">HUYỀN THOẠI</span><span style="background:${WHITE};color:${INK};padding:3px 12px">PC TV</span></div>` +
    `<div style="position:absolute;left:270px;top:48px;display:flex;align-items:center;gap:8px;${HEAD};font-size:18px;color:${WHITE}"><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${on ? RED : 'rgba(214,32,42,.3)'}"></span>TRỰC TIẾP</div>` + ctx.logo('top:30px') +
    `<div style="position:absolute;left:0;width:110px;top:915px;height:45px;display:flex;align-items:center;justify-content:center;${HEAD};font-size:16px;color:${WHITE}">TIN NÓNG</div>` +
    `<div data-nocheck style="position:absolute;left:110px;right:0;top:915px;height:45px;overflow:hidden"><div style="position:absolute;left:${x.toFixed(0)}px;top:11px;white-space:nowrap;${BODY};font-size:16px;color:${WHITE}">${K.esc(crawl)}</div></div>` +
    `<div style="position:absolute;right:30px;top:${SCREEN.y + SCREEN.h + 14}px;${HEAD};font-size:16px;color:${DIM}">${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}</div>`;
}
