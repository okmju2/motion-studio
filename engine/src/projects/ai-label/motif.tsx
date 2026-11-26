import React from 'react';
import {AbsoluteFill, random} from 'remotion';
import {ease, useColor, type EaseName} from '../../kit';

export const W = 1920;
export const H = 1080;
export const clamp = (n: number) => Math.min(1, Math.max(0, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** at에서 dur 동안 0→1 */
export const go = (b: number, at: number, dur: number, e: EaseName = 'enter') => ease[e](clamp((b - at) / Math.max(dur, 1e-4)));
/** 키프레임 [[비트, 값, 이징?]] */
export const kf = (b: number, tr: [number, number, EaseName?][]) => {
  if (b <= tr[0][0]) return tr[0][1];
  for (let i = 1; i < tr.length; i++) if (b <= tr[i][0]) { const [b0, v0] = tr[i - 1]; const [b1, v1, e] = tr[i]; return mix(v0, v1, ease[e ?? 'move']((b - b0) / (b1 - b0))); }
  return tr[tr.length - 1][1];
};
/** 감쇠 진동(착지 후 흔들림) */
export const ring = (t: number, k = 2, f = 7) => (t <= 0 ? 0 : Math.exp(-t * k * 2) * Math.sin(t * f * Math.PI));

/** 화면 전체 SVG 무대(1920×1080 좌표) */
export const Stage: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <AbsoluteFill style={style}><svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{display: 'block', overflow: 'visible'}}>{children}</svg></AbsoluteFill>
);

export type Art = 'land' | 'person' | 'toon';
/** 프레임 안 그림. (0,0)~(w,h) */
export const FrameArt: React.FC<{art: Art; w: number; h: number; seed?: number}> = ({art, w, h, seed = 0}) => {
  const col = useColor();
  const j = (k: string) => random(`fa${seed}${k}`);
  if (art === 'land') {
    const sx = w * (0.62 + j('s') * 0.2);
    return (
      <g>
        <rect width={w} height={h} fill={col('sky')} />
        <circle cx={sx} cy={h * 0.4} r={h * 0.13} fill={col('accent2')} />
        <path d={`M0 ${h * 0.72} Q${w * 0.25} ${h * (0.5 + j('a') * 0.08)} ${w * 0.5} ${h * 0.66} T${w} ${h * 0.6} V${h} H0Z`} fill={col('hill')} />
      </g>
    );
  }
  if (art === 'person') {
    const cx = w * (0.42 + j('p') * 0.16);
    return (
      <g>
        <rect width={w} height={h} fill={col('sky')} />
        <rect y={h * 0.78} width={w} height={h * 0.22} fill={col('hill')} opacity={0.5} />
        <ellipse cx={cx} cy={h * 0.38} rx={h * 0.13} ry={h * 0.16} fill={col('frameIn')} />
        <path d={`M${cx - h * 0.36} ${h} Q${cx - h * 0.34} ${h * 0.6} ${cx} ${h * 0.58} Q${cx + h * 0.34} ${h * 0.6} ${cx + h * 0.36} ${h}Z`} fill={col('frameIn')} />
      </g>
    );
  }
  // 둥근 몸에 큰 눈: 누가 봐도 그림
  const cx = w * (0.45 + j('t') * 0.1);
  const r = h * 0.27;
  return (
    <g>
      <rect width={w} height={h} fill={col('surface')} />
      <rect y={h * 0.8} width={w} height={h * 0.2} fill={col('line')} opacity={0.6} />
      <ellipse cx={cx} cy={h * 0.56} rx={r * 1.05} ry={r} fill={col('accent2')} />
      <circle cx={cx - r * 0.35} cy={h * 0.5} r={r * 0.2} fill={col('surface')} />
      <circle cx={cx + r * 0.35} cy={h * 0.5} r={r * 0.2} fill={col('surface')} />
      <circle cx={cx - r * 0.3} cy={h * 0.51} r={r * 0.09} fill={col('frameIn')} />
      <circle cx={cx + r * 0.4} cy={h * 0.51} r={r * 0.09} fill={col('frameIn')} />
      <path d={`M${cx - r * 0.25} ${h * 0.66} Q${cx} ${h * 0.74} ${cx + r * 0.25} ${h * 0.66}`} stroke={col('frameIn')} strokeWidth={h * 0.02} fill="none" strokeLinecap="round" />
    </g>
  );
};

/** 표시 칸 크기(프레임 크기 기준) */
export const tagBox = (fw: number, fh: number) => {
  const tw = fw * 0.22;
  const th = fh * 0.17;
  return {x: fw - tw - fw * 0.035, y: fh * 0.06, w: tw, h: th};
};

export type FrameState = {
  /** 빈 점선 칸 0~1(보임 정도) */
  slot?: number;
  /** 빈 칸 확대 배율(기본 1) */
  slotK?: number;
  /** 스티커 찍힘 0~1 */
  stamp?: number;
  /** 스티커가 점으로 흩어진 정도 0~1 */
  scatter?: number;
};

/** 프레임 하나의 표시 칸(스티커·점선·흩어진 점). 프레임 좌표계에서 그린다 */
export const Tag: React.FC<{fw: number; fh: number; s: FrameState; seed?: number}> = ({fw, fh, s, seed = 0}) => {
  const col = useColor();
  const t = tagBox(fw, fh);
  const st = clamp(s.stamp ?? 0);
  const sc = clamp(s.scatter ?? 0);
  const sl = clamp(s.slot ?? 0);
  // 찍힐 때 크게 내려와 눌린다
  const k = st <= 0 ? 0 : mix(1.7, 1, ease.overshoot(clamp(st)));
  const cx = t.x + t.w / 2;
  const cy = t.y + t.h / 2;
  const n = 6;
  const m = 4;
  return (
    <g>
      {sl > 0 && st < 1 ? <rect transform={`translate(${cx} ${cy}) scale(${s.slotK ?? 1}) translate(${-cx} ${-cy})`} x={t.x} y={t.y} width={t.w} height={t.h} rx={fh * 0.015} fill="none" stroke={col('accent')} strokeWidth={Math.max(3, fh * 0.02)} strokeDasharray={`${fh * 0.04} ${fh * 0.022}`} opacity={sl * (1 - st)} /> : null}
      {st > 0 && sc < 1 ? (
        <g transform={`translate(${cx} ${cy}) scale(${k}) translate(${-cx} ${-cy})`} opacity={clamp(st * 3) * (1 - clamp(sc * 4))}>
          <rect x={t.x} y={t.y} width={t.w} height={t.h} rx={fh * 0.015} fill={col('accent')} />
        </g>
      ) : null}
      {sc > 0
        ? Array.from({length: n * m}, (_, i) => {
            const gx = i % n;
            const gy = Math.floor(i / n);
            const x0 = t.x + ((gx + 0.5) / n) * t.w;
            const y0 = t.y + ((gy + 0.5) / m) * t.h;
            const x1 = fw * (0.08 + random(`sx${seed}${i}`) * 0.84);
            const y1 = fh * (0.12 + random(`sy${seed}${i}`) * 0.76);
            const p = ease.move(clamp(sc * 1.15 - random(`sd${seed}${i}`) * 0.15));
            const size = mix(t.w / n, fh * 0.012, p);
            return <rect key={i} x={mix(x0, x1, p) - size / 2} y={mix(y0, y1, p) - size / 2} width={size} height={size} fill={col('accent')} opacity={mix(1, 0.3, p)} />;
          })
        : null}
    </g>
  );
};

/** 필름 띠. left = 첫 프레임 왼쪽 x, y = 띠 중심. state(i)는 프레임 i의 표시 상태 */
export const Strip: React.FC<{
  left: number; y: number; fw: number; fh: number; n: number; gap?: number;
  art: (i: number) => Art; state?: (i: number, x: number) => FrameState; dark?: boolean; railColor?: string; children?: React.ReactNode;
}> = ({left, y, fw, fh, n, gap = fw * 0.07, art, state, dark, railColor, children}) => {
  const col = useColor();
  const rail = fh * 0.16;
  const top = y - fh / 2 - rail;
  const len = n * fw + (n + 1) * gap;
  const x0 = left - gap;
  const pw = fh * 0.055;
  const ph = rail * 0.42;
  const step = fw / 4;
  const holes: React.ReactNode[] = [];
  const first = Math.max(0, Math.floor((-x0) / step) - 1);
  const last = Math.min(Math.ceil(len / step), Math.ceil((W - x0) / step) + 1);
  for (let k = first; k <= last; k++) {
    const hx = x0 + k * step + step / 2 - pw / 2;
    if (hx < x0 || hx + pw > x0 + len) continue;
    holes.push(<rect key={'t' + k} x={hx} y={top + (rail - ph) / 2} width={pw} height={ph} rx={pw * 0.25} fill={col(dark ? 'bg2' : 'bg')} />);
    holes.push(<rect key={'b' + k} x={hx} y={y + fh / 2 + (rail - ph) / 2} width={pw} height={ph} rx={pw * 0.25} fill={col(dark ? 'bg2' : 'bg')} />);
  }
  return (
    <g>
      <rect x={x0} y={top} width={len} height={fh + rail * 2} fill={col(railColor ?? (dark ? 'rail' : 'bg2'))} />
      {holes}
      {Array.from({length: n}, (_, i) => {
        const fx = left + i * (fw + gap);
        if (fx > W + 10 || fx + fw < -10) return null;
        const s = state?.(i, fx) ?? {};
        return (
          <g key={i} transform={`translate(${fx} ${y - fh / 2})`}>
            <svg width={fw} height={fh} viewBox={`0 0 ${fw} ${fh}`} overflow="hidden"><FrameArt art={art(i)} w={fw} h={fh} seed={i} /></svg>
            <Tag fw={fw} fh={fh} s={s} seed={i} />
          </g>
        );
      })}
      {children}
    </g>
  );
};
/** 띠의 레일 높이 */
export const railH = (fh: number) => fh * 0.16;
