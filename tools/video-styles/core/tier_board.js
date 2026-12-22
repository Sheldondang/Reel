// Loại cảnh "bảng tier" của thư viện phong cách (docs/decisions/2026-12-22-tier-list-template.md).
// Một bảng S/A/B/C/D dùng chung cho các phong cách của khuôn Tier list (tier, judge): mở đầu với bảng trống trượt vào,
// mỗi món hiện to rồi đóng dấu hạng và bay vào đúng hàng (các món trước còn nguyên, hàng sáng lên khi món rơi vào),
// cả bảng với món hạng S nổi bật, rồi câu hỏi kết. Phong cách chỉ khai báo màu, kích thước và bảng chi tiết của từng món (`panel`).
// Tất định: mọi thứ tính từ thời gian t và dữ liệu; hình vẽ ở canvas nền (backdrop), chữ ở DOM (để kiểm tràn chữ).
// Toạ độ tính theo trang 540×960; canvas 1080×1920 được co ×2.

const W = 540;
const NB = '\u00a0';

/** Thời gian trong cảnh sau khi bỏ phần cảnh dài thêm: tới `hold` chạy thật, rồi đứng yên `extra` giây (chờ giọng đọc xong),
 * rồi chạy tiếp. Cảnh dài đúng thời lượng gốc (extra = 0) thì u không đổi. */
export const heldTime = (u, hold, extra) => (u <= hold ? u : u <= hold + extra ? hold : u - extra);

// product flies from the detail panel into its row slot; before that it drifts gently (bob, slow turn of the fans)
export function flyProduct(g, H, it, L, T, fx, fy, fw, P) {
  const { K } = H, { u, D, pl } = L;
  if (u >= D) return;
  const fp = K.easeInOut(K.prog(u, pl.fly[0], pl.fly[1])), [sx, sy] = H.slotPos(it.tierIndex, it.slot);
  const idle = 1 - fp, bob = Math.sin(T * 2.2) * 3 * idle, breathe = 1 + Math.sin(T * 1.6) * 0.025 * idle;
  const inA = K.backOut(K.prog(u, 0, 0.4)), bx = K.lerp(fx, sx, fp), by = K.lerp(fy + bob, sy - P.CH * 0.12, fp), bw = K.lerp(fw * breathe, P.GW, fp);
  H.product(g, it, bx, by, bw * inA, T, 1, K, H.gpuLike);
  if (fp > 0 && fp < 1) {
    g.save(); g.globalAlpha = 0.25 * (1 - fp); g.strokeStyle = P.col[it.tierIndex]; g.lineWidth = 18 * (1 - fp);
    g.beginPath(); g.moveTo(fx, fy); g.lineTo(bx, by); g.stroke(); g.restore();
  }
}

export const pad2 = n => String(n).padStart(2, '0');

/** Thời lượng gốc của từng loại cảnh (giây), để trang tính cảnh dài ra theo giọng. */
export const baseOf = P => ({ hook: P.base.hook, item: P.base.item, board: P.base.board, poll: P.base.poll });

export function makeTierBoard(P) {
  const LW = 100; // cột chữ hạng

  const timing = (d) => {
    const key = d;
    if (timing.cache && timing.cache.key === key) return timing.cache.value;
    const items = d.items.map((it) => {
      // the item scene is as long as its voice line: its animation is laid out in fractions of that length (P.item.plan),
      // the card lands in its row as the scene ends
      return { it, start: it.start, land: it.start + it.dur };
    });
    const value = { items, boardExtra: Math.max(0, d.boardDur - P.base.board), hookExtra: Math.max(0, d.hookDur - P.base.hook) };
    timing.cache = { key, value };
    return value;
  };

  const slotPos = (tier, slot) => [LW + 22 + slot * (P.CW + 7) + P.CW / 2, P.ROW0 + tier * P.RH + (P.RH - 6) / 2];
  const rowTop = i => P.ROW0 + i * P.RH;

  // ---------- hình sản phẩm: ảnh thật, hoặc hình card chung / thẻ chữ ----------
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, Math.max(w, 0), Math.max(h, 0), Math.max(r, 0)); }
  const brandColor = b => ({ nvidia: '#76b900', amd: '#e8302c', intel: '#0071c5' }[String(b || '').toLowerCase()] || '#8892a6');
  function product(g, it, cx, cy, w, t, a = 1, K, isGpu) {
    if (!(w > 2)) return;
    if (it.img) {
      const maxH = w * 0.62, [ox, oy, dw, dh] = K.fitBox(it.img.width, it.img.height, w, maxH);
      g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = w * 0.05; g.shadowOffsetY = w * 0.03;
      g.drawImage(it.img, cx - w / 2 + ox, cy - maxH / 2 + oy, dw, dh); g.restore();
      return;
    }
    if (isGpu) { gpu(g, cx, cy, w, brandColor(it.brand), t, a); return; }
    // thẻ chữ: tấm bo góc màu hãng với tên món ở DOM (đã có chữ dưới ảnh), ở đây chỉ vẽ nền và dải màu
    const h = w * 0.5;
    g.save(); g.globalAlpha = a; g.translate(cx, cy);
    rr(g, -w / 2, -h / 2, w, h, w * 0.07); g.fillStyle = '#2b2e35'; g.fill();
    rr(g, -w / 2, -h / 2, w, h * 0.16, w * 0.07); g.fillStyle = brandColor(it.brand); g.fill();
    g.restore();
  }
  function gpu(g, cx, cy, w, ac, t, a = 1) {
    const h = w * 0.42; g.save(); g.globalAlpha = a; g.translate(cx, cy);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = w * 0.08; g.shadowOffsetY = w * 0.04;
    rr(g, -w / 2, -h / 2, w, h, w * 0.06); g.fillStyle = '#2b2e35'; g.fill(); g.shadowColor = 'transparent';
    rr(g, -w / 2, -h / 2, w, h * 0.16, w * 0.06); g.fillStyle = ac; g.fill();
    g.fillStyle = '#3a3e47'; rr(g, -w / 2 + w * 0.03, h / 2 - h * 0.12, w * 0.55, h * 0.1, 2); g.fill();
    for (const fx of [-0.24, 0.24]) {
      const R = h * 0.36, X = fx * w, Y = h * 0.06;
      g.beginPath(); g.arc(X, Y, R, 0, 7); g.fillStyle = '#15171b'; g.fill();
      g.save(); g.translate(X, Y); g.rotate(t * 9 + fx * 3); g.fillStyle = '#4a4f5a';
      for (let k = 0; k < 7; k++) { g.rotate(Math.PI * 2 / 7); g.beginPath(); g.ellipse(R * 0.5, 0, R * 0.42, R * 0.16, 0.5, 0, 7); g.fill(); }
      g.beginPath(); g.arc(0, 0, R * 0.22, 0, 7); g.fillStyle = ac; g.fill(); g.restore();
    }
    g.restore();
  }
  const isGpuData = d => /vga|card|gpu|đồ họa|do hoa/i.test(`${d.category}`);

  // ---------- DOM ----------
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  /** Một khối chữ: góc trên-trái (x, y), rộng w, căn `align`; css thêm vào. */
  const box = (x, y, w, html, css = '') => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;${css}">${html}</div>`;
  const font = (family, weight, size) => `font-family:${family};font-weight:${weight};font-size:${size}px;line-height:${Math.round(size * 1.12)}px`;
  const sub = s => String(s ?? '').replace(/ ([\d%]+)$/, `${NB}$1`);

  // đường chia tên món thành tối đa 2 dòng ở khoảng trắng gần giữa
  function nameLines(name) {
    const s = String(name);
    if (s.length <= 15) return [s];
    const mid = s.length / 2; let best = -1;
    for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return best < 0 ? [s] : [s.slice(0, best), s.slice(best + 1)];
  }

  // ---------- nền: màu nền, hàng, thẻ đã đậu, bảng chi tiết món ----------
  function backdrop(g, T, s, ctx) {
    const K = ctx.core, d = ctx.board, tm = timing(d), gpuLike = isGpuData(d);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    P.bg(g, T, K);
    g.scale(2, 2);
    // hàng
    d.tiers.forEach((tr, i) => {
      const a = K.easeOut(K.prog(T, 0.3 + i * 0.1, 0.75 + i * 0.1)), ox = (1 - a) * -W, y = rowTop(i), col = P.col[i], rh = P.RH - 6;
      g.save(); g.translate(ox, 0);
      let fl = 0;
      tm.items.forEach(({ it, land }) => { if (it.tierIndex === i) { const p = K.prog(T, land, land + 0.65); if (p > 0 && p < 1) fl = Math.max(fl, 1 - p); } });
      const glow = i === 0 && T > d.boardStart ? 0.5 + 0.5 * Math.sin((T - d.boardStart) * 6) : 0;
      rr(g, 15, y, W - 30, rh, 5); g.fillStyle = P.row; g.fill();
      if (fl || glow) { g.save(); g.globalAlpha = Math.max(fl, glow) * 0.35; g.fillStyle = col; g.fill(); g.restore(); }
      g.beginPath(); g.roundRect(15, y, LW - 5, rh, [5, 0, 0, 5]); g.fillStyle = col; g.fill();
      g.restore();
    });
    // thẻ đã đậu (nền thẻ và hình món; tên món ở DOM)
    tm.items.forEach(({ it, land }) => {
      if (T < land) return;
      const [sx, sy] = slotPos(it.tierIndex, it.slot), p = K.prog(T, land, land + 0.35), sc = 1 + (1 - K.easeOut(p)) * 0.18;
      const sg = it.tierIndex === 0 && T > d.boardStart ? 1 + 0.06 * Math.sin((T - d.boardStart) * 6) : 1;
      const shk = shake(T, tm);
      g.save(); g.translate(sx + shk[0], sy + shk[1]); g.scale(sc * sg, sc * sg);
      rr(g, -P.CW / 2, -P.CH / 2, P.CW, P.CH, 7); g.fillStyle = P.cardFill; g.fill();
      if (P.cardStroke) { g.strokeStyle = P.col[it.tierIndex]; g.lineWidth = 1.5; g.stroke(); }
      product(g, it, 0, -P.CH * 0.12, P.GW, T, 1, K, gpuLike);
      g.restore();
    });
    // bảng chi tiết của cảnh (món đang xét, mở đầu, cả bảng, câu hỏi kết)
    panelCanvas(g, T, s, ctx, helpers(ctx, tm));
    g.restore();
  }

  const shake = (T, tm) => {
    let sh = 0;
    tm.items.forEach(({ it, land }) => { const u = T - land; if (u > 0 && u < 0.25) sh = Math.max(sh, (1 - u / 0.25) * (it.tierIndex === 0 ? 7 : 4)); });
    return sh ? [Math.sin(T * 170) * sh, Math.cos(T * 130) * sh] : [0, 0];
  };

  const helpers = (ctx, tm) => ({ K: ctx.core, d: ctx.board, tm, slotPos, rr, product, gpu, gpuLike: isGpuData(ctx.board), LW, box, font, esc, nameLines, sub, brandColor });

  // ---------- chữ ----------
  function scene(s, d0, ctx) {
    const K = ctx.core, d = ctx.board, tm = timing(d), T = s.T, out = [];
    // đầu trang
    const a = K.easeOut(K.prog(T, 0, 0.5)), dy = (1 - a) * -60, hy = P.headY;
    const sub1 = `${d.category} TẦM ${d.price_range}`.toUpperCase();
    out.push(`<div style="position:absolute;left:0;top:0;width:${W}px;transform:translateY(${dy}px);opacity:${a}">` +
      box(10, hy - 26, 520, `TIER LIST #${pad2(d.episode)}`, `${font(P.headFont, 400, 36)};color:${P.acc};text-align:center;white-space:nowrap`) +
      box(10, hy + 12, 520, esc(sub1), `${font('BVP', 700, K.fitSize(sub1, 'BVP', 700, 20, 500))};color:#fff;text-align:center;white-space:nowrap`) +
      box(10, hy + 40, 520, esc(d.question), `${font('BVP', 700, K.fitSize(d.question, 'BVP', 700, 13.5, 500, 12))};color:rgba(255,255,255,.62);text-align:center;white-space:nowrap;opacity:${K.easeOut(K.prog(T, 0.4, 0.9))}`) +
      '</div>');
    // chữ hạng và chú thích
    d.tiers.forEach((tr, i) => {
      const al = K.easeOut(K.prog(T, 0.3 + i * 0.1, 0.75 + i * 0.1)), ox = (1 - al) * -W, y = rowTop(i), rh = P.RH - 6;
      let fl = 0;
      tm.items.forEach(({ it, land }) => { if (it.tierIndex === i) { const p = K.prog(T, land, land + 0.65); if (p > 0 && p < 1) fl = Math.max(fl, 1 - p); } });
      const cap = String(tr.label).toUpperCase(), cx = 15 + (LW - 5) / 2;
      out.push(`<div style="position:absolute;left:0;top:0;width:${W}px;transform:translateX(${ox}px)">` +
        `<div style="position:absolute;left:15px;top:${y + rh * 0.04}px;width:${LW - 5}px;text-align:center;color:${P.lt};${font('TBungee', 400, P.letterSize)};transform:scale(${1 + fl * 0.25});transform-origin:center">${esc(tr.key)}</div>` +
        box(15, y + rh * 0.04 + P.letterSize * 1.1, LW - 5, esc(cap), `${font('BVP', 700, 12)};color:${P.lt};text-align:center;padding:0 3px;box-sizing:border-box;width:${LW - 5}px`) +
        '</div>');
    });
    // tên món trên thẻ đã đậu
    tm.items.forEach(({ it, land }) => {
      if (T < land) return;
      const [sx, sy] = slotPos(it.tierIndex, it.slot), p = K.prog(T, land, land + 0.35), sc = 1 + (1 - K.easeOut(p)) * 0.18;
      const sg = it.tierIndex === 0 && T > d.boardStart ? 1 + 0.06 * Math.sin((T - d.boardStart) * 6) : 1, shk = shake(T, tm);
      const lines = nameLines(it.name), size = Math.max(12, Math.min(13, ...lines.map(l => K.fitSize(l, 'BVP', 700, 13, P.CW - 6, 12))));
      const sc2 = sc * sg;
      let extra = '';
      if (P.showScore) extra = `<div style="position:absolute;right:5px;top:3px;${font('BVP', 900, 12)};color:${P.col[it.tierIndex]}">${esc(String(it.score).replace('.', ','))}</div>`;
      out.push(`<div style="position:absolute;left:${sx - P.CW / 2}px;top:${sy - P.CH / 2}px;width:${P.CW}px;height:${P.CH}px;transform:translate(${shk[0]}px,${shk[1]}px) scale(${sc2});transform-origin:center">` +
        `<div style="position:absolute;left:3px;right:3px;bottom:3px;text-align:center;color:#fff;${font('BVP', 700, size)}">${lines.map(esc).join('<br>')}</div>${extra}</div>`);
    });
    out.push(panelDom(s, ctx, helpers(ctx, tm)));
    return out.join('');
  }


  // ---------- bảng chi tiết của cảnh: mở đầu, món (của phong cách), cả bảng, câu hỏi kết ----------
  const PYB = () => P.PY + P.boardDY;
  const itemOf = (s, d) => (s.part === 'item' ? d.items[s.item] : null);
  const localItem = (s, H) => {
    const e = H.tm.items[s.item], u = s.T - e.start;
    return { it: e.it, e, u, D: e.it.dur, pl: P.item.plan(e.it.dur) };
  };
  function panelCanvas(g, T, s, ctx, H) {
    const K = H.K, d = H.d;
    if (s.part === 'item') { P.item.canvas(g, T, s, ctx, H, localItem(s, H)); return; }
    if (s.part === 'poll') {
      const u = T - d.pollStart, y = PYB() + 105;
      [['#2ecc71', 150], ['#ff4757', 390]].forEach(([col, bx], k) => {
        const pa = K.backOut(K.prog(u, 0.25 + k * 0.12, 0.6 + k * 0.12)), pulse = 1 + 0.04 * Math.sin(u * 8 + k * 2);
        g.save(); g.translate(bx, y); g.scale(pa * pulse, pa * pulse); rr(g, -100, -30, 200, 60, 30); g.fillStyle = col; g.fill(); g.restore();
      });
    }
  }
  function panelDom(s, ctx, H) {
    const K = H.K, d = H.d, T = s.T;
    if (s.part === 'open') {
      const u = T, ux = heldTime(u, P.hookHold, H.tm.hookExtra);
      const a = K.backOut(K.prog(ux, 1.0, 1.4)), o = 1 - K.prog(ux, 2.6, 2.95), text = String(d.hook_text).toUpperCase();
      const size = Math.min(32, K.fitSize(text.split(' ').slice(0, Math.ceil(text.split(' ').length / 2)).join(' '), 'BVP', 900, 32, 440, 14));
      const subLine = P.hookSub ? P.hookSub(d) : '';
      return `<div style="position:absolute;left:20px;top:${P.hookY - 44}px;width:500px;text-align:center;opacity:${o};transform:scale(${Math.max(a, 0.001)});transform-origin:center">` +
        `<div style="${font('BVP', 900, size)};line-height:${Math.round(size * 1.22)}px;color:${P.acc}">${esc(text)}</div>` +
        (subLine ? `<div style="${font('BVP', 700, 16)};margin-top:12px;color:rgba(255,255,255,.7)">${esc(subLine)}</div>` : '') + '</div>';
    }
    if (s.part === 'item') return P.item.dom(s, ctx, H, localItem(s, H));
    const PY = PYB();
    if (s.part === 'board') {
      const u = T - d.boardStart, ux = heldTime(u, 1.0, H.tm.boardExtra), a = K.backOut(K.prog(ux, 0, 0.4)), o = 1 - K.prog(u, d.boardDur - 0.3, d.boardDur);
      const names = [...new Set(d.items.flatMap(it => String(it.source).split(/\s*,\s*/)).filter(Boolean))];
      const src = `Nguồn: ${names.join(', ')}`, tp = d.board.top_pick, bp = d.board.budget_pick;
      const fs = Math.min(K.fitSize(tp, 'BVP', 900, 27, 500), K.fitSize(bp, 'BVP', 900, 27, 500));
      return `<div style="position:absolute;left:0;top:0;width:${W}px;opacity:${o}">` +
        box(10, PY + 28, 520, 'CHỐT BẢNG', `${font('BVP', 700, 17)};color:rgba(255,255,255,.6);text-align:center`) +
        `<div style="position:absolute;left:10px;top:${PY + 62}px;width:520px;text-align:center;transform:scale(${Math.max(a, 0.001)});transform-origin:center">` +
        `<div style="${font('BVP', 900, fs)};color:${P.col[0]};white-space:nowrap">${esc(tp)}</div>` +
        `<div style="${font('BVP', 900, fs)};color:${P.col[1]};margin-top:12px;white-space:nowrap">${esc(bp)}</div></div>` +
        box(10, PY + 162, 520, esc(src), `${font('BVP', 700, K.fitSize(src, 'BVP', 700, 12, 500, 12))};color:rgba(255,255,255,.55);text-align:center;white-space:nowrap;opacity:${K.prog(ux, 0.3, 0.6)}`) + '</div>';
    }
    // poll
    const u = T - d.pollStart, q = String(d.poll.question).toUpperCase();
    const btn = [['a', 150, '#2ecc71'], ['b', 390, '#ff4757']].map(([k, bx], i) => {
      const pa = K.backOut(K.prog(u, 0.25 + i * 0.12, 0.6 + i * 0.12)), pulse = 1 + 0.04 * Math.sin(u * 8 + i * 2), text = String(d.poll[k]);
      return `<div style="position:absolute;left:${bx - 100}px;top:${PY + 105 - 30}px;width:200px;height:60px;display:flex;align-items:center;justify-content:center;transform:scale(${Math.max(pa * pulse, 0.001)});color:#fff;white-space:nowrap;${font('BVP', 900, K.fitSize(text, 'BVP', 900, 24, 176, 12))}">${esc(text)}</div>`;
    }).join('');
    return box(10, PY + 28, 520, esc(q), `${font('BVP', 900, K.fitSize(q, 'BVP', 900, 29, 500, 14))};color:#fff;text-align:center;white-space:nowrap;opacity:${K.prog(u, 0, 0.3)}`) + btn +
      box(10, PY + 160, 520, esc(P.pollHint), `${font('BVP', 700, 15)};color:rgba(255,255,255,.7);text-align:center;opacity:${K.prog(u, 0.7, 1)}`);
  }

  // ---------- tiếng động (giây tuyệt đối), do trang gom cho render.mjs ----------
  function cues(d, ctx) {
    const K = ctx.core, tm = timing(d), ev = [];
    ev.push({ name: 'whoosh', t: 0, gain: -10 }, { name: 'swoosh_up', t: 0.3, gain: -9 }, { name: 'pop', t: 1.0 + 0.05, gain: -6 });
    tm.items.forEach(({ it, start, land }) => ev.push(...P.itemCues(it, start, P.item.plan(it.dur), land)));
    ev.push({ name: 'shimmer', t: d.boardStart + 0.2, gain: -8 }, { name: 'pop', t: d.boardStart + 0.45, gain: -7 });
    ev.push({ name: 'pop', t: d.pollStart + 0.3, gain: -7 }, { name: 'pop_hi', t: d.pollStart + 0.42, gain: -7 });
    return ev.sort((a, b) => a.t - b.t);
  }

  return { backdrop, scene, cues, timing, slotPos, helpers };
}
