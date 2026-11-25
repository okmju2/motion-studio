import React, {useId} from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {T, useBeat, useColor} from '../../../kit';
import {H, Photo, Put, REST_PUSH, Stage, W, clamp, go, kf, mix, pushed, ring} from '../motif';
import {SEAM, pushAt, seamOn, smooth} from '../seam';

const FRONT = {x: 76, w: 804, top: 1150, bot: 1580, r: 22};
const HOLE = {x: 528, y: 1400, r: 132};
const IN = {cx: 480, cy: 1420}; // 꽂힌 사진. 창에 S가 온다

/** 결과 사진 한 장(사과 + 박스). overlay와 end가 함께 쓴다 */
export const ResultPhoto: React.FC<{cx: number; cy: number; k: number; rot: number; shadow?: [number, number]; shadowO?: number; opacity?: number}> = (p) => <Photo {...p} found pose={(a) => pushed(a, REST_PUSH)} />;

/** box → end 전환 동안 화면에 남는 사진 */
export const SeamPhoto: React.FC = () => {
  const f = useCurrentFrame();
  const b = useBeat();
  const on = f >= SEAM.startF && f < SEAM.endF;
  const col = useColor();
  const p = smooth((b - 23) / 0.97);
  // push가 나가는 장면을 0.96배로 줄여 양옆에 비치는 루트 배경을 같은 식으로 어둡게 덮는다(05 8번)
  const {q, top, edge} = pushAt(f - SEAM.startF);
  const side = on ? 21.6 * q + 1 : 0;
  const sheet = on ? Math.max(0, top - edge) : 0; // 장면이 아직 못 온 자리의 크림 면
  const seal = on && edge - top > 4 ? 6 : 0; // 남청과 남청이 만나는 줄의 실선을 가린다
  return (
    <Stage>
      <g style={{filter: `brightness(${1 - 0.45 * q})`}}>
        <rect x={0} y={0} width={side} height={top} fill={col('bg')} />
        <rect x={W - side} y={0} width={side} height={top} fill={col('bg')} />
        <rect x={0} y={top - 3} width={W} height={seal} fill={col('bg')} />
      </g>
      <rect x={0} y={edge} width={W} height={sheet > 0 ? sheet + 2 : 0} fill={col('surface')} />
      <ResultPhoto
        cx={mix(SEAM.from.cx, SEAM.to.cx, p)} cy={mix(SEAM.from.cy, SEAM.to.cy, p) - Math.sin(p * Math.PI) * 40} k={mix(SEAM.from.k, SEAM.to.k, p)} rot={mix(0, SEAM.to.rot, p) - 3 * Math.sin(p * Math.PI)}
        shadow={[10, 14]} shadowO={clamp((p - 0.7) / 0.3)} opacity={on ? 1 : 0}
      />
    </Stage>
  );
};

export const End: React.FC = () => {
  const b = useBeat();
  const f = useCurrentFrame();
  const col = useColor();
  const id = 'fd' + useId().replace(/[^a-zA-Z0-9]/g, '');

  const {q, top, edge} = pushAt(f);
  const navy = edge - top;
  // 폴더는 장면의 미는 속도를 따르지 않고 바닥에서 스스로 올라온다
  const folderY = mix(960, 0, (smooth((b - 0.1) / 0.88) + clamp((b - 0.1) / 0.88)) / 2) - top;

  // ── 글자: 위에서 눌러 채운다
  const slam = go(b, 0.98, 0.27, 'exit');
  const squash = kf(b, [[0.98, 1.25], [1.25, 1.1, 'exit'], [1.33, 0.95, 'enter'], [1.7, 1, 'settle']]);

  // ── 사진: 떠 있다가 폴더로 떨어져 꽂힌다
  const lift = kf(b, [[1.0, 0], [1.6, -8, 'move'], [2.1, 0, 'move'], [2.24, -14, 'move']]);
  const fall = go(b, 2.26, 0.26, 'exit');
  const py = mix(SEAM.to.cy + lift, IN.cy, fall);
  const rot = mix(SEAM.to.rot, 0, go(b, 2.2, 0.32, 'move'));
  const land = b - 2.52;
  const kick = land > 0 ? Math.exp(-land * 5) * Math.cos(land * 11) * 26 * clamp(land / 0.06) : 0;
  const bounceIn = land > 0 ? -Math.abs(ring(land, 1.6, 6)) * 14 : 0;

  // ── 폴더: 앞판이 앞으로 기울어 입을 벌렸다가, 사진을 받고 올라선다. 이어 뚜껑이 접힌다
  const gape = kf(b, [[0, 0.5], [2.1, 0.5], [2.3, 0.46, 'move'], [2.5, 0.46], [2.78, 1.05, 'enter'], [3.02, 1, 'move']]);
  const lid = kf(b, [[0, -1], [3.22, -1], [3.46, 1.06, 'exit'], [3.66, 1, 'settle']]);
  const lidHit = ring(b - 3.46, 2.2, 7) * 9;
  const lock = go(b, 3.2, 0.06, 'enter');
  const side = kf(b, [[3.2, 350], [3.34, 358, 'move'], [3.62, 280, 'enter'], [3.86, 290, 'move']]);
  const thick = kf(b, [[3.2, 10], [3.6, 18, 'enter'], [3.9, 14, 'move']]);
  const push = kf(b, [[1.2, 1], [5, 1.02, 'linear']]);
  const front = `M${FRONT.x + FRONT.r} ${FRONT.top}H${FRONT.x + FRONT.w - FRONT.r}Q${FRONT.x + FRONT.w} ${FRONT.top} ${FRONT.x + FRONT.w} ${FRONT.top + FRONT.r}V${FRONT.bot - FRONT.r}Q${FRONT.x + FRONT.w} ${FRONT.bot} ${FRONT.x + FRONT.w - FRONT.r} ${FRONT.bot}H${FRONT.x + FRONT.r}Q${FRONT.x} ${FRONT.bot} ${FRONT.x} ${FRONT.bot - FRONT.r}V${FRONT.top + FRONT.r}Q${FRONT.x} ${FRONT.top} ${FRONT.x + FRONT.r} ${FRONT.top}Z`;
  const hole = `M${HOLE.x - HOLE.r} ${HOLE.y}a${HOLE.r} ${HOLE.r} 0 1 0 ${HOLE.r * 2} 0a${HOLE.r} ${HOLE.r} 0 1 0 ${-HOLE.r * 2} 0Z`;
  const back = 'M98 1040H110V1022Q110 1000 132 1000H358Q380 1000 380 1022V1040H858Q880 1040 880 1062V1558Q880 1580 858 1580H98Q76 1580 76 1558V1062Q76 1040 98 1040Z';
  const flap = `M${FRONT.x + 5} 1150H${FRONT.x + FRONT.w - 5}L${FRONT.x + FRONT.w - 26} 1238Q${FRONT.x + FRONT.w - 30} 1245 ${FRONT.x + FRONT.w - 40} 1245H${FRONT.x + 40}Q${FRONT.x + 30} 1245 ${FRONT.x + 26} 1238Z`;
  const lidTf = `translate(0 1150) scale(1 ${lid}) translate(0 -1150)`;
  const h = side / 2;
  const arm = 70;
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => `M${HOLE.x + x * h} ${HOLE.y + y * (h - arm)}V${HOLE.y + y * h}H${HOLE.x + x * (h - arm)}`).join('');
  return (
    <AbsoluteFill style={{background: col(navy > 0 ? 'bg' : 'surface'), overflow: 'hidden'}}>
      {/* push 동안 크림 면의 윗선은 고른 속도로 올라온다. 그 위는 나가는 장면과 같은 남청 */}
      <Stage style={{filter: `brightness(${1 - 0.45 * q})`}}><rect x={-2} y={-2} width={W + 4} height={H + 4} fill={col('bg')} /></Stage>
      <Stage><rect x={-2} y={navy > 0 ? navy : -2} width={W + 4} height={H + 4} fill={col('surface')} /></Stage>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '7% 15%'}}>
        <Put x={76} y={290} style={{opacity: clamp((b - 0.96) / 0.08)}}>
          <div style={{transform: `translateY(${(1 - slam) * -150}px) scaleY(${squash})`, transformOrigin: '50% 92%'}}><T role="display" size={400} leading={1} at={-9} reveal="none" color="bg">{'찾음'}</T></div>
        </Put>
        <Put x={80} y={700}><T role="body" at={1.32} dur={0.6} reveal="rise" by="word" color="bg">{'YOLO 식품 이미지 AI'}</T></Put>
        <Stage>
          <clipPath id={id}><rect x={0} y={0} width={1080} height={1578} /></clipPath>
          <g transform={`translate(0 ${kick + lidHit + folderY})`}>
            <path d={back} fill={col('bg2')} />
            <path d={flap} transform={lidTf} fill={col('bg2')} stroke={col('line')} strokeWidth={4} strokeLinejoin="round" opacity={lid < 0 ? 1 : 0} />
            <g clipPath={`url(#${id})`}>
              <ResultPhoto cx={mix(SEAM.to.cx, IN.cx, fall)} cy={py + bounceIn} k={SEAM.to.k} rot={rot} shadow={[10, 14]} shadowO={1 - fall} opacity={seamOn(f, 'end') ? 0 : 1} />
            </g>
            <g transform={`translate(0 ${FRONT.bot}) scale(1 ${gape}) translate(0 ${-FRONT.bot})`}>
              <path d={front + hole} fill={col('bg')} fillRule="evenodd" />
              <circle cx={HOLE.x} cy={HOLE.y} r={HOLE.r} fill="none" stroke={col('ink')} strokeWidth={6} />
            </g>
            <path d={flap} transform={lidTf} fill={col('bg2')} stroke={col('line')} strokeWidth={4} strokeLinejoin="round" opacity={lid >= 0 ? 1 : 0} />
            <path d={corner} fill="none" stroke={col('accent')} strokeWidth={thick} opacity={lock} />
          </g>
        </Stage>
      </div>
    </AbsoluteFill>
  );
};
