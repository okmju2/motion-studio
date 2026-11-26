import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, T, useBeat, useColor} from '../../../kit';
import {Stage, Strip, go, kf, railH, type Art} from '../motif';

const FW = 480;
const FH = 270;
const GAP = 40;
const Y = 420;
const LEFT = (1920 - (3 * FW + 2 * GAP)) / 2;
const ART: Art[] = ['land', 'person', 'toon'];
const RULE = ['사업자가 표시', '딥페이크는 전 구간', '그 외는 숨은 표시+안내'];

export const End: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  const zoom = kf(b, [[0, 1.22], [2.2, 1, 'move'], [13, 0.98, 'linear']]);
  const at = (i: number) => 1.1 + i * 1.0;
  const rail = railH(FH);
  const run = go(b, at(1), 0.5, 'swift');
  const x1 = LEFT + FW + GAP;
  return (
    <AbsoluteFill style={{background: col('bg')}}>
      <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: '50% 40%'}}>
        <Stage>
          <Strip left={LEFT} y={Y} fw={FW} fh={FH} n={3} gap={GAP} art={(i) => ART[i]}
            state={(i) => (i === 0 ? {stamp: go(b, at(0), 0.4, 'linear')} : i === 2 ? {stamp: go(b, at(2), 0.3, 'linear'), scatter: go(b, at(2) + 0.35, 1.2, 'linear')} : {})} />
          <rect x={x1 - GAP / 2} y={Y + FH / 2 + rail * 0.5 - 7} width={(FW + GAP) * run} height={14} fill={col('accent')} />
          <rect x={x1 - GAP / 2} y={Y - FH / 2 - rail * 0.5 - 7} width={(FW + GAP) * run} height={14} fill={col('accent')} />
        </Stage>
        {RULE.map((r, i) => (
          <At key={i} x={(LEFT + i * (FW + GAP) + FW / 2) / 1920} y={(Y + FH / 2 + rail + 34) / 1080} ax={0.5}>
            <T role="heading" at={at(i) + 0.2} reveal="rise" by="line" size={40} weight={650} align="center">{r}</T>
          </At>
        ))}
      </AbsoluteFill>
      <At x={0.5} y={0.76} ax={0.5}>
        <T role="title" at={4.4} dur={1.0} align="center">{'헤브론무비 AI연구소'}</T>
      </At>
      <At x={0.5} y={0.94} ax={0.5} ay={1}>
        <T role="label" at={4.9} reveal="rise" by="line" color="dim" size={26} font="display" align="center">{'출처: 과기정통부(2026.1.21) · AI 투명성 가이드라인'}</T>
      </At>
    </AbsoluteFill>
  );
};
