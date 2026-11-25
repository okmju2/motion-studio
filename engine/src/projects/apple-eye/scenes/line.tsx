import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {T, useBeat, useColor} from '../../../kit';
import {Apple, C0, H, ONE_PTS, Photo, Put, S, SCAR_AT, SCAR_PTS, SIL, Stage, W, ZOOM, clamp, clipFor, footOf, go, kf, mix, poly, ring, zeroPath} from '../motif';
import {DIVE, PHOTO_REST, SEAM, WIN_RISE, diveK, smooth, winOpen} from '../seam';

const P = {x: DIVE.x, y: DIVE.y}; // iris 중심 = 사진 속 상처
// 과일 상자의 위 칸(S·1)과 아래 칸(N·0). 글자 잉크 왼쪽선은 모두 x 640
const ONE = {x: 762.5, y: 645, size: 726};
const ZERO = {x: 774, y: 1366, size: 470};
const SLOT = {x: 132, y: 452, size: 168}; // box 첫 프레임의 1
const REST = {x: 320, y: 655, r: 260};
const N = {x: 320, r: 215, rot: 12};
const SHELF = {a: 900, b: 1540, h: 48};
const PIVOT = {x: 885, y: 900}; // 위 묶음이 커지는 기준점 = 1의 오른쪽 아래
// 벡터를 T 글자에 맞추는 값(글자 크기 1 기준)
const ONE_FIT = {dx: 0, dy: 0.0006, k: 0.007025};
const ZERO_FIT = {dx: 0.017, dy: 0.0018, w: 0.3027, h: 0.364, iw: 0.1205, ih: 0.2205};
const BIG = DIVE.r1; // 파고들었을 때 S의 반폭
const FLOOR = [
  {x: 60, y: 1830, r: 165, rot: -22, v: 'b', stem: true},
  {x: 370, y: 1850, r: 170, rot: 30, v: 'a', stem: false},
  {x: 690, y: 1835, r: 165, rot: -8, v: 'd', stem: true},
  {x: 1000, y: 1850, r: 170, rot: 18, v: 'c', stem: true},
] as const;
const rad = (d: number) => (d * Math.PI) / 180;

/** 선반 널: 앞면 + 윗날. 화면 밖까지 이어진다 */
const Plank: React.FC<{y: number; x?: number}> = ({y, x = 0}) => {
  const col = useColor();
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x={-200} y={y} width={1480} height={SHELF.h} fill={col('stem')} />
      <rect x={-200} y={y} width={1480} height={10} fill={col('stemLit')} />
    </g>
  );
};
/** 오려낸 벽 그림자 */
const Shade: React.FC<{x: number; y: number; r: number; rot: number; fill: string; k?: number}> = ({x, y, r, rot, fill, k = 1}) => {
  const col = useColor();
  return <path d={SIL} transform={`translate(${x + 34 * k} ${y + 6 * k}) rotate(${rot}) scale(${r / 100})`} fill={col(fill)} />;
};

export const Line: React.FC = () => {
  const b = useBeat();
  const f = useCurrentFrame();
  const col = useColor();

  // ── S: 상처를 화면에 고정한 채 커졌다가 물러나 널에 내려앉는다
  const R = b < DIVE.dur ? DIVE.r0 * diveK(b) : kf(b, [[DIVE.dur, BIG], [1.18, BIG], [2.05, REST.r, 'move']]);
  const sRot = kf(b, [[0, 5], [1.16, 5], [2.05, 0, 'move']]);
  const back = go(b, 1.16, 0.89, 'move');
  const ox = (R / 100) * (SCAR_AT.x * Math.cos(rad(sRot)) - SCAR_AT.y * Math.sin(rad(sRot)));
  const oy = (R / 100) * (SCAR_AT.x * Math.sin(rad(sRot)) + SCAR_AT.y * Math.cos(rad(sRot)));
  const sx = mix(P.x - ox, REST.x, back);
  const sy = mix(P.y - oy, REST.y, back);
  const scarRot = 11 * Math.sin((b + 0.4) * Math.PI * 2 * 4.2) * clamp(1 - b / 0.7);
  const scarScale = kf(b, [[0, 1.4], [0.8, 1]]);
  const veil = smooth((b - 0.5) / 0.5);
  const plankX = -1300 * (1 - go(b, 1.45, 0.5, 'settle'));
  const cast = clamp((b - 1.7) / 0.35);

  // ── 복사본 → 1
  const lit = clamp((b - 1.0) / 0.07);
  const rise = go(b, 1.0, 0.24, 'enter');
  const fly = go(b, 1.2, 0.86, 'move');
  const morph = go(b, 1.42, 0.62, 'anticipate');
  const scale1 = mix(((b < 1.18 ? R : BIG) * 1.01) / 100, ONE_FIT.k * ONE.size, fly);
  const ox1 = mix(P.x, ONE.x + ONE_FIT.dx * ONE.size, fly) - Math.sin(fly * Math.PI) * 40;
  const oy1 = mix(P.y - 30 * rise, ONE.y + ONE_FIT.dy * ONE.size, fly) - Math.sin(fly * Math.PI) * 40;
  const rot1 = mix(SCAR_AT.rot + 5, 0, fly);
  const tOne = clamp((b - 2.06) / 0.1);
  const seat = kf(b, [[2.0, 0], [2.06, 6, 'exit'], [2.3, 0, 'settle']]); // 널이 무게를 받는다

  // ── 아래 묶음: 한 덩어리로 올라와 널 밑에 끼워진다 → N이 굴러오고 윤곽이 0으로 눌린다
  const dock = (1 - go(b, 2.12, 0.43, 'enter')) * 1020;
  const roll = go(b, 2.3, 0.7, 'settle');
  const nx = mix(-260, N.x, roll);
  const nRot = mix(N.rot - 155, N.rot, roll); // 미끄러지지 않고 구르는 각(580px ÷ r 215)
  const ny = SHELF.b + 1 - footOf(nRot, N.r);
  const out0 = clamp((b - 2.5) / 0.08);
  const slide = go(b, 2.55, 0.6, 'move');
  const sq = go(b, 2.62, 0.5, 'anticipate');
  const zx = mix(nx, ZERO.x + ZERO_FIT.dx * ZERO.size, slide);
  const zy = mix(ny, ZERO.y + ZERO_FIT.dy * ZERO.size, slide ** 3) + Math.sin(slide * Math.PI) * 14;
  const pinch = 1 - 0.16 * Math.sin(clamp((b - 2.72) / 0.5) * Math.PI);
  const tZero = clamp((b - 3.16) / 0.1);

  // ── 들썩 → 위 묶음이 앞으로 나오며 아래 칸을 눌러 빼낸다(아래는 위의 이동을 함께 받고 더 떨어진다) → 1만 날아간다
  const heave = kf(b, [[4.0, 0], [4.2, -18, 'move'], [4.42, 0, 'exit']]);
  const drop = go(b, 4.42, 0.6, 'exit');
  const gP = go(b, 4.42, 0.48, 'enter');
  const g = mix(1, 1.14, gP);
  const dy = 160 * gP + heave + seat + ring(b - 4.42, 2.4, 8) * 8;
  const sheet = 1920 * (1 - go(b, 5.0, 0.66, 'move'));
  const jump = go(b, 5.32, 0.42, 'exit');
  const oneX = mix(PIVOT.x + (ONE.x - PIVOT.x) * g, SLOT.x, jump);
  const oneY = mix(PIVOT.y + (ONE.y - PIVOT.y) * g + dy, SLOT.y, jump);
  const oneS = mix(g, SLOT.size / ONE.size, jump);
  const tOut = 1 + kf(b, [[5.73, 0], [5.78, 0.3, 'enter'], [5.9, 0, 'settle']]);
  const open = winOpen(f + SEAM.lineStartF);

  return (
    <AbsoluteFill style={{background: col('wine'), overflow: 'hidden'}}>
      {/* 파고드는 동안: photo와 같은 사진이 같은 배율로 커지고, 이웃만 자주색으로 가라앉아 S가 남는다 */}
      <Stage style={{opacity: 1 - veil}}>
        <rect x={0} y={0} width={W} height={H} fill={col('surface')} />
        <g transform={`translate(${P.x} ${P.y}) scale(${diveK(b)}) translate(${-P.x} ${-P.y})`}><Photo {...PHOTO_REST} scar={{rot: scarRot, scale: scarScale}} /></g>
      </Stage>
      {/* 아래 묶음 */}
      <div style={{position: 'absolute', inset: 0, transform: `translateY(${dock + 1100 * drop + dy}px) rotate(${3 * drop}deg)`, transformOrigin: '50% 60%'}}>
        <Stage>
          <rect x={-200} y={930} width={1480} height={SHELF.b - 930} fill={col('bg2')} />
          <rect x={-200} y={SHELF.b + SHELF.h} width={1480} height={H} fill={col('bg')} />
          {FLOOR.map((a, i) => <Apple key={i} {...a} tone="back" dots={i} />)}
          <Shade x={nx} y={ny} r={N.r} rot={nRot} fill="bg" />
          <Plank y={SHELF.b} />
          <Apple x={nx} y={ny} r={N.r} rot={nRot} v="a" dots={1} />
          <g transform={`translate(${zx} ${zy - ZERO_FIT.h * ZERO.size * (1 - pinch)}) rotate(${nRot * (1 - slide)}) scale(${pinch} ${2 - pinch})`} opacity={out0 * (1 - clamp((b - 3.28) / 0.08))}>
            <path d={zeroPath(sq, N.r, 34, {w: ZERO_FIT.w * ZERO.size, h: ZERO_FIT.h * ZERO.size, iw: ZERO_FIT.iw * ZERO.size, ih: ZERO_FIT.ih * ZERO.size})} fill={col('ink')} fillRule="evenodd" />
          </g>
        </Stage>
        <Put x={ZERO.x} y={ZERO.y} ax={0.5} ay={0.5} style={{opacity: tZero}}><T role="display" size={ZERO.size} leading={0.8} at={-9} reveal="none">{'0'}</T></Put>
        <Put x={636} y={1058}><T role="heading" at={3.2} dur={0.55} reveal="rise" by="char">{'사과'}</T></Put>
      </div>
      {/* 위 묶음 */}
      <div style={{position: 'absolute', inset: 0, transform: `translateY(${dy}px) scale(${g})`, transformOrigin: `${(PIVOT.x / W) * 100}% ${(PIVOT.y / H) * 100}%`}}>
        <Stage>
          <Shade x={sx} y={sy} r={R} rot={sRot} fill="stem" k={cast} />
          <Plank y={SHELF.a} x={plankX} />
          <Apple {...S} x={sx} y={sy} r={R} rot={sRot} scar={{rot: scarRot, scale: scarScale}} dots={2} />
        </Stage>
        <Put x={636} y={240}><T role="heading" at={1.78} dur={0.5} stagger={0.04} out={4.1} outDur={0.3} reveal="rise" by="char">{'손상 사과'}</T></Put>
      </div>
      {/* 남청 판이 올라와 1만 남기고, 1이 박히면 사진이 따라 올라온다 */}
      <Stage>
        <rect x={0} y={sheet} width={W} height={H + 100} fill={col('bg')} />
        <g transform={`translate(0 ${(1 - open) * WIN_RISE})`}><Photo cx={C0.x} cy={C0.y} k={ZOOM} clipTop={clipFor(1)} border={8} scar={{}} /></g>
      </Stage>
      {/* 1 */}
      <Stage>
        <g transform={`translate(${ox1} ${oy1 + seat}) rotate(${rot1}) scale(${scale1})`} opacity={lit * (1 - clamp((b - 2.18) / 0.08))} strokeLinejoin="round">
          <path d={poly(SCAR_PTS, ONE_PTS, morph)} fill={col('wine')} stroke={col('wine')} strokeWidth={5.5 * (1 - fly) * rise} transform={`translate(${2.4 * rise * (1 - fly)} ${2.6 * rise * (1 - fly)})`} />
          <path d={poly(SCAR_PTS, ONE_PTS, morph)} fill={col('accent')} stroke={col('accent')} strokeWidth={2 * (1 - fly)} />
        </g>
      </Stage>
      <Put x={oneX} y={oneY} ax={0.5} ay={0.5} style={{opacity: tOne}}>
        <div style={{transform: `scale(${oneS * tOut})`}}><T role="display" size={ONE.size} leading={0.8} color="accent" at={-9} reveal="none">{'1'}</T></div>
      </Put>
    </AbsoluteFill>
  );
};
