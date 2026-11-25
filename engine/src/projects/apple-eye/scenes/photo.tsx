import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {T, Tilt, ease, useBeat, useColor, type Track} from '../../../kit';
import {DIVE, PHOTO_REST, SEAM, diveK, smooth} from '../seam';
import {Apple, Cursor, H, Photo, Put, Stage, W, clamp, go, kf, mix, ring, type Pose, type Spec} from '../motif';

// 사진이 멈춘 자리. 바꾸면 timeline의 iris 좌표(상처 화면 위치)도 다시 계산한다
const REST = PHOTO_REST;
const CLICK = {x: 766, y: 756}; // 커서 끝(화면): S 바로 아래 남청 틈
const CLICK_W = {x: 719, y: 1473}; // 같은 점(월드)

/** 고르지 않은 사진: 상처 없는 사과. 주역보다 어둡게 찍는다 */
type Mini = {x: number; y: number; r: number; rot: number; v: 'a' | 'b' | 'c' | 'd'; stem: boolean};
const OTHERS: {cx: number; cy: number; rot: number; at: number; dur: number; apples: Mini[]}[] = [
  {cx: 230, cy: 1850, rot: -7, at: 0.55, dur: 0.75, apples: [{x: 170, y: -60, r: 170, rot: 34, v: 'c', stem: false}, {x: -110, y: 20, r: 195, rot: -18, v: 'b', stem: true}]},
  {cx: 820, cy: 1872, rot: 5, at: 0.65, dur: 0.75, apples: [{x: -210, y: 10, r: 172, rot: 26, v: 'a', stem: true}, {x: 220, y: -20, r: 178, rot: -30, v: 'd', stem: false}, {x: 20, y: 40, r: 190, rot: 10, v: 'c', stem: true}]},
];
const Other: React.FC<{i: number; y: number}> = ({i, y}) => {
  const col = useColor();
  const id = 'ot' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const o = OTHERS[i];
  const frame = {x: -280, y: -230, width: 560, height: 460};
  const inner = {x: -252, y: -202, width: 504, height: 404};
  return (
    <g>
      <g transform={`translate(${o.cx + 10} ${o.cy + 14 + y}) rotate(${o.rot})`}><rect {...frame} fill={col('paper2')} /></g>
      <g transform={`translate(${o.cx} ${o.cy + y}) rotate(${o.rot})`}>
        <clipPath id={id}><rect {...inner} /></clipPath>
        <rect {...frame} fill={col('surface')} stroke={col('paper2')} strokeWidth={5} />
        <g clipPath={`url(#${id})`}>
          <rect {...inner} fill={col('bg')} />
          {o.apples.map((a, k) => <Apple key={k} {...a} tone="back" dots={k + i} />)}
        </g>
      </g>
    </g>
  );
};

/** 눌린 점에서 퍼지는 흔들림: 가까운 사과부터 차례로 */
const ripple = (a: Spec, b: number): Pose => {
  const dx = a.x - CLICK_W.x;
  const dy = a.y - CLICK_W.y;
  const d = Math.hypot(dx, dy) || 1;
  const t = b - 3.52 - d / 1350;
  const amp = clamp(1 - d / 1700, 0.35, 1);
  const w = ring(t, 1.9, 4.6) * clamp(1 - (t - 0.75) / 0.2);
  return {x: a.x + (dx / d) * w * 62 * amp, y: a.y + (dy / d) * w * 62 * amp, rot: a.rot + w * 26 * amp * (dx > 0 ? 1 : -1)};
};

export const PhotoScene: React.FC = () => {
  const b = useBeat();
  const f = useCurrentFrame();
  const col = useColor();
  const z = smooth((b - 0.02) / 1.18);
  // 5–6(iris 아래): 상처를 중심으로 line과 같은 배율로 파고든다. 엔진이 나가는 장면을 1.07배 키우는 만큼은 되돌린다
  // line의 0프레임 = 이 장면의 81프레임(반올림 때문에 5.04비트)이라 프레임으로 맞춘다
  const df = f - (SEAM.lineStartF - SEAM.photoStartF);
  const dive = diveK((df * 112) / 1800);
  const undo = 1 / (1 + 0.07 * ease.move(clamp(df / 16)));
  const lift = kf(b, [[1.5, 0], [1.78, 1.25, 'enter'], [2.1, 1, 'move'], [3.3, 1], [3.48, 0, 'exit']]);
  const dip: Track = [[3.44, 0], [3.56, 1, 'exit'], [4.1, -0.16, 'enter'], [4.5, 0, 'move']];
  const press = kf(b, dip);
  const sway = kf(b, [[1.5, 0], [1.72, -1.8, 'enter'], [2.15, 0.35, 'move'], [2.9, 0, 'move']]);
  const breathe = kf(b, [[2.1, 0], [3.3, 1, 'move']]) * (1 - clamp((b - 3.3) / 0.15));
  const k = mix(1, REST.k, z) * (1 + 0.03 * lift - 0.045 * press);
  const cx = mix(540, REST.cx, z);
  const cy = mix(1335, REST.cy, z) - 10 * lift - 8 * breathe;
  const tremble = clamp((b - 4.6) / 0.12);
  const scar = {rot: tremble * 11 * Math.sin((b - 4.6) * Math.PI * 2 * 4.2), scale: kf(b, [[4.58, 1], [4.78, 1.4, 'overshoot']])};
  const shadow: [number, number] = [mix(0, 14, z) + 14 * lift - 10 * press, mix(0, 18, z) + 20 * lift - 14 * press];

  const tap = kf(b, [[1.38, 1], [1.5, 0.84, 'exit'], [1.8, 1, 'enter'], [3.34, 1], [3.48, 0.8, 'exit'], [3.85, 1, 'enter']]);
  const curX = kf(b, [[0.62, 1180], [1.36, CLICK.x, 'enter'], [1.9, CLICK.x], [2.6, CLICK.x + 46, 'move'], [3.1, CLICK.x + 46], [3.44, CLICK.x, 'move']]);
  const curY = kf(b, [[0.62, 1640], [1.36, CLICK.y, 'enter'], [1.9, CLICK.y], [2.6, CLICK.y + 70, 'move'], [3.1, CLICK.y + 78], [3.44, CLICK.y, 'move']]);
  const curR = kf(b, [[0.62, 26], [1.4, -4, 'settle'], [2.6, 4], [3.44, -4]]);
  const hitT = go(b, 3.48, 0.34, 'enter');
  return (
    <AbsoluteFill style={{background: col('surface'), boxShadow: `0 0 0 20px ${col('surface')}`, transform: `scale(${undo})`}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${dive})`, transformOrigin: `${(DIVE.x / W) * 100}% ${(DIVE.y / H) * 100}%`}}>
      <Stage>{OTHERS.map((o, i) => <Other key={i} i={i} y={420 * (1 - go(b, o.at, o.dur, 'settle')) + 30 * go(b, 1.55, 0.45, 'settle')} />)}</Stage>
      <Tilt rx={dip.map(([t, v, e]) => [t, v * -5, e])} ry={dip.map(([t, v, e]) => [t, v * 3, e])} persp={1500} style={{position: 'absolute', inset: 0, transformOrigin: '59% 33%'}}>
        <Stage><Photo cx={cx} cy={cy} k={k} rot={REST.rot * z + sway} pose={(a) => ripple(a, b)} scar={scar} shadow={shadow} /></Stage>
      </Tilt>
      <div style={{position: 'absolute', inset: 0, opacity: 1 - clamp(df / 4)}}>
      <Put x={76} y={1165}><T role="title" size={128} at={1.5} dur={0.9} color="bg">{'사진 고르고,'}</T></Put>
      <Put x={76} y={1318} style={{opacity: clamp((b - 3.46) / 0.06)}}><div style={{transform: `scale(${mix(1.3, 1, hitT)})`, transformOrigin: '12% 62%'}}><T role="display" size={230} at={-9} reveal="none" leading={1} color="bg">{'클릭'}</T></div></Put>
      <Put x={700} y={1226}><T role="label" at={1.9} dur={0.5} reveal="rise" by="line" color="bg">{'JPG·PNG'}</T></Put>
      </div>
      <Stage><Cursor x={curX} y={curY} scale={tap * (1 - go(b, 4.98, 0.28, 'move'))} rot={curR} /></Stage>
      </div>
    </AbsoluteFill>
  );
};
