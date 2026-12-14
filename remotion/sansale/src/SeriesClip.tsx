// Cảnh ngắn của các series (So sánh, ...): cùng bộ màu, font và hiệu ứng với Build PC / Review đơn, nhưng mỗi cảnh là một clip
// riêng (api/src/reels_api/series_clip.py dựng ra MP4 rồi đặt làm clip của cảnh; giọng và nhạc vẫn do app ghép).
import React from 'react';
import {AbsoluteFill, Composition, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate, spring, Easing} from 'remotion';
import {THEMES, Theme, rgba} from './themes';
import {FONT, HF, hk, headVars} from './font';
import {Flare, Rays, Sparks} from './Fx';
import {SeriesScene, SceneProps} from './SeriesScenes';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export type Side = {name: string; value: string; unit: string; pct: number; photo?: string};
export type SeriesClipProps =
  | SceneProps
  | {kind: 'vs'; theme: string; seconds: number; series: string; round: number; label: string; a: Side; b: Side; winner: 'a' | 'b' | 'tie'}
  | {kind: 'title'; theme: string; seconds: number; series: string; episode: number; title: string; photo?: string};

const Backdrop: React.FC<{t: Theme}> = ({t}) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: t.bg}}>
      <AbsoluteFill style={{background: `radial-gradient(circle at 50% 38%, ${rgba(t.primary, 0.28)}, transparent 62%)`}} />
      <AbsoluteFill style={{
        backgroundImage: `linear-gradient(${rgba(t.primary, 0.14)} 2px, transparent 2px), linear-gradient(90deg, ${rgba(t.primary, 0.14)} 2px, transparent 2px)`,
        backgroundSize: '90px 90px', backgroundPosition: `${(f * 0.6) % 90}px ${(f * 1.1) % 90}px`,
        WebkitMaskImage: 'radial-gradient(circle at 50% 45%, black 20%, transparent 78%)',
      }} />
    </AbsoluteFill>
  );
};

const Card: React.FC<{side: Side; left: number; dir: 1 | -1; won: boolean; lost: boolean; t: Theme; winAt: number}> = ({side, left, dir, won, lost, t, winAt}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: f - 12, fps, config: {damping: 13, mass: 0.8}});
  const bar = interpolate(f, [26, 56], [0, side.pct], {...clamp, easing: Easing.out(Easing.cubic)});
  const hit = f >= winAt ? 1 : 0;
  const color = won && hit ? t.highlight : t.secondary;
  const dim = lost && hit ? 0.45 : 1;
  const bounce = won && hit ? 1 + 0.05 * Math.exp(-(f - winAt) / 6) * Math.sin((f - winAt) * 1.5) : 1;
  return (
    <div style={{position: 'absolute', left, top: 930, width: 470, opacity: Math.min(1, p * 1.4) * dim, transform: `translateX(${(1 - p) * dir * -520}px) scale(${bounce})`}}>
      <div style={{height: 330, marginBottom: 14, borderRadius: 24, border: `5px solid ${color}`, background: rgba('#0e1020', 0.92),
        boxShadow: `0 0 ${won && hit ? 46 : 16}px ${rgba(color, 0.6)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
        {side.photo
          ? <Img src={staticFile(side.photo)} style={{maxWidth: '88%', maxHeight: '88%', objectFit: 'contain', filter: `drop-shadow(0 0 22px ${rgba(color, 0.5)})`}} />
          : <div style={{fontFamily: HF, fontSize: hk(70), fontWeight: 900, color: rgba(color, 0.5)}}>{side.name.slice(0, 6)}</div>}
      </div>
      <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 30, color: '#b9c6d6', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{side.name}</div>
      <div style={{fontFamily: HF, fontSize: hk(66), fontWeight: 900, color: '#fff', lineHeight: 1.1, textShadow: `0 0 24px ${rgba(color, 0.7)}`}}>
        {side.value}<span style={{fontFamily: FONT, fontSize: 28, fontWeight: 700, marginLeft: 10}}>{side.unit}</span>
      </div>
      <div style={{marginTop: 14, height: 26, borderRadius: 13, background: '#232846', overflow: 'hidden'}}>
        <div style={{width: `${bar}%`, height: '100%', borderRadius: 13, background: `linear-gradient(90deg, ${rgba(color, 0.6)}, ${color})`, boxShadow: `0 0 18px ${color}`}} />
      </div>
    </div>
  );
};

const Vs: React.FC<Extract<SeriesClipProps, {kind: 'vs'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const winAt = 62;
  const drop = spring({frame: f - 2, fps, config: {damping: 12}});
  const vs = spring({frame: f - 20, fps, config: {damping: 8, mass: 0.7}});
  const win = spring({frame: f - winAt, fps, config: {damping: 8}});
  const shock = interpolate(f, [22, 44], [0, 1], clamp);
  const flash = interpolate(f, [winAt, winAt + 3, winAt + 14], [0, 0.55, 0], clamp);
  return (
    <AbsoluteFill style={{...headVars(t.font), overflow: 'hidden'}}>
      <Backdrop t={t} />
      <Rays cx={540} cy={1010} color={t.primary} color2={t.highlight} />
      <div style={{position: 'absolute', left: 90, top: 250, width: 900, textAlign: 'center', transform: `translateY(${(1 - drop) * -300}px)`, opacity: drop}}>
        <div style={{display: 'inline-block', padding: '14px 40px', borderRadius: 18, border: `4px solid ${t.highlight}`, background: rgba('#000', 0.7),
          fontFamily: HF, fontWeight: 900, fontSize: hk(44), color: t.highlight, letterSpacing: 2, boxShadow: `0 0 30px ${rgba(t.highlight, 0.5)}`}}>
          HIỆP {p.round} · {p.label}
        </div>
      </div>
      <Card side={p.a} left={40} dir={1} won={p.winner === 'a' || p.winner === 'tie'} lost={p.winner === 'b'} t={t} winAt={winAt} />
      <Card side={p.b} left={570} dir={-1} won={p.winner === 'b' || p.winner === 'tie'} lost={p.winner === 'a'} t={t} winAt={winAt} />
      <div style={{position: 'absolute', left: 440, top: 740, width: 200, height: 200, borderRadius: '50%', border: `6px solid ${t.highlight}`,
        opacity: (1 - shock) * (shock > 0 ? 1 : 0), transform: `scale(${1 + shock * 4})`}} />
      <div style={{position: 'absolute', left: 465, top: 765, width: 150, height: 150, borderRadius: '50%', background: t.highlight, color: '#111',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(64),
        boxShadow: `0 0 36px ${t.highlight}, 0 6px 0 #000`, transform: `scale(${vs}) rotate(${(1 - vs) * -30}deg)`, opacity: Math.min(1, vs)}}>VS</div>
      {p.winner !== 'tie' && (
        <div style={{position: 'absolute', left: (p.winner === 'a' ? 40 : 570) + 110, top: 860, width: 250, height: 76, borderRadius: 38, background: t.highlight, color: '#111',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(42), boxShadow: `0 0 34px ${t.highlight}, 0 5px 0 #000`,
          transform: `scale(${win}) rotate(-4deg)`, opacity: f >= winAt ? 1 : 0}}>WIN</div>
      )}
      <Sparks at={winAt} x={p.winner === 'b' ? 805 : 275} y={1050} colors={[t.highlight, t.secondary, '#fff']} n={36} />
      <Flare at={20} y={840} color={t.primary} />
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
    </AbsoluteFill>
  );
};

const Title: React.FC<Extract<SeriesClipProps, {kind: 'title'}>> = (p) => {
  const t = THEMES[p.theme] ?? THEMES.cyberTim;
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const ring = spring({frame: f - 2, fps, config: {damping: 14}});
  const chip = spring({frame: f - 14, fps, config: {damping: 12}});
  const text = spring({frame: f - 24, fps, config: {damping: 13}});
  return (
    <AbsoluteFill style={{...headVars(t.font), overflow: 'hidden'}}>
      <Backdrop t={t} />
      <Rays cx={540} cy={760} color={t.primary} color2={t.highlight} />
      <div style={{position: 'absolute', left: 190, top: 390, width: 700, height: 700, borderRadius: '50%', border: `10px solid ${t.primary}`, overflow: 'hidden',
        boxShadow: `0 0 60px ${rgba(t.primary, 0.7)}, inset 0 0 60px ${rgba(t.primary, 0.4)}`, background: rgba('#000', 0.55),
        transform: `scale(${ring}) rotate(${(1 - ring) * 90}deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {p.photo && <Img src={staticFile(p.photo)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + f / 600})`}} />}
      </div>
      <div style={{position: 'absolute', left: 0, width: 1080, top: 1140, textAlign: 'center', transform: `scale(${chip})`, opacity: Math.min(1, chip)}}>
        <span style={{display: 'inline-block', padding: '12px 36px', borderRadius: 40, background: t.highlight, color: '#111', fontFamily: HF, fontWeight: 900, fontSize: hk(38)}}>
          {p.series} · TẬP {p.episode}
        </span>
      </div>
      <div style={{position: 'absolute', left: 60, width: 960, top: 1260, textAlign: 'center', fontFamily: HF, fontWeight: 900, fontSize: hk(78), lineHeight: 1.12, color: '#fff',
        textShadow: `0 0 30px ${rgba(t.primary, 0.8)}, 0 6px 0 #000`, transform: `translateY(${(1 - text) * 80}px)`, opacity: Math.min(1, text)}}>
        {p.title}
      </div>
      <Sparks at={16} x={540} y={740} colors={[t.highlight, t.primary, '#fff']} n={30} />
    </AbsoluteFill>
  );
};

export const SeriesClip: React.FC<SeriesClipProps> = (props) =>
  props.kind === 'vs' ? <Vs {...props} /> : props.kind === 'title' ? <Title {...props} /> : <SeriesScene {...(props as SceneProps)} />;

const SAMPLE_A = {name: 'B760M', value: '1', unit: 'TRIỆU', pct: 66};
const SAMPLE_B = {name: 'B650M', value: '1,5', unit: 'TRIỆU', pct: 100};
export const SeriesClipComposition: React.FC = () => (
  <Composition id="SeriesClip" component={SeriesClip as React.FC<any>} width={1080} height={1920} fps={30} durationInFrames={120}
    defaultProps={{kind: 'vs', theme: 'cyberTim', seconds: 4, series: 'SO SÁNH', round: 1, label: 'GIÁ', a: SAMPLE_A, b: SAMPLE_B, winner: 'a'}}
    calculateMetadata={({props}) => ({durationInFrames: Math.max(30, Math.round(((props as {seconds: number}).seconds || 4) * 30))})} />
);
