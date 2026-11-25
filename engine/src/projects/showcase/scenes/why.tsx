import React from 'react';
import {At, Camera, Layer, T, ease, useBeat, useColor, useU} from '../../../kit';

const NAMES = ['기획', '디자인', '움직임', '소리', '검수'];
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** 뭉쳐 있던 한 장이 다섯 판으로 벌어진다 */
export const Why: React.FC = () => {
  const u = useU();
  const b = useBeat();
  const col = useColor();
  const open = ease.swift(clamp((b - 1.9) / 1.7));
  const close = ease.exit(clamp((b - 7.2) / 1.4));
  const gap = 12 + 128 * open * (1 - close * 0.35);
  const fills = ['accent', 'surface', 'accent2', 'surface', 'ink'];
  return (
    <Camera scale={[[0, 1.16], [2, 1.05, 'settle'], [9, 1, 'settle']]} y={[[0, 20], [9, -10, 'settle']]}>
      <Layer depth={1}>
        {NAMES.map((n, i) => {
          const k = 4 - i; // 아래 판부터 그린다
          const name = NAMES[k];
          const lift = (2 - k) * gap;
          const px = 1235;
          const py = 560 - lift * -1;
          const lp = ease.move(clamp((b - 3.1 - k * 0.16) / 0.7));
          return (
            <React.Fragment key={n}>
              <div style={{position: 'absolute', left: u(px), top: u(py), width: 0, height: 0}}>
                <div style={{position: 'absolute', left: u(-250), top: u(-250), width: u(500), height: u(500), background: col(fills[k]), border: `${u(4)}px solid ${col('ink')}`, boxSizing: 'border-box', transform: `rotateX(60deg) rotateZ(${-45 + 6 * open}deg) scale(${1 - open * 0.12})`}}>
                  <div style={{position: 'absolute', left: '28%', right: '28%', top: '40%', height: '9%', background: col(fills[k] === 'ink' ? 'bg' : 'ink'), opacity: 0.75}} />
                  <div style={{position: 'absolute', left: '36%', right: '36%', top: '55%', height: '4%', background: col(fills[k] === 'ink' ? 'bg' : 'ink'), opacity: 0.45}} />
                </div>
                <div style={{position: 'absolute', left: u(325), top: u(-1.5), width: u(80), height: u(3), background: col('ink'), transform: `scaleX(${lp})`, transformOrigin: '0 50%'}} />
                <div style={{position: 'absolute', left: u(425), top: u(-34)}}><T role="heading" at={3.3 + k * 0.16} out={7.4} reveal="rise" size={58}>{name}</T></div>
              </div>
            </React.Fragment>
          );
        })}
      </Layer>
      <Layer depth={1.2}>
        <At x={0.068} y={0.24}><T role="display" at={1} out={7.4} size={200}>{'한 번에\n다 시켰다'}</T></At>
        <At x={0.072} y={0.71}><T role="body" at={2.2} out={7.4} reveal="rise" color="dim" weight={600} size={54}>{'다섯 사람의 일을\n문장 하나에'}</T></At>
      </Layer>
    </Camera>
  );
};
