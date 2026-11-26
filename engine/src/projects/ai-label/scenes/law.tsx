import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, T, useBeat, useColor} from '../../../kit';
import {Stage, Strip, go, kf, ring, tagBox} from '../motif';

const FW = 960;
const FH = 540;
const LEFT = -170;
const Y = 520;
export const Law: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  const stamp = go(b, 3.0, 0.45, 'linear');
  const hit = ring(b - 3.2, 2.2, 6) * 10;
  const push = kf(b, [[0, 1], [9, 1.035, 'linear']]);
  const t = tagBox(FW, FH);
  const slot = go(b, 0.6, 0.6, 'settle');
  return (
    <AbsoluteFill style={{background: col('bg')}}>
      <AbsoluteFill style={{transform: `scale(${push}) translateY(${hit}px)`, transformOrigin: '20% 50%'}}>
        <Stage>
          <Strip left={LEFT} y={Y} fw={FW} fh={FH} n={1} gap={60} art={() => "land"} state={() => ({slot, stamp, slotK: 1.4})} />
        </Stage>
        <At x={(LEFT + t.x + t.w / 2) / 1920} y={(Y - FH / 2 + t.y + t.h / 2) / 1080} ax={0.5} ay={0.5}>
          <T role="label" at={3.25} dur={0.5} reveal="rise" color="paper" size={34} weight={760} font="display">{'AI 생성'}</T>
        </At>
      </AbsoluteFill>
      <At x={0.555} y={0.2}>
        <T role="title" font="mono" at={1} dur={0.9} size={72} weight={600} tracking={0.01}>{'2026. 1. 22'}</T>
      </At>
      <At x={0.555} y={0.3}>
        <T role="display" at={1.6} dur={1.2}>{'AI 기본법\n시행'}</T>
      </At>
      <At x={0.555} y={0.66}>
        <T role="heading" at={3.5} reveal="rise" by="line" color="dim">{'생성형 AI 결과물에\n표시 의무가 생겼다'}</T>
      </At>
    </AbsoluteFill>
  );
};
