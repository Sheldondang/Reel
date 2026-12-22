// Phong cách · Bảng xếp hạng Tier: bảng S/A/B/C, card rơi vào hạng S, các ô "?" chờ tập sau, bảng chữ ở dưới.
// Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=tier), viết lại.

import { board as tierListBoard, params as tierListParams } from './tier_list.js';

const HEAD = 'font-family:Osw;font-weight:700';
const BODY = 'font-family:BVP;font-weight:700;text-transform:none';
const TIERS = [['S', '#ff5a5a'], ['A', '#ffb84a'], ['B', '#ffe14a'], ['C', '#7ee06a']];
const BG = '#17181f', CELL = '#2a2c38', TXT = '#f2f2f5', DIM = '#9aa0b4';
const BOARD = { top: 100, row: 74, left: 24, label: 64, cellW: 102, gap: 8 }; // bảng trên trang 540×960
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:34px;right:34px;top:${top}px;${css}">${html}</div>`;
// ô đầu hàng S: chỗ card đậu
const S_CELL = { x: BOARD.left + BOARD.label + BOARD.gap + BOARD.cellW / 2, y: BOARD.top + BOARD.row / 2 };
const panel = (html) => `<div style="position:absolute;left:24px;right:24px;top:440px;bottom:70px;background:${CELL};border-radius:10px;padding:22px 24px">${html}</div>`;

export default {
  label: 'Bảng xếp hạng Tier',
  palette: 'own',
  base: BG,
  fonts: ['700 40px Osw', '700 40px BVP', '900 40px BVP', '400 40px TBungee'],
  setup(ctx) {
    const K = ctx.core;
    L = {
      board: K.bake(1080, 1920, (g) => {
        g.fillStyle = BG; g.fillRect(0, 0, 1080, 1920);
        TIERS.forEach(([, c], r) => {
          const y = (BOARD.top + r * BOARD.row) * 2;
          g.fillStyle = c; g.fillRect(BOARD.left * 2, y, BOARD.label * 2, (BOARD.row - 6) * 2);
          for (let k = 0; k < 4; k++) { g.fillStyle = CELL; g.fillRect((BOARD.left + BOARD.label + BOARD.gap + k * (BOARD.cellW + BOARD.gap)) * 2, y, BOARD.cellW * 2, (BOARD.row - 6) * 2); }
        });
      }),
    };
  },
  // Khuôn Tier list: bảng S/A/B/C/D dùng lõi chung (loại cảnh tier_board), xem tier_list.js
  tierBoard: { base: tierListParams.base, board: tierListBoard, params: tierListParams },
  backdrop(g, T, s, ctx) {
    if (s.kind === 'tier_board') { tierListBoard.backdrop(g, T, s, ctx); return; }
    if (s.kind === 'hook') { g.fillStyle = BG; g.fillRect(0, 0, 1080, 1920); return; }
    g.drawImage(L.board, 0, 0);
  },
  // mở đầu: card lớn giữa màn; các cảnh sau: card nằm ở ô đầu hàng S (cảnh ra mắt: rơi xuống ô đó)
  card(s, ctx) {
    const K = ctx.core;
    if (s.kind === 'hook') return { x: 270, y: 330, w: 420 };
    if (s.kind === 'price') {
      const p = K.backOut(K.prog(s.t, 0.2, 0.8));
      return { x: S_CELL.x, y: K.lerp(-80, S_CELL.y, p), w: 96 };
    }
    return { x: S_CELL.x, y: S_CELL.y, w: 96 };
  },
  scene: {
    tier_board: (s, d, ctx) => ctx.logo() + tierListBoard.scene(s, d, ctx),
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return ctx.logo() + at(60, `<div style="${HEAD};font-size:24px;color:${TXT};text-align:center;letter-spacing:1px">BẢNG XẾP HẠNG ${K.esc(ctx.meta.series)}</div>`) +
        at(500, `<div style="${HEAD};font-size:18px;color:${DIM};text-align:center">${K.esc(d.kicker)}</div>`) +
        at(530, `<div style="${HEAD};font-size:${K.fitSize(d.title.toUpperCase(), 'Osw', 700, 76, 470)}px;line-height:1.05;color:${TXT};text-align:center;white-space:nowrap;opacity:${K.prog(t, 0.4, 0.8)}">${K.esc(d.title)}</div>`) +
        at(630, `<div style="${BODY};font-size:${K.fitSize(d.sub, 'BVP', 700, 26, 470, 13)}px;color:#ffb84a;text-align:center;white-space:nowrap;opacity:${K.prog(t, 1.0, 1.4)}">${K.esc(d.sub)}</div>`) +
        at(700, `<div style="${HEAD};font-size:22px;color:${DIM};text-align:center;opacity:${K.prog(t, 1.8, 2.2)}">XẾP HẠNG NÀO?</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return board(s, ctx) + panel(
        `<div style="${HEAD};font-size:18px;color:${DIM}">${K.esc(d.kicker)}</div>
         <div style="${HEAD};font-size:80px;line-height:1;color:${TXT};margin:8px 0">${K.countUp(d.year, t, 0.8, 1.6, d.year - 10)}</div>
         <div style="${BODY};font-size:20px;color:${DIM};opacity:${K.prog(t, 1.6, 2.0)}">${K.esc(d.priceLabel)}</div>
         <div style="${HEAD};font-size:${K.fitSize(d.price, 'Osw', 700, 48, 440)}px;color:#ffb84a;white-space:nowrap;opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.price)}</div>
         <div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};margin-top:10px;opacity:${K.prog(t, 2.4, 2.8)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      let rows = '';
      d.items.forEach((q, i) => {
        const v = typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value;
        rows += `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.08);opacity:${K.prog(t, 0.3 + i * 0.5, 0.6 + i * 0.5)}">
          <span style="${BODY};font-size:${K.fitSize(q.label, 'BVP', 700, 19, 270, 12)}px;color:${DIM};white-space:nowrap;overflow:hidden">${K.esc(q.label)}</span>
          <span style="${HEAD};font-size:28px;color:${TXT};white-space:nowrap">${K.esc(v)}${K.esc(q.unit)}</span></div>`;
      });
      return board(s, ctx) + panel(`<div style="${HEAD};font-size:18px;color:${DIM};margin-bottom:6px">${K.esc(d.kicker)}</div>${rows}
        <div style="${BODY};font-size:14px;color:${DIM};margin-top:12px;opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:16px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${HEAD};font-size:22px;color:${TXT}"><span style="white-space:nowrap;font-size:${K.fitSize(q.name.toUpperCase(), 'Osw', 700, 22, 260, 12)}px">${K.esc(q.name)}</span><span style="white-space:nowrap">${K.fmt(q.value, 0, K.isYear(q.value, d.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:12px;margin-top:6px;border-radius:6px;background:rgba(255,255,255,.1)"><div style="height:12px;border-radius:6px;width:${(q.value / mx) * 100 * p}%;background:${c}"></div></div></div>`;
      };
      return board(s, ctx) + panel(`<div style="${HEAD};font-size:${K.fitSize(d.kicker.toUpperCase(), 'Osw', 700, 18, 440, 12)}px;color:${DIM};white-space:nowrap;margin-bottom:12px">${K.esc(d.kicker)}</div>` +
        side(d.a, 0.4, '#ff5a5a') + side(d.b, 0.9, DIM) +
        `<div style="${HEAD};font-size:${K.fitSize(d.verdict.toUpperCase(), 'Osw', 700, 30, 440, 13)}px;color:#ffb84a;white-space:nowrap;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.verdict)}</div>
         <div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};margin-top:8px;opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return board(s, ctx) + panel(
        `<div style="${HEAD};font-size:${K.fitSize(d.kicker.toUpperCase(), 'Osw', 700, 18, 440, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</div>
         <div style="display:flex;align-items:center;gap:18px;margin:6px 0"><span style="${HEAD};font-size:110px;line-height:1;color:${TXT}">${K.countUp(d.value, t, 0.3, 1.4)}</span>
           <span style="display:inline-block;background:#ff5a5a;color:#111;${HEAD};font-size:40px;padding:2px 16px;border-radius:6px;transform:scale(${K.backOut(K.prog(t, 1.4, 1.8))})">HẠNG S</span></div>
         <div style="${HEAD};font-size:${K.fitSize(d.label.toUpperCase(), 'Osw', 700, 26, 440, 13)}px;color:#ffb84a;white-space:nowrap">${K.esc(d.label)}</div>
         <div style="${BODY};font-size:18px;color:${TXT};margin-top:6px">${K.esc(d.from)} – ${K.esc(d.to)}</div>
         <div style="${BODY};font-size:13px;line-height:1.4;color:${DIM};margin-top:10px;opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;opacity:${K.prog(t, a, a + 0.25)}"><span style="${BODY};font-size:${K.fitSize(r.label, 'BVP', 700, 21, 360, 12)}px;color:${TXT};white-space:nowrap">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:32px;height:32px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return board(s, ctx) + panel(
        `<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="${HEAD};font-size:${K.fitSize(d.kicker.toUpperCase(), 'Osw', 700, 18, 230, 12)}px;color:${DIM};white-space:nowrap">${K.esc(d.kicker)}</span><span style="${HEAD};font-size:${K.fitSize(pct + d.stat.unit, 'Osw', 700, 44, 200, 18)}px;color:${TXT};white-space:nowrap">${pct}${K.esc(d.stat.unit)}</span></div>
         <div style="${BODY};font-size:13px;line-height:1.35;color:${DIM};margin:4px 0 8px">${K.esc(d.stat.note)}</div>${rows}
         <div style="${HEAD};font-size:${K.fitSize(d.verdict.toUpperCase(), 'Osw', 700, 28, 440, 13)}px;color:#ffb84a;white-space:nowrap;margin-top:8px;opacity:${K.prog(t, 3.5, 3.9)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const opt = (x, c, st) => `<span style="display:inline-block;background:${c};color:#111;${HEAD};font-size:${K.fitSize(x.toUpperCase(), 'Osw', 700, 26, 160, 13)}px;padding:6px 20px;border-radius:8px;margin-right:12px;white-space:nowrap;transform:scale(${K.backOut(K.prog(t, st, st + 0.35))})">${K.esc(x)}</span>`;
      return board(s, ctx) + panel(
        `<div style="${HEAD};font-size:40px;line-height:1.1;color:${TXT};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>
         <div style="${BODY};font-size:${K.fitSize(d.question, 'BVP', 700, 22, 440, 12)}px;color:${DIM};white-space:nowrap;margin:14px 0">${K.esc(d.question)}</div>
         <div>${opt(d.a, '#ff5a5a', 1.0)}${opt(d.b, '#7ee06a', 1.3)}</div>
         <div style="${BODY};font-size:13px;color:${DIM};margin-top:14px;opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay() {},
  // bảng trượt vào từ phải trong 0,25 giây
  transition(t, s, ctx) {
    if (t >= 0.25) return null;
    return { stage: { transform: `translateX(${(540 * (1 - ctx.core.easeOut(t / 0.25))).toFixed(1)}px)` } };
  },
};

// chữ S/A/B/C và các ô "?" (trừ ô card đậu)
function board(s, ctx) {
  let h = ctx.logo('top:30px');
  h += `<div style="position:absolute;left:24px;right:100px;top:44px;${HEAD};font-size:${ctx.core.fitSize(`BẢNG XẾP HẠNG ${ctx.meta.series}`, 'Osw', 700, 22, 400, 12)}px;color:${TXT};white-space:nowrap">BẢNG XẾP HẠNG ${ctx.core.esc(ctx.meta.series)}</div>`;
  TIERS.forEach(([n], r) => {
    const y = BOARD.top + r * BOARD.row;
    h += `<div style="position:absolute;left:${BOARD.left}px;width:${BOARD.label}px;top:${y}px;height:${BOARD.row - 6}px;display:flex;align-items:center;justify-content:center;${HEAD};font-size:40px;color:#111">${n}</div>`;
    for (let k = 0; k < 4; k++) {
      if (r === 0 && k === 0) continue;
      h += `<div style="position:absolute;left:${BOARD.left + BOARD.label + BOARD.gap + k * (BOARD.cellW + BOARD.gap)}px;width:${BOARD.cellW}px;top:${y}px;height:${BOARD.row - 6}px;display:flex;align-items:center;justify-content:center;${HEAD};font-size:30px;color:#555a6e">?</div>`;
    }
  });
  return h;
}
