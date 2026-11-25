import React from 'react';
import {AbsoluteFill, random, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {noise3D} from '@remotion/noise';
import {useBeat, useTimeline, useU, useAnim} from './time';
import {useColor} from './theme';
import type {EaseName} from './ease';

/** 필름 그레인. 그라데이션 밴딩을 가린다. Film이 자동으로 얹는다. */
export const Grain: React.FC<{amount: number}> = ({amount}) => {
  const f = Math.floor(useCurrentFrame() / 2);
  const {analysis} = useTimeline();
  if (analysis || amount <= 0) return null;
  const ox = Math.floor(random(`gx${f}`) * 512);
  const oy = Math.floor(random(`gy${f}`) * 512);
  return <AbsoluteFill style={{backgroundImage: `url(${staticFile('kit/grain.png')})`, backgroundPosition: `${ox}px ${oy}px`, opacity: amount, pointerEvents: 'none'}} />;
};
export const Vignette: React.FC<{amount: number}> = ({amount}) => <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,${amount}) 125%)`, pointerEvents: 'none'}} />;

/** 빛덩어리가 천천히 흐르는 배경. colors는 테마 토큰명 */
export const Glow: React.FC<{colors: string[]; speed?: number; size?: number; opacity?: number; seed?: string}> = ({colors, speed = 0.05, size = 0.9, opacity = 0.5, seed = 'g'}) => {
  const b = useBeat();
  const col = useColor();
  const {width, height} = useVideoConfig();
  const {analysis} = useTimeline();
  const tt = analysis ? 0 : b * speed;
  const D = Math.max(width, height) * size;
  return (
    <AbsoluteFill style={{overflow: 'hidden', opacity}}>
      {colors.map((c, i) => {
        const x = (0.5 + noise3D(seed + i, i * 3.1, 0, tt) * 0.5) * width;
        const y = (0.5 + noise3D(seed + i, 0, i * 5.7, tt) * 0.5) * height;
        return <div key={i} style={{position: 'absolute', left: x - D / 2, top: y - D / 2, width: D, height: D, background: `radial-gradient(circle, ${col(c)} 0%, transparent 62%)`}} />;
      })}
    </AbsoluteFill>
  );
};
/** 선이 그려지며 나타나는 그리드 */
export const Grid: React.FC<{cols?: number; rows?: number; color?: string; opacity?: number; at?: number; dur?: number}> = ({cols = 12, rows = 7, color = 'line', opacity = 0.5, at = 0, dur = 2.5}) => {
  const col = useColor();
  const u = useU();
  const p = useAnim(at, dur, 'swift');
  const k = (i: number, n: number) => Math.min(1, Math.max(0, p * 1.6 - (i / n) * 0.6));
  const th = Math.max(1, u(1.5));
  return (
    <AbsoluteFill style={{opacity}}>
      {Array.from({length: cols - 1}, (_, i) => <div key={'c' + i} style={{position: 'absolute', left: `${((i + 1) / cols) * 100}%`, top: 0, width: th, height: '100%', background: col(color), transform: `scaleY(${k(i, cols)})`, transformOrigin: i % 2 ? '0 100%' : '0 0'}} />)}
      {Array.from({length: rows - 1}, (_, i) => <div key={'r' + i} style={{position: 'absolute', top: `${((i + 1) / rows) * 100}%`, left: 0, height: th, width: '100%', background: col(color), transform: `scaleX(${k(i, rows)})`, transformOrigin: i % 2 ? '100% 0' : '0 0'}} />)}
    </AbsoluteFill>
  );
};
/** 깊이를 가진 떠다니는 입자. seed 고정이라 항상 같은 결과 */
export const Particles: React.FC<{n?: number; color?: string; size?: [number, number]; speed?: number; seed?: string; opacity?: number; at?: number}> = ({n = 60, color = 'ink', size = [1.5, 6], speed = 0.02, seed = 'p', opacity = 0.5, at = 0}) => {
  const b = useBeat();
  const {width, height} = useVideoConfig();
  const {analysis} = useTimeline();
  const col = useColor();
  const u = useU();
  const p = useAnim(at, 2, 'settle');
  const bb = analysis ? 0 : b;
  return (
    <AbsoluteFill>
      {Array.from({length: n}, (_, i) => {
        const z = random(seed + 'z' + i);
        const s = u(size[0] + (size[1] - size[0]) * z * z);
        const x = (random(seed + 'x' + i) + noise3D(seed, i, 0, bb * 0.05) * 0.03) * width;
        const y = ((((random(seed + 'y' + i) - bb * speed * (0.3 + z)) % 1) + 1) % 1) * height;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: s, height: s, borderRadius: '50%', background: col(color), opacity: opacity * p * (0.2 + 0.8 * z), filter: z > 0.85 ? `blur(${s * 0.4}px)` : undefined}} />;
      })}
    </AbsoluteFill>
  );
};
/** 잘려서 열리는 면(카드·색면). from 방향에서 clip으로 열린다 */
export const Panel: React.FC<{at?: number; dur?: number; out?: number; from?: 'left' | 'right' | 'top' | 'bottom' | 'center'; bg?: string; radius?: number; border?: string; pad?: number; e?: EaseName; style?: React.CSSProperties; children?: React.ReactNode}> = ({at = 0, dur = 1.25, out, from = 'bottom', bg = 'surface', radius = 0, border, pad = 0, e = 'enter', style, children}) => {
  const col = useColor();
  const u = useU();
  const p = useAnim(at, dur, e);
  const x = useAnim(out ?? 1e6, 0.6, 'exit');
  const k = Math.max(0, Math.min(100, (1 - p + x) * 100));
  const inset = {left: `0 ${k}% 0 0`, right: `0 0 0 ${k}%`, top: `0 0 ${k}% 0`, bottom: `${k}% 0 0 0`, center: `${k / 2}% ${k / 2}% ${k / 2}% ${k / 2}%`}[from];
  return <div style={{background: col(bg), borderRadius: u(radius), border: border ? `${u(2)}px solid ${col(border)}` : undefined, boxSizing: 'border-box', padding: u(pad), clipPath: `inset(${inset} round ${u(radius)}px)`, ...style}}>{children}</div>;
};
