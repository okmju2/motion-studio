import React from 'react';
import {At, Camera, Layer, Move, T, useBeat, useColor, useTrack, useU} from '../../../kit';
import {Halftone, Plates, RegMark} from '../motif';

/** 한 줄 프롬프트가 찍히자마자 색판이 어긋난다 */
export const Hook: React.FC = () => {
  const u = useU();
  const b = useBeat();
  const col = useColor();
  const caret = useTrack([[0, 1], [2.3, 1], [2.7, 0, 'exit']], 1);
  // 커서: 글자 9개(공백 포함)가 찍힌 만큼 따라간다
  const typed = Math.min(9, Math.floor(b / 0.17) + 1);
  const caretX = [0, 262, 514, 580, 834, 1090, 262, 516, 770, 1024][typed];
  return (
    <Camera scale={[[0, 1.12], [2.4, 1.06, 'settle'], [3.3, 1, 'swift'], [7, 0.97, 'settle']]} x={[[0, -20], [2.4, 0, 'settle'], [7, 30, 'settle']]} rotate={[[2.4, 0], [3.2, -1.2, 'swift'], [7, -1.6, 'settle']]}>
      <Layer depth={0.5}>
        <At x={1.02} y={0.5} ax={1} ay={0.5}><Halftone cols={30} rows={34} cell={34} grow={[[2.2, 0], [4.4, 0.9, 'enter'], [7, 1, 'settle']]} color="accent2" jitter={0.25} /></At>
        <At x={1.0} y={0.5} ax={1} ay={0.5}><Move x={[[2.4, 0], [5, 26, 'enter']]} y={[[2.4, 0], [5, 18, 'enter']]}><Halftone cols={26} rows={34} cell={34} grow={[[2.5, 0], [4.8, 0.8, 'enter'], [7, 0.9, 'settle']]} color="accent" jitter={0.4} /></Move></At>
      </Layer>
      <Layer depth={1}>
        <At x={0.102} y={0.17}><T role="label" at={0} reveal="rise" color="dim" size={44}>{'프롬프트 한 줄'}</T></At>
        <At x={0.1} y={0.56} ay={0.5}>
          <Plates
            plateAt={2.35}
            x1={[[2.35, 0], [3.2, 58, 'swift'], [6, 72, 'settle']]} y1={[[2.35, 0], [3.2, 30, 'swift'], [6, 36, 'settle']]}
            x2={[[2.35, 0], [3.2, -42, 'swift'], [6, -54, 'settle']]} y2={[[2.35, 0], [3.2, -26, 'swift'], [6, -32, 'settle']]}
            t={{role: 'display', reveal: 'type', stagger: 0.17, dur: 0.1, at: 0, size: 290, tracking: -0.02, children: '멋진 영상\n만들어줘'}}
          />
          <div style={{position: 'absolute', left: u(caretX), top: u(typed <= 5 ? 38 : 352), width: u(20), height: u(240), background: col('accent'), opacity: caret}} />
        </At>
      </Layer>
      <Layer depth={1.5}>
        <At x={0.9} y={0.84} ax={0.5} ay={0.5}><RegMark r={86} at={0.4} split={[[2.35, 0], [3.2, 44, 'swift'], [7, 60, 'settle']]} spin={4} /></At>
      </Layer>
    </Camera>
  );
};
