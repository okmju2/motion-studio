import React from 'react';
import {AbsoluteFill, random} from 'remotion';
import {T, useAnim, useBeat, useColor, useTrack, useU, type TProps, type Track} from '../../kit';

/** 재단선: 화면 네 모서리에 항상 있는 인쇄물의 틀 */
export const Marks: React.FC = () => {
  const u = useU();
  const col = useColor();
  const p = useAnim(0, 1.5, 'enter');
  const len = u(34) * p;
  const th = u(2.5);
  const m = u(26);
  const corners: [React.CSSProperties, React.CSSProperties][] = [
    [{left: m, top: m, width: len, height: th}, {left: m, top: m, width: th, height: len}],
    [{right: m, top: m, width: len, height: th}, {right: m, top: m, width: th, height: len}],
    [{left: m, bottom: m, width: len, height: th}, {left: m, bottom: m, width: th, height: len}],
    [{right: m, bottom: m, width: len, height: th}, {right: m, bottom: m, width: th, height: len}],
  ];
  return <AbsoluteFill style={{mixBlendMode: 'difference'}}>{corners.flat().map((s, i) => <div key={i} style={{position: 'absolute', background: col('line'), ...s}} />)}</AbsoluteFill>;
};

/** 맞춤표(모티프): 원과 십자. split이 0이면 정확히 맞물린 상태 */
export const RegMark: React.FC<{r?: number; at?: number; split?: Track | number; color?: string; c1?: string; c2?: string; stroke?: number; spin?: number; style?: React.CSSProperties}> = ({r = 120, at = 0, split = 0, color = 'ink', c1 = 'accent', c2 = 'accent2', stroke = 5, spin = 0, style}) => {
  const u = useU();
  const col = useColor();
  const b = useBeat();
  const p = useAnim(at, 1.6, 'move');
  const s = useTrack(split, 0);
  const S = r * 3;
  const C = 2 * Math.PI * r;
  const one = (c: string, dx: number, dy: number, k: number) => (
    <g key={k} transform={`translate(${dx} ${dy})`} stroke={col(c)} strokeWidth={stroke} fill="none" style={{mixBlendMode: 'multiply'}}>
      <circle r={r} strokeDasharray={`${C * p} ${C}`} transform={`rotate(${-90 + b * spin})`} />
      <line x1={-r * 1.45 * p} x2={r * 1.45 * p} y1={0} y2={0} />
      <line y1={-r * 1.45 * p} y2={r * 1.45 * p} x1={0} x2={0} />
    </g>
  );
  return <svg viewBox={`${-S / 2} ${-S / 2} ${S} ${S}`} style={{display: 'block', width: u(S), height: u(S), overflow: 'visible', ...style}}>{[one(c1, s, s * 0.55, 0), one(c2, -s * 0.8, -s * 0.45, 1), one(color, 0, 0, 2)]}</svg>;
};

/** 3색판 글자: 주홍·청 판이 먹판과 어긋나거나 맞물린다 */
export const Plates: React.FC<{x1?: Track | number; y1?: Track | number; x2?: Track | number; y2?: Track | number; t: TProps; plateAt?: number}> = ({x1, y1, x2, y2, t, plateAt = 0}) => {
  const u = useU();
  const X1 = useTrack(x1, 0);
  const Y1 = useTrack(y1, 0);
  const X2 = useTrack(x2, 0);
  const Y2 = useTrack(y2, 0);
  const b = useBeat();
  const o = b >= plateAt ? 1 : 0;
  const plate = (c: string, x: number, y: number) => <div style={{position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity: o, transform: `translate(${u(x)}px, ${u(y)}px)`}}><T {...t} color={c} hi={c} deco /></div>;
  return <div style={{position: 'relative'}}>{plate('accent', X1, Y1)}{plate('accent2', X2, Y2)}<div style={{position: 'relative'}}><T {...t} /></div></div>;
};

/** 망점: grow 0→1 로 자라며 왼쪽에서 오른쪽으로 짙어진다 */
export const Halftone: React.FC<{cols: number; rows: number; cell: number; grow: Track; color?: string; dir?: 1 | -1; jitter?: number; style?: React.CSSProperties}> = ({cols, rows, cell, grow, color = 'accent', dir = 1, jitter = 0, style}) => {
  const u = useU();
  const col = useColor();
  const g = useTrack(grow, 0);
  const W = cols * cell;
  const H = rows * cell;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{display: 'block', width: u(W), height: u(H), overflow: 'visible', mixBlendMode: 'multiply', ...style}}>
      {Array.from({length: cols * rows}, (_, i) => {
        const x = i % cols;
        const y = Math.floor(i / cols);
        const k = dir === 1 ? x / (cols - 1) : 1 - x / (cols - 1);
        const wave = Math.min(1, Math.max(0, g * 1.9 - (1 - k) * 0.9));
        const r = cell * 0.62 * k * wave * (1 - jitter * random(`h${i}`));
        return r > 0.4 ? <circle key={i} cx={(x + (y % 2 ? 0.75 : 0.25)) * cell} cy={(y + 0.5) * cell} r={r} fill={col(color)} /> : null;
      })}
    </svg>
  );
};

/** 완성된 인쇄물 한 장. align 끝과 end 시작을 잇는 매치컷 대상 */
export const Sheet: React.FC<{at?: number; live?: boolean; children?: React.ReactNode}> = ({children}) => {
  const col = useColor();
  return <div style={{position: 'absolute', inset: 0, background: col('accent'), overflow: 'hidden'}}>{children}</div>;
};
