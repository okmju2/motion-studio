import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, T, useBeat, useColor} from '../../../kit';
import {Stage, Strip, go, kf, railH, ring} from '../motif';

const FW = 360;
const FH = 203;
const GAP = 24;
const Y = 400;
const N = 8;

export const Deep: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  // 흐르다 2.5에서 멈춘다(비움) → 3에 붉은 줄이 첫 프레임부터 끝까지 달린다 → 다시 흐른다
  const scroll = kf(b, [[0, 0], [1.5, 90, 'settle'], [2.2, 90], [11, 380, 'linear']]);
  const left = 60 - scroll;
  const run = go(b, 1.4, 0.5, 'swift');
  // 한 칸에 찍힌 표시가 양옆으로 늘어나 레일 전체가 된다
  const K = 1;
  const kx = left + K * (FW + GAP) + FW * 0.855;
  const hit = ring(b - 1.85, 2, 5) * 8;
  const rail = railH(FH);
  const lineY = Y + FH / 2 + rail * 0.5;
  // 재생 막대: 띠 위를 왼쪽에서 오른쪽으로 지나간다. 줄은 끊기지 않는다
  const ph = kf(b, [[3.0, -20], [8.6, 1940, 'linear']]);
  const phO = go(b, 2.9, 0.3, 'settle') * (1 - go(b, 8.5, 0.3, 'exit'));
  return (
    <AbsoluteFill style={{background: col('bg2')}}>
      <AbsoluteFill style={{transform: `translateY(${hit}px)`}}>
        <Stage>
          <Strip left={left} y={Y} fw={FW} fh={FH} n={N} gap={GAP} art={() => 'person'} dark state={(i, x) => {
            // 레일이 지나간 칸마다 표시가 붙는다(재생 내내)
            const tx = x + FW * 0.855;
            const lo = kx * (1 - run);
            const hi = kx + (1920 - kx) * run;
            const on = i === K ? go(b, 0.5, 0.3, 'linear') : run > 0 ? Math.min(1, Math.max(0, Math.min(tx - lo, hi - tx) / 60)) : 0;
            return {stamp: on};
          }} />
          {/* 위·아래 레일 전체를 따라 달리는 붉은 줄 */}
          <rect x={kx * (1 - run)} y={lineY - 9} width={kx * run + (1920 - kx) * run} height={18} fill={col('accent')} />
          <rect x={kx * (1 - run)} y={Y - FH / 2 - rail * 0.5 - 9} width={kx * run + (1920 - kx) * run} height={18} fill={col('accent')} />
          <g opacity={phO}>
            <rect x={ph - 3} y={Y - FH / 2 - rail - 26} width={6} height={FH + rail * 2 + 52} fill={col('paper')} />
            <path d={`M${ph - 16} ${Y - FH / 2 - rail - 44} H${ph + 16} L${ph} ${Y - FH / 2 - rail - 22}Z`} fill={col('paper')} />
          </g>
        </Stage>
      </AbsoluteFill>
      <At x={0.05} y={0.08}>
        <T role="title" at={0.3} dur={0.8} color="paper" size={44} weight={700}>{'딥페이크'}</T>
      </At>
      <At x={0.95} y={0.93} ax={1} ay={1}>
        <T role="display" at={1.9} dur={1.2} color="paper" align="right" size={140}>{'처음부터\n끝까지 표시'}</T>
      </At>
      <At x={0.05} y={0.93} ay={1}>
        <T role="heading" at={3.6} reveal="rise" by="line" color="paperDim">{'실제와 구분 어려운 영상은\n재생 내내 보이게'}</T>
      </At>
    </AbsoluteFill>
  );
};
