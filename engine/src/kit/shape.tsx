import React from 'react';
import {evolvePath, getLength, getPointAtLength, interpolatePath} from '@remotion/paths';
import {useBeat, useAnim, useU} from './time';
import {useColor} from './theme';
import {ease, type EaseName} from './ease';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
/** 선이 그려지는 SVG 경로. d는 viewBox 좌표, w/h는 1080 기준 px */
export const Draw: React.FC<{d: string; vb: [number, number]; w: number; h?: number; at?: number; dur?: number; out?: number; color?: string; stroke?: number; fill?: string; e?: EaseName; dot?: boolean; style?: React.CSSProperties}> = ({d, vb, w, h, at = 0, dur = 1.5, out, color = 'ink', stroke = 4, fill, e = 'move', dot, style}) => {
  const col = useColor();
  const u = useU();
  const p = useAnim(at, dur, e);
  const x = useAnim(out ?? 1e6, 0.7, 'exit');
  const f = useAnim(at + dur * 0.8, 0.8, 'settle');
  const ev = evolvePath(Math.max(0.0001, Math.min(1, p)), d);
  const head = dot ? getPointAtLength(d, getLength(d) * clamp(p)) : null;
  return (
    <svg viewBox={`0 0 ${vb[0]} ${vb[1]}`} style={{display: 'block', width: u(w), height: u(h ?? (w * vb[1]) / vb[0]), overflow: 'visible', opacity: 1 - x, ...style}}>
      {fill ? <path d={d} fill={col(fill)} opacity={f} /> : null}
      <path d={d} fill="none" stroke={col(color)} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} opacity={p > 0.001 ? 1 : 0} />
      {head && p > 0.001 ? <circle cx={head.x} cy={head.y} r={stroke * 2.2} fill={col(color)} /> : null}
    </svg>
  );
};
/** 경로 모핑. 두 경로의 명령 구조가 같을수록 자연스럽다 */
export const Morph: React.FC<{a: string; b: string; vb: [number, number]; w: number; at?: number; dur?: number; fill?: string; stroke?: string; sw?: number; e?: EaseName; style?: React.CSSProperties}> = ({a, b, vb, w, at = 0, dur = 1.5, fill = 'accent', stroke, sw = 4, e = 'swift', style}) => {
  const col = useColor();
  const u = useU();
  const p = useAnim(at, dur, e);
  return (
    <svg viewBox={`0 0 ${vb[0]} ${vb[1]}`} style={{display: 'block', width: u(w), height: u((w * vb[1]) / vb[0]), overflow: 'visible', ...style}}>
      <path d={p <= 0 ? a : p >= 1 ? b : interpolatePath(p, a, b)} fill={fill === 'none' ? 'none' : col(fill)} stroke={stroke ? col(stroke) : undefined} strokeWidth={sw} />
    </svg>
  );
};
/** 원호 게이지·링. value 0~1, spin=비트당 회전 각도, dash=점선 패턴 */
export const Ring: React.FC<{r: number; stroke?: number; value?: number; at?: number; dur?: number; color?: string; track?: string; start?: number; spin?: number; e?: EaseName; dash?: string; style?: React.CSSProperties}> = ({r, stroke = 6, value = 1, at = 0, dur = 2, color = 'accent', track, start = -90, spin = 0, e = 'move', dash, style}) => {
  const col = useColor();
  const u = useU();
  const b = useBeat();
  const p = useAnim(at, dur, e);
  const S = r * 2 + stroke * 2;
  const C = 2 * Math.PI * r;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} style={{display: 'block', width: u(S), height: u(S), transform: `rotate(${start + b * spin}deg)`, overflow: 'visible', ...style}}>
      {track ? <circle cx={S / 2} cy={S / 2} r={r} fill="none" stroke={col(track)} strokeWidth={stroke} opacity={Math.min(1, p * 3)} /> : null}
      {p > 0.001 ? <circle cx={S / 2} cy={S / 2} r={r} fill="none" stroke={col(color)} strokeWidth={stroke} strokeLinecap={dash ? 'butt' : 'round'} strokeDasharray={dash ?? `${C * value * p} ${C}`} opacity={dash ? p : 1} /> : null}
    </svg>
  );
};
/** 타격 순간 방사형 선. 강조 1회용 */
export const Burst: React.FC<{at: number; n?: number; r0?: number; r1?: number; color?: string; stroke?: number; dur?: number; style?: React.CSSProperties}> = ({at, n = 14, r0 = 60, r1 = 240, color = 'accent', stroke = 5, dur = 1.2, style}) => {
  const col = useColor();
  const u = useU();
  const p = useAnim(at, dur, 'enter');
  const tail = useAnim(at + 0.08, dur, 'settle');
  const S = r1 * 2;
  return (
    <svg viewBox={`${-r1} ${-r1} ${S} ${S}`} style={{display: 'block', width: u(S), height: u(S), overflow: 'visible', ...style}}>
      {p > 0 && tail < 1 ? Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const k = i % 2 ? 0.78 : 1;
        const A = r0 + (r1 - r0) * tail * k;
        const B = r0 + (r1 - r0) * p * k;
        return <line key={i} x1={Math.cos(a) * A} y1={Math.sin(a) * A} x2={Math.cos(a) * B} y2={Math.sin(a) * B} stroke={col(color)} strokeWidth={stroke * (1 - tail)} strokeLinecap="round" />;
      }) : null}
    </svg>
  );
};
/** 파동 링: 퍼지며 사라진다 */
export const Ripple: React.FC<{at: number; r?: number; color?: string; stroke?: number; n?: number; gap?: number; dur?: number; style?: React.CSSProperties}> = ({at, r = 420, color = 'accent', stroke = 4, n = 3, gap = 0.22, dur = 2, style}) => {
  const b = useBeat();
  const col = useColor();
  const u = useU();
  return (
    <svg viewBox={`${-r} ${-r} ${r * 2} ${r * 2}`} style={{display: 'block', width: u(r * 2), height: u(r * 2), overflow: 'visible', ...style}}>
      {Array.from({length: n}, (_, i) => {
        const t = clamp((b - at - i * gap) / dur);
        const p = ease.enter(t);
        return t > 0 && t < 1 ? <circle key={i} r={r * p} fill="none" stroke={col(color)} strokeWidth={stroke * (1 - p) + 0.4} opacity={1 - p} /> : null;
      })}
    </svg>
  );
};
/** 막대 차트. 값 라벨은 T로 따로 얹는다 */
export const Bars: React.FC<{values: number[]; w: number; h: number; gap?: number; at?: number; stagger?: number; colors?: string[]; radius?: number; style?: React.CSSProperties}> = ({values, w, h, gap = 18, at = 0, stagger = 0.14, colors = ['accent'], radius = 0, style}) => {
  const b = useBeat();
  const col = useColor();
  const u = useU();
  const max = Math.max(...values);
  return (
    <div style={{display: 'flex', alignItems: 'flex-end', gap: u(gap), width: u(w), height: u(h), ...style}}>
      {values.map((v, i) => <div key={i} style={{flex: 1, height: `${(v / max) * 100}%`, background: col(colors[i % colors.length]), borderRadius: u(radius), transform: `scaleY(${ease.enter(clamp((b - at - i * stagger) / 1.6))})`, transformOrigin: '50% 100%'}} />)}
    </div>
  );
};
