// Phong cách · Giám khảo chấm điểm (khuôn Tier list): mỗi món hiện bảng 5 tiêu chí (nhãn TỐT / ĐƯỢC / KÉM và dữ kiện),
// điểm đếm lên, đóng dấu hạng, bay vào bảng; thẻ trên bảng có điểm. Loại cảnh `tier_board` dùng lõi core/tier_board.js.
import { makeTierBoard, flyProduct } from '../../core/tier_board.js';
import tier from '../tier/style.js';

const LV = [['KÉM', '#ff6b6b'], ['ĐƯỢC', '#ffd43b'], ['TỐT', '#51cf66']]; // theo mức 0 kém, 1 được, 2 tốt
const LEVEL_INDEX = { bad: 0, ok: 1, good: 2 };

const P = {
  base: { hook: 3, item: 3.7, board: 2.6, poll: 2 },
  col: ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7'], row: '#18233a', lt: '#0e1626', acc: '#f5c542',
  headFont: 'TBungee', headY: 60, letterSize: 33, ROW0: 159, RH: 75, CW: 98, CH: 65, GW: 65, PY: 550, boardDY: 90,
  cardFill: '#22304d', cardStroke: false, showScore: true,
  hookHold: 1.45, hookY: 700,
  pollHint: 'Bảng điểm đầy đủ ở bình luận ghim',
  hookSub: d => `${d.rubric.length} tiêu chí · chấm từng con · không nể nang`,
  bg(g, T) {
    const r = g.createRadialGradient(540, 300, 50, 540, 300, 1400);
    r.addColorStop(0, '#1d2c4d'); r.addColorStop(1, '#0a101c'); g.fillStyle = r; g.fillRect(0, 0, 1080, 1920);
    g.save(); g.globalAlpha = 0.07; g.fillStyle = '#f5c542';
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + i * 0.3 + Math.sin(T * 0.4) * 0.05;
      g.beginPath(); g.moveTo(540, -200); g.lineTo(540 + Math.cos(a) * 2600, -200 + Math.sin(a + 1.57) * 2600); g.lineTo(540 + Math.cos(a + 0.08) * 2600, -200 + Math.sin(a + 1.65) * 2600); g.fill();
    }
    g.restore();
  },
  itemCues(it, start, pl, land) {
    const ev = [{ name: 'pop', t: start + 0.15, gain: -8 }];
    it.criteria.forEach((c, i) => ev.push({ name: c.level === 'good' ? 'ok' : c.level === 'bad' ? 'no' : 'tick0', t: start + pl.crit[i], gain: c.level === 'ok' ? -11 : -8 }));
    ev.push({ name: 'stamp', t: start + pl.stamp[0], gain: -4 }, { name: 'ting', t: start + pl.stamp[0] + 0.2, gain: -8 }, { name: 'swoosh_down', t: start + pl.fly[0], gain: -8 },
      it.tierIndex === 0 ? { name: 'impact', t: land, gain: -2 } : { name: 'pop_hi', t: land, gain: -5 });
    return ev;
  },
  item: {
    // Layout of an item scene of D seconds (D grows with the voice line): the 5 criteria show evenly between 15% and 75%,
    // the score counts up from 75% to 85%, the stamp lands at 85%, the card flies into its row from 90% to the end.
    plan: (D) => ({ crit: [0, 1, 2, 3, 4].map(i => D * (0.15 + 0.12 * i)), count: [0.75 * D, 0.85 * D], stamp: [0.85 * D, 0.85 * D + 0.25], fly: [0.9 * D, D], out: [0.92 * D, 0.98 * D] }),
    canvas(g, T, s, ctx, H, L) {
      const { K } = H, { it, u, pl } = L, PY = P.PY, out = 1 - K.prog(u, pl.out[0], pl.out[1]);
      g.save(); g.globalAlpha = K.easeOut(K.prog(u, 0, 0.3)) * out; H.rr(g, 20, PY, 500, 385, 12);
      g.fillStyle = 'rgba(10,16,30,.92)'; g.fill(); g.strokeStyle = 'rgba(245,197,66,.5)'; g.lineWidth = 1.5; g.stroke(); g.restore();
      it.criteria.forEach((c, i) => {
        const a = K.prog(u, pl.crit[i], pl.crit[i] + 0.22); if (a <= 0) return;
        const y = PY + 107 + i * 46;
        g.save(); g.globalAlpha = a * out; H.rr(g, 35, y - 22, 470, 40, 7); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.restore();
      });
      const tp = K.prog(u, pl.count[0], pl.count[1]);
      if (tp > 0) {
        const v = K.lerp(0, it.score, K.easeOut(tp));
        g.save(); g.globalAlpha = out; H.rr(g, 47, PY + 365, 280, 7, 3.5); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
        H.rr(g, 47, PY + 365, 280 * v / 100, 7, 3.5); g.fillStyle = P.col[it.tierIndex]; g.fill(); g.restore();
      }
      flyProduct(g, H, it, L, T, 87.5, PY + 47.5, 110, P);
    },
    dom(s, ctx, H, L) {
      const { K, box, font, esc } = H, { it, u, pl } = L, PY = P.PY, out = 1 - K.prog(u, pl.out[0], pl.out[1]), col = P.col[it.tierIndex];
      let html = box(160, PY + 24, 350, esc(it.name), `${font('BVP', 900, K.fitSize(it.name, 'BVP', 900, 25, 350, 14))};color:#fff;opacity:${K.prog(u, 0.15, 0.4) * out};white-space:nowrap`) +
        box(160, PY + 56, 140, esc(it.price), `${font('BVP', 700, 18)};color:${P.acc};opacity:${K.prog(u, 0.3, 0.55) * out};white-space:nowrap`) +
        // nguồn có thể dài: xuống tối đa hai dòng, nằm trên hàng tiêu chí đầu
        box(300, PY + 52, 210, esc('Nguồn: ' + it.source), `${font('BVP', 700, 12)};line-height:13px;color:rgba(255,255,255,.5);text-align:right;opacity:${K.prog(u, 0.3, 0.55) * out}`);
      it.criteria.forEach((c, i) => {
        const a0 = pl.crit[i], a = K.prog(u, a0, a0 + 0.22); if (a <= 0) return;
        const y = PY + 107 + i * 46, lv = LEVEL_INDEX[c.level], cs = K.backOut(K.prog(u, a0 + 0.08, a0 + 0.3)), rub = H.d.rubric[i];
        html += `<div style="position:absolute;left:0;top:0;width:540px;opacity:${out}">` +
          box(47, y - 17, 150, esc(rub.name), `${font('BVP', 700, K.fitSize(rub.name, 'BVP', 700, 15, 150, 12))};color:#fff;opacity:${a};white-space:nowrap`) +
          box(47, y + 1, 150, `${rub.weight}%`, `${font('BVP', 700, 12)};color:rgba(255,255,255,.55);opacity:${a}`) +
          `<div style="position:absolute;left:${200 - 31}px;top:${y - 15}px;width:62px;height:26px;border-radius:13px;background:${LV[lv][1]};color:${P.lt};display:flex;align-items:center;justify-content:center;${font('BVP', 900, 13)};transform:scale(${Math.max(cs, 0.001)})">${LV[lv][0]}</div>` +
          `<div style="position:absolute;left:243px;top:${y - 22}px;width:260px;height:40px;display:flex;align-items:center;${font('BVP', 700, 13)};line-height:15px;color:rgba(255,255,255,.88);opacity:${K.prog(u, a0 + 0.12, a0 + 0.3)}">${esc(c.fact)}</div></div>`;
      });
      const tp = K.prog(u, pl.count[0], pl.count[1]);
      if (tp > 0) {
        const v = Math.round(K.lerp(0, it.score, K.easeOut(tp)) * 2) / 2;
        html += box(47, PY + 337, 140, 'TỔNG ĐIỂM', `${font('BVP', 700, 15)};color:rgba(255,255,255,.7);opacity:${out};white-space:nowrap`) +
          box(190, PY + 331, 200, `${String(v).replace('.', ',')} / 100`, `${font('BVP', 900, 28)};color:${P.acc};opacity:${out};white-space:nowrap`);
      }
      const sp = K.prog(u, pl.stamp[0], pl.stamp[1]), sc = K.lerp(2.2, 1, K.easeOut(sp));
      if (sp > 0) {
        html += `<div style="position:absolute;left:405px;top:${PY + 314}px;width:70px;height:62px;box-sizing:border-box;border:4px solid ${col};border-radius:8px;text-align:center;color:${col};opacity:${Math.min(sp * 3, 1) * out};transform:rotate(-10.3deg) scale(${sc})">` +
          `<div style="${font('BVP', 700, 13)};margin-top:3px">HẠNG</div><div style="${font('TBungee', 400, 35)}">${esc(H.d.tiers[it.tierIndex].key)}</div></div>`;
      }
      return html;
    },
  },
};

const tierBoard = makeTierBoard(P);

// The common scene kinds (opening, today, list, ...) are the Tier style's: this style only changes the board scene.
export default {
  ...tier,
  label: 'Giám khảo chấm điểm',
  base: '#0e1626',
  fonts: ['900 40px BVP', '700 40px BVP', '400 40px TBungee', '700 40px Osw'],
  tierBoard: { base: P.base, board: tierBoard, params: P },
  backdrop: (g, T, s, ctx) => (s.kind === 'tier_board' ? tierBoard.backdrop(g, T, s, ctx) : tier.backdrop(g, T, s, ctx)),
  scene: { ...tier.scene, tier_board: (s, d, ctx) => ctx.logo() + tierBoard.scene(s, d, ctx) },
};
