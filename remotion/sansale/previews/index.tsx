// The Series cards' demo pictures of the "Video mẫu" page (web/public/previews/series/<code>.webp): one still per series,
// drawn by the same scenes a real video uses, with real product cut-outs on top. Its own entry, so the render worker's
// Root is not touched. Run it with `node sansale/previews/make.mjs` from remotion/.
import React from 'react';
import {AbsoluteFill, Composition, Freeze, Img, registerRoot, staticFile} from 'remotion';
import {Cover} from '../src/Cover';
import {SeriesClip} from '../src/SeriesClip';
import {HF, headVars, hk} from '../src/font';
import {THEMES} from '../src/themes';

type Cutout = {file: string; left: number; top: number; width: number; rotate?: number};
export type PosterProps = {cover?: any; scene?: any; frame?: number; title?: {text: string; top: number}; cutouts?: Cutout[]};

const Poster: React.FC<PosterProps> = ({cover, scene, frame = 110, title, cutouts = []}) => (
  <AbsoluteFill style={{background: '#000'}}>
    {cover ? <Cover ep={cover} /> : null}
    {scene ? <Freeze frame={frame}><SeriesClip {...scene} /></Freeze> : null}
    {title && scene ? (
      <div style={{...headVars(THEMES[scene.theme].font), position: 'absolute', left: 0, width: 1080, top: title.top, textAlign: 'center', fontFamily: HF, fontWeight: 900, lineHeight: 1.12, textShadow: '0 8px 0 #000'}}>
        {title.text.split('|').map((line, i) => (
          <div key={line} style={{fontSize: hk(i ? 92 : 132), color: i ? THEMES[scene.theme].highlight : '#fff'}}>{line}</div>
        ))}
      </div>
    ) : null}
    {cutouts.map((c, i) => (
      <Img key={i} src={staticFile(c.file)} style={{position: 'absolute', left: c.left, top: c.top, width: c.width, transform: `rotate(${c.rotate ?? 0}deg)`,
        filter: 'drop-shadow(0 26px 34px rgba(0,0,0,0.65)) drop-shadow(0 0 26px rgba(255,255,255,0.16))'}} />
    ))}
  </AbsoluteFill>
);

registerRoot(() => (
  <Composition id="Poster" component={Poster as React.FC<any>} width={1080} height={1920} fps={30} durationInFrames={120} defaultProps={{}} />
));
