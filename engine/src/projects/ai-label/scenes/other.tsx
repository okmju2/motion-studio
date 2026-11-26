import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, T, useBeat, useColor} from '../../../kit';
import {Stage, Strip, go, kf, mix} from '../motif';

const FW = 780;
const FH = 439;
const LEFT = 1010;
const Y = 560;

export const Other: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  const stamp = go(b, 0.9, 0.4, 'linear');
  const scatter = go(b, 2.9, 1.6, 'linear');
  const push = kf(b, [[0, 1.04], [11, 1, 'linear']]);
  // 안내 창: 한 번 내려왔다 접힌다
  const down = go(b, 5.4, 0.7, 'enter');
  const up = go(b, 8.9, 0.5, 'exit');
  const ny = mix(-140, 0, down) - up * 160;
  const nO = Math.min(1, down * 2) * (1 - up);
  const top = Y - FH / 2;
  return (
    <AbsoluteFill style={{background: col('bg')}}>
      <AbsoluteFill style={{transform: `scale(${push})`, transformOrigin: '75% 50%'}}>
        <Stage>
          <Strip left={LEFT} y={Y} fw={FW} fh={FH} n={1} gap={36} art={() => 'toon'} state={() => ({stamp, scatter})} />
        </Stage>
        {/* 안내 창: 프레임 위쪽에서 내려온다 */}
        <div style={{position: 'absolute', left: LEFT + 70, top: top + 22 + ny, width: FW - 140, height: 84, background: col('surface'), border: `3px solid ${col('ink')}`, borderRadius: 14, boxSizing: 'border-box', opacity: nO, display: 'flex', alignItems: 'center', paddingLeft: 30, gap: 20}}>
          <div style={{width: 20, height: 20, borderRadius: 10, background: col('accent'), flex: 'none'}} />
          <T role="body" at={5.6} dur={0.6} reveal="none" out={8.9} outDur={0.4}>{'AI로 만든 결과물입니다'}</T>
        </div>
      </AbsoluteFill>
      <At x={0.05} y={0.17}>
        <T role="heading" at={0.9} dur={0.8} reveal="rise" size={54} weight={700}>{'딥페이크가 아닌 결과물'}</T>
      </At>
      <At x={0.05} y={0.28}>
        <T role="display" at={1.3} dur={1.2} size={124}>{'보이지 않는\n표시도 허용'}</T>
      </At>
      <At x={0.05} y={0.8}>
        <T role="heading" at={5.8} reveal="rise" by="line" color="dim">{'대신 AI 결과물임을\n안내해야 한다'}</T>
      </At>
    </AbsoluteFill>
  );
};
