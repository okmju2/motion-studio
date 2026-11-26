import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, T, useBeat, useColor} from '../../../kit';
import {Stage, Strip, go, kf, type Art} from '../motif';

const FW = 420;
const FH = 236;
const GAP = 30;
const MID = 4; // 멈추는 프레임
export const HOOK = {FW, FH, GAP, MID, y: 350, left0: 960 - FW / 2 - MID * (FW + GAP)};
const ART: Art[] = ['land', 'person', 'land', 'toon', 'land', 'person', 'land', 'toon', 'land'];

export const Hook: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  // 빠르게 흘러 들어와 한 프레임을 중앙에 세운다. 멈춘 뒤에도 아주 느리게 미끄러진다
  const scroll = kf(b, [[0, -900], [1.4, 0, 'enter'], [6, -40, 'linear']]);
  const blink = 0.6 + 0.4 * Math.cos(Math.max(0, b - 1.9) * Math.PI * 1.2);
  const slot = go(b, 1.35, 0.3, 'settle') * (b < 1.9 ? 1 : blink);
  const slotK = kf(b, [[1.35, 2.6], [1.75, 1.8, 'enter']]);
  return (
    <AbsoluteFill style={{background: col('bg')}}>
      <Stage>
        <Strip left={HOOK.left0 - scroll} y={HOOK.y} fw={FW} fh={FH} n={ART.length} gap={GAP} art={(i) => ART[i]} state={(i) => (i === MID ? {slot, slotK} : {})} />
      </Stage>
      <At x={0.05} y={0.9} ay={1}>
        <T role="display" at={0.3} dur={1.2}>{'AI가 만든\n장면이라면?'}</T>
      </At>
    </AbsoluteFill>
  );
};
