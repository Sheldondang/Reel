// Các cảnh series còn lại (bảng xếp hạng, bảng linh kiện, hỏi đáp, các bước, huyền thoại, cấu hình game, đoán giá), cùng
// bộ màu và hiệu ứng với SeriesClip.tsx. Dữ liệu là đúng các tham số của mẫu cùng tên trong api/src/reels_api/visual.py.
import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring, Easing} from 'remotion';
import {THEMES, Theme, rgba} from './themes';
import {FONT, HF, hk, headVars} from './font';
import {Flare, Rays, Sparks} from './Fx';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export type SceneProps =
  | {kind: 'tier'; theme: string; seconds: number; title?: string | null; items: {name: string; tier: string}[]}
  | {kind: 'parts'; theme: string; seconds: number; title: string; items: {role: string; name: string; price: number | null}[]; total: number | null; budget: number | null}
  | {kind: 'qa'; theme: string; seconds: number; question: string; answers: string[]; kicker: string}
  | {kind: 'steps'; theme: string; seconds: number; title: string; steps: {title: string; detail?: string; risk?: string | null}[]}
  | {kind: 'legend'; theme: string; seconds: number; product: string; year: number; price: string; points: string[]; verdict: string}
  | {kind: 'spec'; theme: string; seconds: number; game: string; release: string; min: Record<string, string>; rec: Record<string, string>}
  | {kind: 'guess'; theme: string; seconds: number; name: string; hint: string; price: number}
  | {kind: 'price'; theme: string; seconds: number; deal: number; ref: number | null; percent: number | null; badge: string | null; photo?: string}
  | {kind: 'stamp'; theme: string; seconds: number; items: {label: string; verdict: string}[]; final: string | null; photo?: string}
  | {kind: 'card'; theme: string; seconds: number; index: number; total: number; photo?: string}
  | {kind: 'verdict'; theme: string; seconds: number; a: string; b: string; wins_a: number; wins_b: number; photo_a?: string; photo_b?: string}
  | {kind: 'intro'; theme: string; seconds: number; name: string; price: number | null; photo?: string}
  | {kind: 'poll'; theme: string; seconds: number; a: string; b: string; photo_a?: string; photo_b?: string};

const money = (n: number) => n.toLocaleString('vi-VN').replace(/,/g, '.');

// Mốc bắt đầu của n phần tử rải đều từ frame `from` tới 70% độ dài cảnh.
const spread = (n: number, dur: number, from = 16) => {
  const step = Math.max(5, Math.min(24, (dur * 0.7 - from) / Math.max(1, n)));
  return (i: number) => Math.round(from + i * step);
};

const Stage: React.FC<{t: Theme; children: React.ReactNode; rays?: number}> = ({t, children, rays = 700}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{...headVars(t.font), overflow: 'hidden', background: t.bg}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 38%, ${rgba(t.primary, 0.28)}, transparent 62%)`}} />
      <AbsoluteFill style={{
        backgroundImage: `linear-gradient(${rgba(t.primary, 0.14)} 2px, transparent 2px), linear-gradient(90deg, ${rgba(t.primary, 0.14)} 2px, transparent 2px)`,
        backgroundSize: '90px 90px', backgroundPosition: `${(f * 0.6) % 90}px ${(f * 1.1) % 90}px`,
        WebkitMaskImage: 'radial-gradient(circle at 50% 45%, black 20%, transparent 78%)',
      }} />
      <Rays cx={540} cy={rays} color={t.primary} color2={t.highlight} />
      {children}
    </AbsoluteFill>
  );
};

const Head: React.FC<{t: Theme; text: string; top?: number}> = ({t, text, top = 230}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: f - 2, fps, config: {damping: 12}});
  const size = Math.max(44, Math.min(84, Math.floor((1000 / Math.max(text.length, 1)) * 1.7)));
  return (
    <div style={{position: 'absolute', left: 40, width: 1000, top, textAlign: 'center', transform: `translateY(${(1 - p) * -260}px)`, opacity: p}}>
      <span style={{display: 'inline-block', padding: '12px 36px', borderRadius: 18, border: `4px solid ${t.highlight}`, background: rgba('#000', 0.7), fontFamily: HF, fontWeight: 900,
        fontSize: hk(size), color: t.highlight, lineHeight: 1.15, boxShadow: `0 0 30px ${rgba(t.highlight, 0.5)}`}}>{text}</span>
    </div>
  );
};

const pop = (f: number, at: number, fps: number, damping = 11) => spring({frame: f - at, fps, config: {damping, mass: 0.8}});

// ---- Bảng xếp hạng thả rơi
const TIER_ORDER = ['S', 'A', 'B', 'C', 'D'];
const Tier: React.FC<Extract<SceneProps, {kind: 'tier'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const at = spread(p.items.length, dur);
  const color: Record<string, string> = {S: t.highlight, A: t.secondary, B: t.primary, C: '#7fb2d9', D: '#8a8fa3'};
  const seen: Record<string, number> = {};
  return (
    <Stage t={t}>
      <Head t={t} text={p.title || 'TIER LIST'} />
      {TIER_ORDER.map((tier, row) => (
        <div key={tier} style={{position: 'absolute', left: 50, width: 980, top: 420 + row * 215, height: 190, borderRadius: 22, background: rgba('#0e1020', 0.85), border: `3px solid ${rgba(color[tier], 0.7)}`}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: 150, height: '100%', borderRadius: '19px 0 0 19px', background: color[tier], color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(96)}}>{tier}</div>
        </div>
      ))}
      {p.items.map((item, i) => {
        const row = Math.max(0, TIER_ORDER.indexOf(item.tier));
        const col = (seen[item.tier] = (seen[item.tier] ?? -1) + 1);
        const s = pop(f, at(i), fps, 9);
        const glint = item.tier === 'S' && f > at(i) + 6 && f < at(i) + 18;
        return (
          <div key={i} style={{position: 'absolute', left: 215 + col * 270, top: 450 + row * 215, width: 250, height: 130, opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * 700}px) scale(${0.6 + 0.4 * s})`,
            borderRadius: 18, background: rgba(color[item.tier], 0.18), border: `4px solid ${color[item.tier]}`, boxShadow: `0 0 ${glint ? 44 : 18}px ${rgba(color[item.tier], 0.7)}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 8, fontFamily: FONT, fontWeight: 800, fontSize: 30, color: '#fff', lineHeight: 1.15}}>{item.name}</div>
        );
      })}
    </Stage>
  );
};

// ---- Bảng linh kiện
const Parts: React.FC<Extract<SceneProps, {kind: 'parts'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const at = spread(p.items.length, dur * 0.85);
  const totalAt = Math.round(dur * 0.78);
  const shown = p.total ?? p.items.reduce((s, i) => s + (i.price ?? 0), 0);
  const row = Math.min(150, Math.floor(980 / Math.max(p.items.length, 1)));
  return (
    <Stage t={t}>
      <Head t={t} text={p.title} />
      {p.items.map((item, i) => {
        const s = pop(f, at(i), fps);
        const count = item.price ? Math.round(item.price * interpolate(f, [at(i) + 4, at(i) + 22], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)})) : null;
        return (
          <div key={i} style={{position: 'absolute', left: 50, width: 980, top: 410 + i * row, height: row - 14, opacity: Math.min(1, s * 2), transform: `translateX(${(1 - s) * -700}px)`, borderRadius: 18,
            background: rgba('#0e1020', 0.9), border: `3px solid ${rgba(t.primary, 0.8)}`, display: 'flex', alignItems: 'center', gap: 20, padding: '0 22px'}}>
            <span style={{padding: '6px 16px', borderRadius: 12, background: t.secondary, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(26), whiteSpace: 'nowrap'}}>{item.role}</span>
            <span style={{flex: 1, fontFamily: FONT, fontWeight: 800, fontSize: 32, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{item.name}</span>
            {count !== null && <span style={{fontFamily: HF, fontWeight: 900, fontSize: hk(38), color: t.highlight}}>{money(count)}đ</span>}
          </div>
        );
      })}
      {shown > 0 && (() => {
        const s = pop(f, totalAt, fps, 9);
        const n = Math.round(shown * interpolate(f, [totalAt, totalAt + 24], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)}));
        const pct = p.budget ? Math.min(100, (shown / p.budget) * 100) * interpolate(f, [totalAt + 10, totalAt + 40], [0, 1], clamp) : 0;
        return (
          <div style={{position: 'absolute', left: 50, width: 980, top: 410 + p.items.length * row + 10, textAlign: 'center', transform: `scale(${s})`, opacity: Math.min(1, s * 2)}}>
            <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 30, color: '#b9c6d6'}}>TỔNG</div>
            <div style={{fontFamily: HF, fontWeight: 900, fontSize: hk(90), color: t.highlight, textShadow: `0 0 36px ${rgba(t.highlight, 0.7)}`}}>{money(n)}đ</div>
            {p.budget ? (
              <div style={{margin: '8px auto 0', width: 800, height: 26, borderRadius: 13, background: '#232846', overflow: 'hidden'}}>
                <div style={{width: `${pct}%`, height: '100%', background: `linear-gradient(90deg, ${rgba(t.secondary, 0.6)}, ${t.secondary})`, boxShadow: `0 0 18px ${t.secondary}`}} />
              </div>
            ) : null}
          </div>
        );
      })()}
      <Sparks at={totalAt + 4} x={540} y={420 + p.items.length * row + 90} colors={[t.highlight, t.secondary, '#fff']} n={28} />
    </Stage>
  );
};

// ---- Hỏi đáp
const Qa: React.FC<Extract<SceneProps, {kind: 'qa'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const at = spread(p.answers.length, dur, 44);
  const q = pop(f, 4, fps, 12);
  return (
    <Stage t={t}>
      <div style={{position: 'absolute', left: 70, width: 940, top: 300, opacity: Math.min(1, q * 2), transform: `scale(${0.7 + 0.3 * q})`}}>
        <div style={{fontFamily: HF, fontWeight: 900, fontSize: hk(30), color: t.secondary, marginBottom: 12, letterSpacing: 2}}>{p.kicker}</div>
        <div style={{padding: '34px 38px', borderRadius: 26, border: `5px solid ${t.primary}`, background: rgba('#0e1020', 0.92), boxShadow: `0 0 44px ${rgba(t.primary, 0.55)}`,
          fontFamily: HF, fontWeight: 900, fontSize: hk(58), lineHeight: 1.2, color: '#fff', clipPath: `inset(0 ${(1 - interpolate(f, [4, 26], [0, 1], clamp)) * 100}% 0 0)`}}>{p.question}</div>
      </div>
      {p.answers.map((a, i) => {
        const s = pop(f, at(i), fps, 10);
        const last = i === p.answers.length - 1;
        const c = last ? t.highlight : t.secondary;
        return (
          <div key={i} style={{position: 'absolute', left: 70, width: 940, top: 760 + i * 200, height: 176, opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * -320}px)`,
            borderRadius: 22, border: `4px solid ${c}`, background: rgba(c, 0.12), boxShadow: last ? `0 0 44px ${rgba(c, 0.7)}` : 'none', display: 'flex', alignItems: 'center', gap: 24, padding: '0 28px'}}>
            <div style={{width: 80, height: 80, borderRadius: '50%', flexShrink: 0, background: c, color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(44)}}>{i + 1}</div>
            <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 38, color: '#fff', lineHeight: 1.2}}>{a}</div>
            {last && <div style={{marginLeft: 'auto', padding: '6px 16px', borderRadius: 30, background: c, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(22), whiteSpace: 'nowrap'}}>ĐÁP ÁN</div>}
          </div>
        );
      })}
      <Sparks at={at(Math.max(0, p.answers.length - 1)) + 4} x={540} y={760 + Math.max(0, p.answers.length - 1) * 200 + 80} colors={[t.highlight, '#fff']} n={26} />
    </Stage>
  );
};

// ---- Các bước
const RISK: Record<string, string> = {low: '#ffb627', mid: '#ff8a3d', high: '#ff4d5e', nhẹ: '#ffb627', vừa: '#ff8a3d', cao: '#ff4d5e'};
const Steps: React.FC<Extract<SceneProps, {kind: 'steps'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const at = spread(p.steps.length, dur, 20);
  const gap = Math.min(250, Math.floor(1050 / Math.max(p.steps.length, 1)));
  const line = interpolate(f, [14, dur * 0.7], [0, 1], clamp);
  return (
    <Stage t={t}>
      <Head t={t} text={p.title} />
      <div style={{position: 'absolute', left: 117, top: 440, width: 8, height: (p.steps.length - 1) * gap + 40, background: rgba(t.primary, 0.25), borderRadius: 4}}>
        <div style={{width: '100%', height: `${line * 100}%`, background: t.primary, boxShadow: `0 0 18px ${t.primary}`, borderRadius: 4}} />
      </div>
      {p.steps.map((s, i) => {
        const k = pop(f, at(i), fps, 10);
        const risk = s.risk ? RISK[s.risk] ?? t.highlight : null;
        return (
          <div key={i} style={{position: 'absolute', left: 60, width: 960, top: 420 + i * gap, opacity: Math.min(1, k * 2), transform: `translateX(${(1 - k) * 400}px)`, display: 'flex', gap: 28, alignItems: 'flex-start'}}>
            <div style={{width: 120, height: 120, borderRadius: '50%', flexShrink: 0, background: t.primary, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(60),
              boxShadow: `0 0 30px ${rgba(t.primary, 0.8)}`, transform: `scale(${0.4 + 0.6 * k})`}}>{i + 1}</div>
            <div style={{paddingTop: 6}}>
              <div style={{fontFamily: HF, fontWeight: 900, fontSize: hk(46), color: '#fff', lineHeight: 1.15}}>{s.title}</div>
              {s.detail ? <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 30, color: '#b9c6d6', marginTop: 6, lineHeight: 1.25}}>{s.detail}</div> : null}
              {risk ? <span style={{display: 'inline-block', marginTop: 8, padding: '4px 16px', borderRadius: 20, border: `3px solid ${risk}`, color: risk, fontFamily: FONT, fontWeight: 800, fontSize: 24}}>RỦI RO: {s.risk}</span> : null}
            </div>
          </div>
        );
      })}
    </Stage>
  );
};

// ---- Huyền thoại
const Legend: React.FC<Extract<SceneProps, {kind: 'legend'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const yearK = interpolate(f, [8, 40], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const year = Math.round(p.year - 10 + 10 * yearK);
  const priceS = pop(f, 44, fps, 8);
  const at = spread(p.points.length, dur, 62);
  const verdictAt = Math.round(dur * 0.8);
  const vs = pop(f, verdictAt, fps, 7);
  return (
    <Stage t={t}>
      <Head t={t} text={p.product} />
      <div style={{position: 'absolute', left: 0, width: 1080, top: 400, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(190), color: '#fff', textShadow: `0 0 50px ${rgba(t.primary, 0.9)}`}}>{year}</div>
      <div style={{position: 'absolute', left: 0, width: 1080, top: 640, textAlign: 'center', opacity: Math.min(1, priceS * 2), transform: `scale(${0.5 + 0.5 * priceS})`}}>
        <span style={{padding: '8px 34px', borderRadius: 40, background: t.highlight, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(54)}}>GIÁ RA MẮT {p.price}</span>
      </div>
      {p.points.map((x, i) => {
        const s = pop(f, at(i), fps);
        return (
          <div key={i} style={{position: 'absolute', left: 80, width: 920, top: 800 + i * 130, opacity: Math.min(1, s * 2), transform: `translateX(${(1 - s) * -500}px)`, display: 'flex', alignItems: 'center', gap: 22}}>
            <div style={{width: 24, height: 24, borderRadius: '50%', background: t.secondary, boxShadow: `0 0 16px ${t.secondary}`, flexShrink: 0}} />
            <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 38, color: '#fff', lineHeight: 1.2}}>{x}</div>
          </div>
        );
      })}
      {p.verdict ? (
        <div style={{position: 'absolute', left: 0, width: 1080, top: 800 + p.points.length * 130 + 30, textAlign: 'center', opacity: f >= verdictAt ? 1 : 0, transform: `scale(${2.4 - 1.4 * vs}) rotate(-6deg)`}}>
          <span style={{display: 'inline-block', padding: '10px 40px', borderRadius: 16, border: `7px solid ${t.highlight}`, color: t.highlight, fontFamily: HF, fontWeight: 900, fontSize: hk(60), boxShadow: `0 0 40px ${rgba(t.highlight, 0.6)}`, background: rgba('#000', 0.6)}}>{p.verdict}</span>
        </div>
      ) : null}
      <Sparks at={verdictAt + 2} x={540} y={900} colors={[t.highlight, '#fff']} n={28} />
    </Stage>
  );
};

// ---- Cấu hình game
const SPEC_ROWS: [string, string][] = [['cpu', 'CPU'], ['gpu', 'GPU'], ['ram', 'RAM'], ['storage', 'Ổ CỨNG']];
const Spec: React.FC<Extract<SceneProps, {kind: 'spec'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const rows = SPEC_ROWS.filter(([k]) => p.min[k] || p.rec[k]);
  const at = spread(rows.length, dur, 26);
  return (
    <Stage t={t}>
      <Head t={t} text={p.game} />
      {p.release ? <div style={{position: 'absolute', left: 0, width: 1080, top: 400, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 34, color: '#b9c6d6'}}>{p.release}</div> : null}
      {[['TỐI THIỂU', t.secondary, 40], ['KHUYẾN NGHỊ', t.highlight, 550]].map(([label, c, left]) => (
        <div key={label as string} style={{position: 'absolute', left: left as number, top: 480, width: 490, textAlign: 'center', padding: '10px 0', borderRadius: 16, background: c as string, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(34)}}>{label}</div>
      ))}
      {rows.map(([key, label], i) => {
        const s = pop(f, at(i), fps);
        return [p.min, p.rec].map((src, col) => (
          <div key={`${key}${col}`} style={{position: 'absolute', left: col ? 550 : 40, top: 580 + i * 250, width: 490, height: 220, opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * 120}px)`, borderRadius: 20,
            border: `4px solid ${col ? t.highlight : t.secondary}`, background: rgba('#0e1020', 0.92), boxShadow: `0 0 ${s > 0.9 ? 28 : 8}px ${rgba(col ? t.highlight : t.secondary, 0.6)}`, padding: '18px 22px'}}>
            <div style={{fontFamily: HF, fontWeight: 900, fontSize: hk(26), color: col ? t.highlight : t.secondary}}>{label}</div>
            <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 34, color: '#fff', marginTop: 8, lineHeight: 1.2}}>{src[key] || '—'}</div>
          </div>
        ));
      })}
    </Stage>
  );
};

// ---- Đoán giá
const Guess: React.FC<Extract<SceneProps, {kind: 'guess'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const revealAt = Math.round(dur * 0.62);
  const count = f < revealAt ? Math.max(1, 3 - Math.floor(((f - 20) / (revealAt - 20)) * 3)) : 0;
  const shake = f < revealAt ? Math.sin(f * 2.3) * 10 : 0;
  const s = pop(f, revealAt, fps, 7);
  const flash = interpolate(f, [revealAt, revealAt + 3, revealAt + 14], [0, 0.6, 0], clamp);
  const shock = interpolate(f, [revealAt, revealAt + 20], [0, 1], clamp);
  return (
    <Stage t={t} rays={1000}>
      <Head t={t} text="ĐOÁN GIÁ" />
      <div style={{position: 'absolute', left: 60, width: 960, top: 420, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(66), color: '#fff', lineHeight: 1.15, textShadow: `0 0 26px ${rgba(t.primary, 0.8)}`}}>{p.name}</div>
      {p.hint ? <div style={{position: 'absolute', left: 80, width: 920, top: 640, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 36, color: '#b9c6d6'}}>{p.hint}</div> : null}
      {f < revealAt ? (
        <>
          <div style={{position: 'absolute', left: 0, width: 1080, top: 860, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(230), color: t.highlight, transform: `translateX(${shake}px)`, textShadow: `0 0 50px ${rgba(t.highlight, 0.8)}`}}>???</div>
          <div style={{position: 'absolute', left: 0, width: 1080, top: 1220, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(150), color: t.secondary}}>{count}</div>
        </>
      ) : (
        <>
          <div style={{position: 'absolute', left: 340, top: 840, width: 400, height: 400, borderRadius: '50%', border: `8px solid ${t.highlight}`, opacity: 1 - shock, transform: `scale(${0.3 + shock * 3})`}} />
          <div style={{position: 'absolute', left: 0, width: 1080, top: 900, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(150), color: t.highlight, transform: `scale(${s})`, textShadow: `0 0 60px ${rgba(t.highlight, 0.9)}, 0 8px 0 #000`}}>{money(p.price)}đ</div>
        </>
      )}
      <Sparks at={revealAt + 1} x={540} y={1000} colors={[t.highlight, t.secondary, '#fff']} n={40} power={1.2} />
      <Flare at={revealAt} y={1000} color={t.primary} />
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
    </Stage>
  );
};

// ---- Giới thiệu một sản phẩm (chữ tên do app vẽ đè lên; ở đây chỉ có ảnh, vòng sáng và giá)
const Intro: React.FC<Extract<SceneProps, {kind: 'intro'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = pop(f, 4, fps, 10);
  const spin = f * 1.4;
  const price = p.price ? Math.round(p.price * interpolate(f, [34, 62], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)})) : null;
  const chip = pop(f, 34, fps, 9);
  return (
    <Stage t={t} rays={900}>
      <div style={{position: 'absolute', left: 90, top: 420, width: 900, height: 900, borderRadius: 60, overflow: 'hidden', border: `8px solid ${t.primary}`, background: rgba('#000', 0.55),
        boxShadow: `0 0 70px ${rgba(t.primary, 0.7)}, inset 0 0 70px ${rgba(t.primary, 0.3)}`, transform: `scale(${0.4 + 0.6 * s}) rotate(${(1 - s) * -8}deg)`, opacity: Math.min(1, s * 2),
        display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {p.photo ? <Img src={staticFile(p.photo)} style={{width: '92%', height: '92%', objectFit: 'contain', transform: `scale(${1 + f / 900})`}} /> : <div style={{fontFamily: HF, fontSize: hk(120), fontWeight: 900, color: rgba(t.primary, 0.5)}}>{p.name.slice(0, 6)}</div>}
        <div style={{position: 'absolute', left: -200 + ((f * 18) % 1400), top: 0, width: 160, height: '100%', transform: 'skewX(-18deg)', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent)'}} />
      </div>
      <div style={{position: 'absolute', left: 60, top: 390, width: 960, height: 960, borderRadius: '50%', border: `4px dashed ${rgba(t.highlight, 0.5)}`, transform: `rotate(${spin}deg)`, opacity: 0.6 * s}} />
      {price !== null && (
        <div style={{position: 'absolute', left: 0, width: 1080, top: 1380, textAlign: 'center', transform: `scale(${chip})`, opacity: Math.min(1, chip * 2)}}>
          <span style={{display: 'inline-block', padding: '10px 40px', borderRadius: 44, background: t.highlight, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(60), boxShadow: `0 0 40px ${rgba(t.highlight, 0.7)}`}}>{money(price)}đ</span>
        </div>
      )}
      <Sparks at={8} x={540} y={870} colors={[t.highlight, t.primary, '#fff']} n={30} />
    </Stage>
  );
};

// ---- Khảo sát: hai sản phẩm đối mặt, nút A / B nhấp nháy
const Poll: React.FC<Extract<SceneProps, {kind: 'poll'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <Stage t={t} rays={1000}>
      {[['A', p.a, p.photo_a, 40, 1, t.secondary], ['B', p.b, p.photo_b, 570, -1, t.highlight]].map(([k, name, photo, left, dir, c]) => {
        const s = pop(f, k === 'A' ? 4 : 12, fps, 10);
        const beat = 1 + 0.04 * Math.sin(f / 5 + (k === 'B' ? Math.PI : 0));
        return (
          <div key={k as string} style={{position: 'absolute', left: left as number, top: 700, width: 470, opacity: Math.min(1, s * 2), transform: `translateX(${(1 - s) * (dir as number) * -500}px) scale(${beat})`}}>
            <div style={{height: 420, borderRadius: 28, border: `6px solid ${c}`, background: rgba('#0e1020', 0.92), boxShadow: `0 0 44px ${rgba(c as string, 0.6)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
              {photo ? <Img src={staticFile(photo as string)} style={{maxWidth: '90%', maxHeight: '90%', objectFit: 'contain'}} /> : <div style={{fontFamily: HF, fontSize: hk(70), fontWeight: 900, color: rgba(c as string, 0.5)}}>{(name as string).slice(0, 6)}</div>}
            </div>
            <div style={{margin: '22px auto 0', width: 130, height: 130, borderRadius: '50%', background: c as string, color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(76), boxShadow: `0 0 36px ${c}`}}>{k}</div>
          </div>
        );
      })}
      <div style={{position: 'absolute', left: 465, top: 840, width: 150, height: 150, borderRadius: '50%', background: '#fff', color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(66),
        transform: `scale(${pop(f, 20, fps, 7)}) rotate(${Math.sin(f / 6) * 6}deg)`, boxShadow: `0 0 36px ${t.primary}`}}>?</div>
    </Stage>
  );
};

// Nền của cảnh giá / tem: ảnh của cảnh làm tối và mờ, không có ảnh thì nền neon.
const Shaded: React.FC<{t: Theme; photo?: string; children: React.ReactNode}> = ({t, photo, children}) => (
  <Stage t={t} rays={1100}>
    {photo ? (
      <AbsoluteFill>
        <Img src={staticFile(photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(3px) brightness(0.42)'}} />
      </AbsoluteFill>
    ) : null}
    {children}
  </Stage>
);

// ---- Đập giá
const Price: React.FC<Extract<SceneProps, {kind: 'price'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const slamAt = p.ref ? 34 : 14;
  const slam = pop(f, slamAt, fps, 7);
  const shake = f >= slamAt && f < slamAt + 14 ? Math.sin(f * 3) * 12 * (1 - (f - slamAt) / 14) : 0;
  const count = p.ref ? Math.round(p.ref - (p.ref - p.deal) * interpolate(f, [slamAt, slamAt + 22], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)})) : p.deal;
  const disc = pop(f, slamAt + 12, fps, 8);
  const glint = ((f - slamAt - 30) % 48 + 48) % 48;
  const badge = p.badge === 'hot' ? 'HOT' : p.badge === 'sale' ? 'SALE' : null;
  return (
    <Shaded t={t} photo={p.photo}>
      {p.ref ? (
        <div style={{position: 'absolute', left: 0, width: 1080, top: 760, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(70), color: '#9aa5b8',
          opacity: interpolate(f, [4, 14], [0, 1], clamp), textDecoration: 'line-through', textDecorationColor: '#ff4d5e', textDecorationThickness: 8}}>{money(p.ref)}đ</div>
      ) : null}
      <div style={{position: 'absolute', left: 0, width: 1080, top: 860, textAlign: 'center', opacity: f >= slamAt - 2 ? 1 : 0, transform: `translateX(${shake}px) scale(${2.2 - 1.2 * slam})`}}>
        <span style={{fontFamily: HF, fontWeight: 900, fontSize: hk(170), color: t.highlight, textShadow: `0 0 60px ${rgba(t.highlight, 0.9)}, 0 10px 0 #000`, position: 'relative'}}>
          {money(count)}đ
          {glint < 18 && <span style={{position: 'absolute', top: 0, left: `${(glint / 18) * 110 - 10}%`, width: 70, height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.75), transparent)', transform: 'skewX(-18deg)', mixBlendMode: 'overlay'}} />}
        </span>
      </div>
      {p.percent ? (
        <div style={{position: 'absolute', left: 740, top: 1090, width: 230, height: 230, borderRadius: '50%', background: '#ff2d55', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: HF, fontWeight: 900, fontSize: hk(76), boxShadow: '0 0 44px #ff2d55, 0 8px 0 #000', transform: `scale(${disc}) rotate(${(1 - disc) * 160 + 10}deg)`, opacity: Math.min(1, disc)}}>-{p.percent}%</div>
      ) : null}
      {badge ? (
        <div style={{position: 'absolute', left: 90, top: 1110, padding: '8px 30px', borderRadius: 14, background: t.primary, color: '#fff', fontFamily: HF, fontWeight: 900, fontSize: hk(54), transform: `rotate(-6deg) scale(${disc})`, boxShadow: `0 0 30px ${rgba(t.primary, 0.8)}`}}>{badge}</div>
      ) : null}
      <Sparks at={slamAt + 2} x={540} y={960} colors={[t.highlight, '#fff', t.primary]} n={40} power={1.2} />
      <Flare at={slamAt} y={960} color={t.highlight} />
    </Shaded>
  );
};

// ---- Đóng dấu đạt / không đạt
const Stamp: React.FC<Extract<SceneProps, {kind: 'stamp'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const at = spread(p.items.length, dur * 0.85, 14);
  const finalAt = Math.round(dur * 0.82);
  const fin = pop(f, finalAt, fps, 8);
  return (
    <Shaded t={t} photo={p.photo}>
      {p.items.map((item, i) => {
        const ok = item.verdict === 'pass';
        const c = ok ? '#22c55e' : '#ef4444';
        const row = pop(f, at(i), fps, 12);
        const st = pop(f, at(i) + 8, fps, 8);
        const shake = f >= at(i) + 8 && f < at(i) + 16 ? Math.sin(f * 4) * 6 : 0;
        return (
          <div key={i}>
            <div style={{position: 'absolute', left: 90, width: 900, top: 760 + i * 130, height: 110, borderRadius: 14, background: rgba('#0e1020', 0.92), border: '3px solid #2a2f55', opacity: Math.min(1, row * 2),
              transform: `translateX(${(1 - row) * -700}px)`, fontFamily: FONT, fontWeight: 800, fontSize: 40, lineHeight: '104px', paddingLeft: 30, color: '#fff'}}>{item.label}</div>
            <svg width={104} height={104} viewBox="0 0 112 112" style={{position: 'absolute', left: 90 + 900 - 134 + shake, top: 763 + i * 130, opacity: f >= at(i) + 8 ? 1 : 0, transform: `scale(${2.6 - 1.6 * st}) rotate(${-8 * st}deg)`}}>
              <circle cx={56} cy={56} r={54} fill={c} />
              {ok
                ? <path d="M22 56 L46 80 L90 30" fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" />
                : <path d="M28 28 L84 84 M84 28 L28 84" fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" />}
            </svg>
          </div>
        );
      })}
      {p.final ? (
        <div style={{position: 'absolute', left: 0, width: 1080, top: 760 + p.items.length * 130 + 30, textAlign: 'center', opacity: f >= finalAt ? 1 : 0, transform: `scale(${2.2 - 1.2 * fin}) rotate(-4deg)`}}>
          <span style={{display: 'inline-block', padding: '10px 40px', borderRadius: 16, border: `7px solid ${t.highlight}`, color: t.highlight, fontFamily: HF, fontWeight: 900, fontSize: hk(58), background: rgba('#000', 0.65), boxShadow: `0 0 40px ${rgba(t.highlight, 0.6)}`}}>{p.final}</span>
        </div>
      ) : null}
    </Shaded>
  );
};

// ---- Thẻ ý: cảnh nói một ý không có dữ liệu riêng. Ảnh trong khung có góc ngắm, số thứ tự và tia quét; chữ do app vẽ đè lên.
const Card: React.FC<Extract<SceneProps, {kind: 'card'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const s = pop(f, 3, fps, 12);
  const chip = pop(f, 12, fps, 9);
  const scan = ((f * 9) % 1100) - 100;
  const corner = (style: React.CSSProperties) => <div style={{position: 'absolute', width: 70, height: 70, borderColor: t.highlight, borderStyle: 'solid', borderWidth: 0, filter: `drop-shadow(0 0 8px ${t.highlight})`, ...style}} />;
  return (
    <Stage t={t} rays={820}>
      {p.photo ? (
        <AbsoluteFill>
          <Img src={staticFile(p.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(18px) brightness(0.3)', transform: 'scale(1.15)'}} />
        </AbsoluteFill>
      ) : null}
      <div style={{position: 'absolute', left: 90, top: 330, width: 900, height: 900, borderRadius: 36, overflow: 'hidden', border: `6px solid ${t.primary}`, background: rgba('#000', 0.5),
        boxShadow: `0 0 60px ${rgba(t.primary, 0.65)}`, opacity: Math.min(1, s * 2), transform: `scale(${0.8 + 0.2 * s})`}}>
        {p.photo ? <Img src={staticFile(p.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.04 + (f / dur) * 0.1})`}} /> : null}
        <div style={{position: 'absolute', left: 0, top: scan, width: '100%', height: 6, background: `linear-gradient(90deg, transparent, ${t.highlight}, transparent)`, opacity: 0.6, boxShadow: `0 0 18px ${t.highlight}`}} />
      </div>
      {corner({left: 70, top: 310, borderTopWidth: 8, borderLeftWidth: 8})}
      {corner({left: 940, top: 310, borderTopWidth: 8, borderRightWidth: 8})}
      {corner({left: 70, top: 1190, borderBottomWidth: 8, borderLeftWidth: 8})}
      {corner({left: 940, top: 1190, borderBottomWidth: 8, borderRightWidth: 8})}
      <div style={{position: 'absolute', left: 60, top: 240, display: 'flex', alignItems: 'center', gap: 14, transform: `translateX(${(1 - chip) * -300}px)`, opacity: Math.min(1, chip * 2)}}>
        <span style={{padding: '8px 26px', borderRadius: 14, background: t.highlight, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(44)}}>{String(p.index).padStart(2, '0')}</span>
        <span style={{fontFamily: HF, fontWeight: 900, fontSize: hk(28), color: rgba('#fff', 0.7)}}>/ {String(p.total).padStart(2, '0')}</span>
      </div>
    </Stage>
  );
};

// ---- Kết luận: tỉ số các hiệp, bên thắng được vương miện và phát sáng (chữ nhu cầu / lựa chọn do app vẽ đè lên)
const Verdict: React.FC<Extract<SceneProps, {kind: 'verdict'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps, durationInFrames: dur} = useVideoConfig();
  const lead = p.wins_a === p.wins_b ? null : p.wins_a > p.wins_b ? 'a' : 'b';
  const crownAt = Math.round(dur * 0.45);
  const crown = pop(f, crownAt, fps, 6);
  return (
    <Stage t={t} rays={900}>
      {([['a', p.a, p.photo_a, p.wins_a, 40, t.secondary], ['b', p.b, p.photo_b, p.wins_b, 570, t.highlight]] as const).map(([side, name, photo, wins, left, c]) => {
        const s = pop(f, side === 'a' ? 4 : 12, fps, 10);
        const won = lead === side && f >= crownAt;
        const dim = lead && lead !== side && f >= crownAt ? 0.5 : 1;
        return (
          <div key={side} style={{position: 'absolute', left, top: 520, width: 470, opacity: Math.min(1, s * 2) * dim, transform: `translateY(${(1 - s) * 400}px) scale(${won ? 1.06 : 1})`}}>
            <div style={{height: 400, borderRadius: 28, border: `6px solid ${c}`, background: rgba('#0e1020', 0.92), boxShadow: `0 0 ${won ? 70 : 24}px ${rgba(c, 0.7)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
              {photo ? <Img src={staticFile(photo)} style={{maxWidth: '90%', maxHeight: '90%', objectFit: 'contain'}} /> : <div style={{fontFamily: HF, fontSize: hk(64), fontWeight: 900, color: rgba(c, 0.5)}}>{name.slice(0, 6)}</div>}
            </div>
            <div style={{textAlign: 'center', marginTop: 16, fontFamily: HF, fontWeight: 900, fontSize: hk(110), color: '#fff', textShadow: `0 0 30px ${rgba(c, 0.8)}`}}>
              {Math.round(wins * interpolate(f, [16, 40], [0, 1], clamp))}
            </div>
            <div style={{textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 28, color: '#b9c6d6'}}>HIỆP THẮNG</div>
          </div>
        );
      })}
      {lead ? (
        <div style={{position: 'absolute', left: lead === 'a' ? 140 : 670, top: 360, width: 270, textAlign: 'center', opacity: f >= crownAt ? 1 : 0, transform: `scale(${crown}) rotate(${(1 - crown) * -25}deg)`}}>
          <svg width={200} height={150} viewBox="0 0 200 150"><path d="M10 130 L20 40 L65 85 L100 15 L135 85 L180 40 L190 130 Z" fill={t.highlight} stroke="#111" strokeWidth={6} strokeLinejoin="round" /></svg>
        </div>
      ) : null}
      <Sparks at={crownAt + 2} x={lead === 'b' ? 805 : 275} y={560} colors={[t.highlight, '#fff', t.secondary]} n={36} />
    </Stage>
  );
};

export const SeriesScene: React.FC<SceneProps> = (p) => {
  switch (p.kind) {
    case 'tier': return <Tier {...p} />;
    case 'parts': return <Parts {...p} />;
    case 'qa': return <Qa {...p} />;
    case 'steps': return <Steps {...p} />;
    case 'legend': return <Legend {...p} />;
    case 'spec': return <Spec {...p} />;
    case 'price': return <Price {...p} />;
    case 'stamp': return <Stamp {...p} />;
    case 'card': return <Card {...p} />;
    case 'verdict': return <Verdict {...p} />;
    case 'intro': return <Intro {...p} />;
    case 'poll': return <Poll {...p} />;
    default: return <Guess {...p} />;
  }
};
