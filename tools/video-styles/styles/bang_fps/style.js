// Phong cách · Bảng đo FPS: nền mờ như cảnh game đang chạy, bảng chỉ số góc trên kiểu lớp phủ đo hiệu năng, đường
// frametime chạy. Không bịa số đo: các dòng trên bảng là dữ liệu của tập, đường chạy chỉ để trang trí, không có số.
// Ý tưởng theo demo đã duyệt (demo_8_kieu_b.html?style=fps), viết lại.

const MONO = 'font-family:SMono,monospace;font-weight:700';
const BIG = 'font-family:Osw;font-weight:700';
const WHITE = '#ffffff', ORANGE = '#ffa63d', GREEN = '#7dff7d', CYAN = '#5fd8ff', DIM = '#b9c2cf';
const OSD_COL = [ORANGE, WHITE, GREEN, CYAN, ORANGE];
let L = null;

const at = (top, html, css = '') => `<div style="position:absolute;left:30px;right:30px;top:${top}px;${css}">${html}</div>`;
const shadow = 'text-shadow:0 2px 0 #000,0 0 6px rgba(0,0,0,.8)';
// bảng chỉ số góc trên trái: từng dòng "NHÃN  giá trị" hiện lần lượt
const osd = (K, t, rows) => `<div style="position:absolute;left:22px;top:30px;width:320px;padding:10px 12px;background:rgba(0,0,0,.45);${MONO};font-size:15px;line-height:1.6;${shadow}">` +
  rows.map(([k, v], i) => `<div style="display:flex;gap:12px;white-space:nowrap;opacity:${K.prog(t, 0.1 + i * 0.25, 0.2 + i * 0.25)}"><span style="color:${OSD_COL[i % 5]};width:140px;overflow:hidden;font-size:${K.fitSize(k, 'SMono', 700, 15, 140, 12)}px">${K.esc(k)}</span><span style="color:${WHITE};overflow:hidden;font-size:${K.fitSize(v, 'SMono', 700, 15, 160, 12)}px">${K.esc(v)}</span></div>`).join('') + '</div>';

export default {
  label: 'Bảng đo FPS',
  palette: 'own',
  base: '#101418',
  fonts: ['700 40px SMono', '700 40px Osw'],
  setup(ctx) {
    const K = ctx.core, r = K.seeded('fps-scene');
    L = {
      // cảnh game nhoè: trời chiều, mặt đất, khối mờ (vẽ một lần, làm nhoè bằng cách thu nhỏ rồi phóng)
      scene: (() => {
        const small = K.bake(108, 192, (g) => {
          const sky = g.createLinearGradient(0, 0, 0, 192); sky.addColorStop(0, '#2b4a6e'); sky.addColorStop(0.5, '#c97a4a'); sky.addColorStop(0.62, '#3a2c2a'); sky.addColorStop(1, '#14100e'); g.fillStyle = sky; g.fillRect(0, 0, 108, 192);
          for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(${20 + r() * 40},${20 + r() * 30},${30 + r() * 30},.9)`; const w = 6 + r() * 20; g.fillRect(r() * 108, 90 + r() * 30 - w, w, w * (1 + r())); }
        });
        return K.bake(1080, 1920, (g) => { g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, 1080, 1920); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 1080, 1920); });
      })(),
      vig: K.vignette(1080, 1920, 0.6, 0.4),
    };
  },
  backdrop(g) { g.drawImage(L.scene, 0, 0); },
  card(s) {
    if (s.kind === 'stat' || s.kind === 'outro') return { x: 270, y: 380, w: 340 };
    return { x: 270, y: 390, w: 420 };
  },
  scene: {
    hook(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return osd(K, t, [['GPU', d.title], ['HỒ SƠ', d.kicker]]) + ctx.logo() + frame(K, s.T) +
        at(540, `<div style="${BIG};font-size:${K.fitSize(d.title.toUpperCase(), 'Osw', 700, 70, 480)}px;line-height:1.05;color:${WHITE};text-align:center;white-space:nowrap;${shadow};opacity:${K.prog(t, 0.5, 0.9)}">${K.esc(d.title)}</div>`) +
        at(625, `<div style="${BIG};font-size:${K.fitSize(d.sub.toUpperCase(), 'Osw', 700, 30, 480, 13)}px;color:${GREEN};text-align:center;white-space:nowrap;${shadow};opacity:${K.prog(t, 1.0, 1.4)}">${K.esc(d.sub)}</div>`);
    },
    price(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return osd(K, t, [[d.yearLabel, String(d.year)], [d.priceLabel, d.price]]) + ctx.logo() + frame(K, s.T) +
        at(540, `<div style="${BIG};font-size:96px;line-height:1;color:${WHITE};text-align:center;${shadow}">${K.countUp(d.year, t, 0.3, 1.2, d.year - 10)}</div>`) +
        at(650, `<div style="${BIG};font-size:${K.fitSize(d.price, 'Osw', 700, 46, 480)}px;color:${ORANGE};text-align:center;white-space:nowrap;${shadow};opacity:${K.prog(t, 1.3, 1.7)}">${K.esc(d.price)}</div>`) +
        at(720, `<div style="${MONO};font-size:12px;line-height:1.4;color:${DIM};text-align:center;${shadow};opacity:${K.prog(t, 2.2, 2.6)}">${K.esc(d.note)}</div>`);
    },
    specs(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const rows = d.items.map(q => [q.label, `${typeof q.value === 'number' ? K.fmt(q.value, 0, K.isYear(q.value, q.unit)) : q.value}${q.unit}`]);
      const big = rows.slice(0, 3).map(([, v], i) => `<div style="${BIG};font-size:${K.fitSize(v, 'Osw', 700, 44, 480, 18)}px;line-height:1.15;color:${[WHITE, GREEN, WHITE][i]};text-align:center;white-space:nowrap;${shadow};opacity:${K.prog(t, 0.6 + i * 0.5, 0.9 + i * 0.5)}">${K.esc(v)}</div>`).join('');
      return osd(K, t, rows) + ctx.logo() + frame(K, s.T) + at(545, big) +
        at(740, `<div style="${MONO};font-size:13px;color:${DIM};text-align:center;${shadow};opacity:${K.prog(t, 4.0, 4.4)}">${K.esc(d.footer)}</div>`);
    },
    compare(s, d, ctx) {
      const K = ctx.core, t = s.t, mx = Math.max(d.a.value, d.b.value) || 1;
      const side = (q, st, c) => {
        const p = K.easeOut(K.prog(t, st, st + 0.8));
        return `<div style="margin-bottom:14px;opacity:${K.prog(t, st, st + 0.2)}"><div style="display:flex;justify-content:space-between;${MONO};font-size:17px;color:${WHITE};${shadow}"><span style="white-space:nowrap">${K.esc(q.name)}</span><span style="white-space:nowrap;color:${c}">${K.fmt(q.value, 0, K.isYear(q.value, q.unit))} ${K.esc(d.unit)}</span></div>
          <div style="height:8px;margin-top:5px;background:rgba(255,255,255,.15)"><div style="height:8px;width:${(q.value / mx) * 100 * p}%;background:${c}"></div></div></div>`;
      };
      return osd(K, t, [[d.a.name, `${K.fmt(d.a.value, 0, K.isYear(d.a.value, d.unit))} ${d.unit}`], [d.b.name, `${K.fmt(d.b.value, 0, K.isYear(d.b.value, d.unit))} ${d.unit}`]]) + ctx.logo() + frame(K, s.T) +
        at(540, side(d.a, 0.4, GREEN) + side(d.b, 0.9, ORANGE)) +
        at(665, `<div style="${BIG};font-size:${K.fitSize(d.verdict.toUpperCase(), 'Osw', 700, 34, 480, 14)}px;color:${WHITE};text-align:center;white-space:nowrap;${shadow};opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.verdict)}</div>`) +
        at(720, `<div style="${MONO};font-size:12px;line-height:1.4;color:${DIM};text-align:center;${shadow};opacity:${K.prog(t, 2.6, 3.0)}">${K.esc(d.note)}</div>`);
    },
    stat(s, d, ctx) {
      const K = ctx.core, t = s.t;
      return osd(K, t, [[d.kicker, String(d.value)], ['TỪ', d.from], ['ĐẾN', d.to]]) + ctx.logo() + frame(K, s.T) +
        at(520, `<div style="${BIG};font-size:130px;line-height:1;color:${GREEN};text-align:center;${shadow}">${K.countUp(d.value, t, 0.3, 1.4)}</div>`) +
        at(660, `<div style="${BIG};font-size:${K.fitSize(d.label.toUpperCase(), 'Osw', 700, 32, 480, 14)}px;color:${WHITE};text-align:center;white-space:nowrap;${shadow}">${K.esc(d.label)}</div>`) +
        at(710, `<div style="${MONO};font-size:12px;line-height:1.4;color:${DIM};text-align:center;${shadow};opacity:${K.prog(t, 2.0, 2.4)}">${K.esc(d.note)}</div>`);
    },
    list(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const pct = K.fmt(K.countUp(d.stat.value, t, 0.3, 1.3, 0, d.stat.decimals), d.stat.decimals, K.isYear(d.stat.value, d.stat.unit));
      let rows = '';
      d.rows.forEach((r, i) => {
        const a = 1.6 + i * 0.6;
        rows += `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;opacity:${K.prog(t, a, a + 0.25)}"><span style="${BIG};font-size:${K.fitSize(r.label.toUpperCase(), 'Osw', 700, 24, 380, 12)}px;color:${WHITE};white-space:nowrap;${shadow}">${K.esc(r.label)}</span><span data-nocheck style="display:inline-block;width:32px;height:32px">${r.ok ? ctx.marks.ok : ctx.marks.no}</span></div>`;
      });
      return osd(K, t, [[d.kicker, `${K.fmt(d.stat.value, d.stat.decimals, K.isYear(d.stat.value, d.stat.unit))}${d.stat.unit}`]]) + ctx.logo() + frame(K, s.T) +
        at(520, `<div style="${BIG};font-size:${K.fitSize(pct + d.stat.unit, 'Osw', 700, 60, 480, 20)}px;color:${GREEN};text-align:center;white-space:nowrap;${shadow}">${pct}${K.esc(d.stat.unit)}</div>`) +
        at(595, `<div style="${MONO};font-size:12px;line-height:1.35;color:${DIM};text-align:center;${shadow}">${K.esc(d.stat.note)}</div>`) +
        at(640, rows) +
        at(770, `<div style="${BIG};font-size:${K.fitSize(d.verdict.toUpperCase(), 'Osw', 700, 30, 480, 13)}px;color:${ORANGE};text-align:center;white-space:nowrap;${shadow};opacity:${K.prog(t, 3.5, 3.8)}">${K.esc(d.verdict)}</div>`);
    },
    outro(s, d, ctx) {
      const K = ctx.core, t = s.t;
      const opt = (x, c, st) => `<span style="display:inline-block;border:2px solid ${c};background:rgba(0,0,0,.45);padding:6px 20px;margin:0 8px;${BIG};font-size:${K.fitSize(x.toUpperCase(), 'Osw', 700, 26, 150, 13)}px;color:${c};white-space:nowrap;opacity:${K.prog(t, st, st + 0.3)}">${K.esc(x)}</span>`;
      return osd(K, t, [['TẬP', `#${String(ctx.meta.episode).padStart(2, '0')}`]]) + ctx.logo() + frame(K, s.T) +
        at(530, `<div style="${BIG};font-size:44px;line-height:1.1;color:${WHITE};text-align:center;${shadow};opacity:${K.prog(t, 0.2, 0.5)}">${K.esc(d.title).replace(/\n/g, '<br>')}</div>`) +
        at(650, `<div style="${BIG};font-size:${K.fitSize(d.question.toUpperCase(), 'Osw', 700, 26, 480, 13)}px;color:${GREEN};text-align:center;white-space:nowrap;${shadow}">${K.esc(d.question)}</div>`) +
        at(700, `<div style="text-align:center">${opt(d.a, GREEN, 0.9)}${opt(d.b, ORANGE, 1.2)}</div>`) +
        at(770, `<div style="${MONO};font-size:12px;color:${DIM};text-align:center;${shadow};opacity:${K.prog(t, 1.8, 2.2)}">${K.esc(d.note)}</div>`);
    },
  },
  overlay(g) { g.drawImage(L.vig, 0, 0); },
  // chuyển cảnh: khựng hình (giật khung) rồi chạy tiếp, trong 0,2 giây
  transition(t, s, ctx) {
    if (t >= 0.2) return null;
    const K = ctx.core, k = Math.floor(t * 30);
    return { stage: { transform: `translate(${((K.noiseAt(k, 'fx' + s.i) - 0.5) * 16).toFixed(1)}px,${((K.noiseAt(k, 'fy' + s.i) - 0.5) * 10).toFixed(1)}px)`, filter: `brightness(${(1.4 - 2 * t).toFixed(2)})` } };
  },
};

// đường frametime trang trí ở góc trên phải (không có số), dịch 12 lần mỗi giây
function frame(K, T) {
  const pts = [], k0 = Math.floor(T * 12);
  for (let i = 0; i <= 30; i++) pts.push(`${i * 5},${18 + (K.noiseAt(k0 + i, 'ft') - 0.5) * 12 + (K.noiseAt(k0 + i, 'sp') < 0.05 ? -10 : 0)}`);
  return `<svg data-nocheck style="position:absolute;left:378px;top:110px" width="150" height="36" viewBox="0 0 150 36"><polyline points="${pts.join(' ')}" fill="none" stroke="${GREEN}" stroke-width="2"/></svg>` +
    `<div style="position:absolute;left:378px;top:148px;${MONO};font-size:12px;color:${DIM};${shadow}">frametime</div>`;
}
