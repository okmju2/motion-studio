import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, Camera, Layer, T, useColor, useTrack, useU} from '../../../kit';

const W = 540;
const H = 304;
const GAP = 34;

/** 똑같은 결과물이 컨베이어처럼 흘러간다 */
const Card: React.FC<{hot?: number}> = ({hot = 0}) => {
  const u = useU();
  const col = useColor();
  return (
    <div style={{position: 'relative', flex: 'none', width: u(W), height: u(H), background: col('bg2'), overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, background: col('accent'), transform: `scaleY(${hot})`, transformOrigin: '50% 100%'}} />
      <div style={{position: 'absolute', left: '24%', right: '24%', top: '37%', height: '13%', background: col('ink'), opacity: 0.62}} />
      <div style={{position: 'absolute', left: '33%', right: '33%', top: '58%', height: '5%', background: col('ink'), opacity: 0.35}} />
    </div>
  );
};
const Row: React.FC<{from: number; to: number; hotAt?: number}> = ({from, to, hotAt}) => {
  const u = useU();
  const x = useTrack([[0, from], [1.6, from + (to - from) * 0.62, 'enter'], [7.5, to, 'settle']], from);
  const hot = useTrack([[2.6, 0], [3.3, 1, 'move']], 0);
  return <div style={{display: 'flex', gap: u(GAP), transform: `translateX(${u(x)}px)`}}>{Array.from({length: 9}, (_, i) => <Card key={i} hot={i === hotAt ? hot : 0} />)}</div>;
};
export const Same: React.FC = () => {
  const u = useU();
  const col = useColor();
  return (
    <AbsoluteFill style={{background: col('surface')}}>
      <Camera scale={[[0, 1], [4.4, 1.03, 'settle'], [7.2, 1.22, 'exit']]} y={[[0, 0], [4.4, 0, 'settle'], [7.2, -130, 'exit']]}>
        <Layer depth={1}>
          <div style={{position: 'absolute', left: u(-420), top: u(-64), display: 'flex', flexDirection: 'column', gap: u(GAP)}}>
            <Row from={700} to={-160} />
            <Row from={-900} to={-60} hotAt={2} />
          </div>
        </Layer>
        <Layer depth={1.25}>
          <At x={0.085} y={0.905} ay={1}><T role="display" at={0.75} out={6} size={264} weight={850}>{'매번 *같은* 결과'}</T></At>
          <At x={0.088} y={0.645} ay={1}><T role="body" at={1.5} out={6} reveal="rise" color="dim" weight={600} size={50}>{'기획도, 디자인도, 검수도 없이'}</T></At>
        </Layer>
      </Camera>
    </AbsoluteFill>
  );
};
