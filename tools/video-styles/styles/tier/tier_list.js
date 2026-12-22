// Phong cách · Bảng xếp hạng Tier, bản của khuôn Tier list: bảng S/A/B/C/D cổ điển; mỗi món hiện to ở dưới (tên, giá, lý do,
// nguồn), đóng dấu hạng rồi bay vào hàng. Loại cảnh `tier_board` dùng lõi chung core/tier_board.js.
import { makeTierBoard, flyProduct } from '../../core/tier_board.js';

const P = {
  base: { hook: 3, item: 3, board: 2.6, poll: 2 },
  col: ['#ff7f7f', '#ffbf7f', '#ffdf7f', '#bfff7f', '#7fbfff'], row: '#26262b', lt: '#151515', acc: '#FFD60A',
  headFont: 'TBungee', headY: 75, letterSize: 46, ROW0: 215, RH: 98, CW: 115, CH: 88, GW: 85, PY: 735, boardDY: 0,
  cardFill: '#34343b', cardStroke: false, showScore: false,
  hookHold: 1.45, hookY: 820,
  pollHint: 'Link con hạng S ở bình luận ghim',
  bg(g, T, K) {
    g.fillStyle = '#18181b'; g.fillRect(0, 0, 1080, 1920);
    g.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 14; i++) g.fillRect(0, i * 140, 1080, 1);
  },
  itemCues(it, start, pl, land) {
    return [
      { name: 'pop', t: start + 0.2, gain: -8 },
      { name: 'stamp', t: start + pl.stamp[0], gain: -4 },
      { name: 'swoosh_down', t: start + pl.fly[0], gain: -8 },
      it.tierIndex === 0 ? { name: 'impact', t: land, gain: -2 } : { name: 'pop_hi', t: land, gain: -5 },
    ];
  },
  item: {
    // Layout of an item scene of D seconds (D grows with the voice line): the name and price show at once, the reason at
    // ~30%, the stamp at ~80%, the card flies into its row from 85% to the end of the scene.
    plan: (D) => ({ reason: 0.3 * D, source: 0.32 * D, stamp: [0.8 * D, 0.8 * D + 0.25], fly: [0.85 * D, D], out: [0.87 * D, 0.97 * D] }),
    canvas(g, T, s, ctx, H, L) {
      flyProduct(g, H, L.it, L, T, 125, P.PY + 87.5, 165, P);
    },
    dom(s, ctx, H, L) {
      const { K, box, font, esc } = H, { it, u, pl } = L, out = 1 - K.prog(u, pl.out[0], pl.out[1]), PY = P.PY, tx = 230;
      const sp = K.prog(u, pl.stamp[0], pl.stamp[1]), sc = K.lerp(2.2, 1, K.easeOut(sp)), col = P.col[it.tierIndex];
      return box(tx, PY + 26, 295, esc(it.name), `${font('BVP', 900, K.fitSize(it.name, 'BVP', 900, 26, 295, 14))};color:#fff;opacity:${K.prog(u, 0.2, 0.45) * out};white-space:nowrap`) +
        box(tx, PY + 64, 295, esc(it.price), `${font('BVP', 700, 22)};color:${P.acc};opacity:${K.prog(u, 0.4, 0.65) * out};white-space:nowrap`) +
        box(tx, PY + 98, 290, esc(it.reason), `${font('BVP', 700, 17)};line-height:22px;color:rgba(255,255,255,.9);opacity:${K.prog(u, pl.reason, pl.reason + 0.3) * out}`) +
        box(tx, PY + 184, 295, esc('Nguồn: ' + it.source), `${font('BVP', 700, 12)};line-height:14px;color:rgba(255,255,255,.5);opacity:${K.prog(u, pl.source, pl.source + 0.3) * out}`) +
        (sp > 0 ? `<div style="position:absolute;left:35px;top:${PY - 1}px;width:70px;height:62px;box-sizing:border-box;border:4px solid ${col};border-radius:8px;text-align:center;color:${col};opacity:${Math.min(sp * 3, 1) * out};transform:rotate(-10.3deg) scale(${sc})">` +
          `<div style="${font('BVP', 700, 13)};margin-top:3px">HẠNG</div><div style="${font('TBungee', 400, 35)}">${esc(H.d.tiers[it.tierIndex].key)}</div></div>` : '');
    },
  },
};

export const board = makeTierBoard(P);
export { P as params };
