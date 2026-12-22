// Phong cách · Bảng xếp hạng Tier, bản của khuôn Tier list: bảng S/A/B/C/D cổ điển; mỗi món hiện to ở dưới (tên, giá, lý do,
// nguồn), đóng dấu hạng rồi bay vào hàng. Loại cảnh `tier_board` dùng lõi chung core/tier_board.js.
import { makeTierBoard } from '../../core/tier_board.js';

const P = {
  base: { hook: 3, item: 3, board: 2.6, poll: 2 },
  col: ['#ff7f7f', '#ffbf7f', '#ffdf7f', '#bfff7f', '#7fbfff'], row: '#26262b', lt: '#151515', acc: '#FFD60A',
  headFont: 'TBungee', headY: 75, letterSize: 46, ROW0: 215, RH: 98, CW: 115, CH: 88, GW: 85, PY: 735, boardDY: 0,
  cardFill: '#34343b', cardStroke: false, showScore: false,
  LAND: 2.15, FLY: [1.65, 2.15], hold: 1.15, hookHold: 1.45, hookY: 820,
  pollHint: 'Link con hạng S ở bình luận ghim',
  bg(g, T, K) {
    g.fillStyle = '#18181b'; g.fillRect(0, 0, 1080, 1920);
    g.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 14; i++) g.fillRect(0, i * 140, 1080, 1);
  },
  itemCues(it, start, extra, land) {
    return [
      { name: 'pop', t: start + 0.2, gain: -8 },
      { name: 'stamp', t: start + 1.15 + extra, gain: -4 },
      { name: 'swoosh_down', t: start + 1.65 + extra, gain: -8 },
      it.tierIndex === 0 ? { name: 'impact', t: land, gain: -2 } : { name: 'pop_hi', t: land, gain: -5 },
    ];
  },
  item: {
    canvas(g, T, s, ctx, H, L) {
      const { it, ux } = L;
      fly(g, H, it, ux, T, 125, P.PY + 87.5, 165);
    },
    dom(s, ctx, H, L) {
      const { K, box, font, esc } = H, { it, ux } = L, out = 1 - K.prog(ux, 2.55, 2.95), PY = P.PY, tx = 230;
      const sp = K.prog(ux, 1.15, 1.4), sc = K.lerp(2.2, 1, K.easeOut(sp)), col = P.col[it.tierIndex];
      return box(tx, PY + 26, 295, esc(it.name), `${font('BVP', 900, K.fitSize(it.name, 'BVP', 900, 26, 295, 14))};color:#fff;opacity:${K.prog(ux, 0.2, 0.45) * out};white-space:nowrap`) +
        box(tx, PY + 64, 295, esc(it.price), `${font('BVP', 700, 22)};color:${P.acc};opacity:${K.prog(ux, 0.4, 0.65) * out};white-space:nowrap`) +
        box(tx, PY + 98, 290, esc(it.reason), `${font('BVP', 700, 17)};line-height:22px;color:rgba(255,255,255,.9);opacity:${K.prog(ux, 0.6, 0.9) * out}`) +
        box(tx, PY + 184, 295, esc('Nguồn: ' + it.source), `${font('BVP', 700, 12)};line-height:14px;color:rgba(255,255,255,.5);opacity:${K.prog(ux, 0.8, 1.1) * out}`) +
        (sp > 0 ? `<div style="position:absolute;left:35px;top:${PY - 1}px;width:70px;height:62px;box-sizing:border-box;border:4px solid ${col};border-radius:8px;text-align:center;color:${col};opacity:${Math.min(sp * 3, 1) * out};transform:rotate(-10.3deg) scale(${sc})">` +
          `<div style="${font('BVP', 700, 13)};margin-top:3px">HẠNG</div><div style="${font('TBungee', 400, 35)}">${esc(H.d.tiers[it.tierIndex].key)}</div></div>` : '');
    },
  },
};

// sản phẩm bay từ bảng chi tiết vào ô hàng của nó; vệt mờ theo sau
function fly(g, H, it, ux, T, fx, fy, fw) {
  const { K } = H, fp = K.easeInOut(K.prog(ux, P.FLY[0], P.FLY[1])), [sx, sy] = H.slotPos(it.tierIndex, it.slot);
  if (ux >= P.LAND) return;
  const inA = K.backOut(K.prog(ux, 0, 0.4)), bx = K.lerp(fx, sx, fp), by = K.lerp(fy, sy - P.CH * 0.12, fp), bw = K.lerp(fw, P.GW, fp);
  H.product(g, it, bx, by, bw * inA, T, 1, K, H.gpuLike);
  if (fp > 0 && fp < 1) {
    g.save(); g.globalAlpha = 0.25 * (1 - fp); g.strokeStyle = P.col[it.tierIndex]; g.lineWidth = 18 * (1 - fp);
    g.beginPath(); g.moveTo(fx, fy); g.lineTo(bx, by); g.stroke(); g.restore();
  }
}

export const board = makeTierBoard(P);
export { P as params, fly };
