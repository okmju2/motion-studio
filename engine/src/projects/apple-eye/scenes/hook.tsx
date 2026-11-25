import React from 'react';
import {random} from 'remotion';
import {Camera, Layer, T, useBeat, useColor} from '../../../kit';
import {CROP, H, W, Pile, Put, Stage, clamp, go, kf, ring, type Pose, type Spec} from '../motif';

// 화면 위쪽까지 차올랐다가 글자에 밀려나는 사과. to = 밀려난 자리, push = 밀리는 시점
type Fill = Spec & {to: [number, number]; push: number};
const fill = (id: string, x: number, y: number, r: number, rot: number, v: Spec['v'], to: [number, number], push: number): Fill => ({id, x, y, r, rot, v, tone: 'mid', stem: true, row: 'back', to, push});
const FILL: Fill[] = [
  fill('T9', 190, 110, 150, 18, 'a', [110, 10], 1.0),
  fill('T10', 500, 120, 145, -28, 'd', [400, -40], 0.98),
  fill('T11', 800, 100, 150, 30, 'b', [715, -10], 1.0),
  fill('T12', 1060, 170, 140, -12, 'c', [1000, 60], 1.02),
  fill('T5', 60, 370, 145, -30, 'b', [-92, 340], 0.97),
  fill('T6', 345, 390, 150, 14, 'c', [-250, 420], 0.93),
  fill('T7', 650, 380, 150, -20, 'a', [1300, 400], 0.93),
  fill('T8', 930, 430, 145, 34, 'd', [1118, 300], 0.97),
  fill('T1', 130, 660, 150, 26, 'd', [-240, 640], 0.92),
  fill('T2', 420, 690, 150, -16, 'a', [-260, 800], 0.88),
  fill('T3', 715, 665, 155, 22, 'b', [1330, 760], 0.88),
  fill('T4', 990, 720, 145, -34, 'c', [1300, 640], 0.92),
];
const ROW_T: Record<string, number> = {H: -1, G: 0.2, F: 0.4, S: 0.48, M: 0.62, B: 0.74, T: 0.86, L: 0.78, R: 0.82};
const TL: Record<string, number> = {M4: 0.58, M3: 0.52, M1: 0.6, M5: 0.72, M2: 0.67, G3: 0.26, G1: 0.16, G5: 0.1};
const FALL_V = 2000;
const FALL_G = 1200;
const landAt = (id: string) => TL[id] ?? ROW_T[id[0]] + (random('tl' + id) - 0.5) * 0.12;

/** 낙하 → 착지 → 되튐 */
const drop = (a: Spec, b: number): Required<Pose> => {
  const tl = landAt(a.id);
  const q = Math.max(0, tl - b);
  const s = b - tl;
  const up = q > 1 ? FALL_V - 0.5 * FALL_G + (q - 1) * (FALL_V - FALL_G) : FALL_V * q - 0.5 * FALL_G * q * q;
  const spin = a.id === 'S' ? -70 : (random('sp' + a.id) > 0.5 ? 1 : -1) * (90 + 90 * random('sq' + a.id));
  const bounce = s > 0 && tl > 0 ? Math.abs(Math.sin(s * 11)) * Math.exp(-s * 7) * 30 : 0;
  const squash = s > 0 && tl > 0 ? Math.exp(-s * 9) * Math.cos(s * 16) * 0.07 : 0;
  return {
    x: a.x + (a.id === 'M4' ? (50 * q) / 0.58 : (random('dx' + a.id) - 0.5) * 120 * q),
    y: a.y - up - bounce,
    rot: a.rot + spin * q + (tl > 0 ? ring(s, 1.4, 5) * 9 : 0),
    sx: 1 + squash,
    sy: 1 - squash,
  };
};
// 3–4.2: 더미가 한 번 뒤척인다. S는 가라앉으며 돌고 G3이 앞으로 굴러 상처를 가렸다가 비켜난다
const CHURN: Record<string, [number, number, number]> = {
  S: [14, 74, -28], G3: [44, -205, -118], F2: [-44, 16, -24], F3: [40, 18, 22], M3: [-26, -22, -16], M4: [22, -20, 14], G2: [62, 6, 26], G4: [-58, 4, -26], H2: [26, -74, 14], H3: [-24, -70, -14],M2: [-20, -6, -9],
};
// 2–2.8: 왼쪽에서 받은 힘이 옆으로 건너간다
const nudge = (a: Spec, b: number) => {
  const t = b - 1.95 - clamp(a.x / W0) * 0.5;
  return a.row === 'near' ? 0 : ring(t, 0.95, 3.2);
};
const W0 = 1080;

export const hookPose = (a: Spec, b: number): Pose => {
  const p = drop(a, b);
  const thud = b > 0.96 ? Math.cos((b - 1) * 9) * Math.exp(-Math.max(0, b - 1) * 5) * 18 * clamp((b - 0.96) / 0.06) : 0;
  const n = nudge(a, b) * (b < 3 ? 1 : Math.max(0, 1 - (b - 3) * 4));
  const c = CHURN[a.id] ?? [0, 0, 0];
  const lag = a.id === 'G3' ? 0 : 0.06;
  const e = kf(b, [[2.95 + lag, 0], [3.4 + lag, 1, 'move'], [3.55 + lag, 1], [4.14, 0, 'move']]);
  return {
    ...p,
    x: p.x + n * 30 + c[0] * e,
    y: p.y + thud * (a.y > 700 ? 1 : 0.4) + c[1] * e,
    rot: p.rot + n * 20 + c[2] * e,
  };
};
const fillPose = (a: Spec, b: number): Pose => {
  const f = a as Fill;
  const p = drop(a, b);
  const g = go(b, f.push + 0.06, 0.62, 'settle');
  return {...p, x: p.x + (f.to[0] - f.x) * g, y: p.y + (f.to[1] - f.y) * g, rot: p.rot + (f.to[0] - f.x) * 0.12 * g};
};

export const Hook: React.FC = () => {
  const raw = useBeat();
  const b = Math.min(raw, 4.5); // 4.5에 굳는다
  const col = useColor();
  const l1 = 1 - go(b, 0.84, 0.6, 'enter');
  const l2 = 1 - go(b, 0.93, 0.56, 'enter');
  const snap = kf(raw, [[4.4, 1], [4.5, 1.018, 'exit'], [4.66, 1, 'enter']]);
  const shut = go(raw, 4.46, 0.2, 'exit');
  const bar = (y: number) => [-1, 1].map((s) => <rect key={s} x={s < 0 ? 0 : 540 + 540 * (1 - shut)} y={y} width={540 * shut} height={7} fill={col('ink')} />);
  // 사진 밖을 크림 판 두 장이 덮는다: photo 첫 프레임과 같은 그림으로 끝난다(마지막 프레임 b = 4.916)
  const cover = kf(raw, [[4.46, 0], [4.56, 0.14, 'enter'], [4.84, 0.92, 'linear'], [4.9, 1, 'settle']]);
  const topY = CROP.y * cover;
  const botY = H - (H - CROP.y - CROP.h) * cover;
  return (
    <>
    <div style={{position: 'absolute', inset: 0, transform: `scale(${snap})`, transformOrigin: '50% 69.5%'}}>
      <Camera scale={[[0, 1.06], [2, 1, 'settle'], [2.05, 1], [3.4, 1.03], [4.4, 1]]} drift={0}>
        <Layer depth={0.85}><Stage><Pile row="back" pose={(a) => hookPose(a, b)} /></Stage></Layer>
        <Layer depth={1}><Stage><Pile row="back" specs={FILL} pose={(a) => fillPose(a, b)} /></Stage></Layer>
        <Layer depth={0}>
          <Put x={76} y={300} style={{opacity: clamp((b - 0.8) / 0.05)}}><div style={{translate: `0 ${(l1 * 760 * 100) / 225}%`}}><T role="display" at={-9} reveal="none">{'손상 사과,'}</T></div></Put>
          <Put x={76} y={525} style={{opacity: clamp((b - 0.88) / 0.05)}}><div style={{translate: `0 ${(l2 * 640 * 100) / 225}%`}}><T role="display" at={-9} reveal="none">{'찾았나요?'}</T></div></Put>
        </Layer>
        <Layer depth={1}><Stage><Pile row="mid" pose={(a) => hookPose(a, b)} /></Stage></Layer>
        <Layer depth={1.12}><Stage><Pile row="near" pose={(a) => hookPose(a, b)} /></Stage></Layer>
      </Camera>
      <Stage>{bar(CROP.y - 7)}{bar(CROP.y + CROP.h)}</Stage>
    </div>
    <Stage>
      <rect x={0} y={-20} width={W} height={topY + (cover > 0 ? 20 : 0)} fill={col('surface')} />
      <rect x={0} y={topY - 30.5} width={W} height={5} fill={col('paper2')} />
      <rect x={0} y={botY} width={W} height={60} fill={col('surface')} />
      <rect x={0} y={botY + 25.5} width={W} height={5} fill={col('paper2')} />
    </Stage>
    </>
  );
};