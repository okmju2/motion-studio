import React from 'react';
import {At, BlenderShot, T} from '../../kit';

// bars: 투명 배경 Blender 샷(막대·그림자) 위에 Remotion 글자. 장면 배경색은 theme.bg
export const Bars: React.FC = () => (
  <>
    <BlenderShot shot="bars" />
    <At x={0.07} y={0.16}><T role="label" at={0.5}>{'BLENDER × REMOTION'}</T></At>
    <At x={0.07} y={0.24}><T role="display" at={1}>{'숫자가\n*솟는다*'}</T></At>
  </>
);

// stack: 불투명 Blender 샷(배경까지 Blender). 글자는 오른쪽 위, 파란 배경 대비를 위해 흰 글자 + 먹 마커
export const Stack: React.FC = () => (
  <>
    <BlenderShot shot="stack" />
    <At x={0.93} y={0.1} ax={1}><T role="label" at={2} align="right" color="surface">{'4 BLOCKS'}</T></At>
    <At x={0.93} y={0.16} ax={1}><T role="display" at={2.5} align="right" color="surface" hi="ink" hiStyle="marker">{'쌓아서\n*완성*'}</T></At>
  </>
);
