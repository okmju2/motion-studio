import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, T, useBeat, useColor} from '../../../kit';
import {Stage, go, mix} from '../motif';

const X0 = 300;
const X1 = 1500;
const Y = 770; // 시간 막대(필름 레일) 중심
const BH = 64;

export const Grace: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  const bar = go(b, 0.2, 0.9, 'enter');
  const fill = go(b, 0.8, 2.0, 'move');
  const br = go(b, 2.6, 0.9, 'enter');
  const fx = mix(X0, X1, fill);
  // 지금(2026.11.26)은 1.22에서 약 10개월: 막대의 0.84 지점
  const NOW = X0 + (X1 - X0) * 0.84;
  const nx = mix(X0, NOW, go(b, 4.0, 1.8, 'move'));
  const nO = go(b, 3.9, 0.3, 'settle');
  const holes = [];
  // 퍼포레이션이 계속 감겨 지나간다(시간이 흐른다). 날짜 표시는 고정
  const off = (b * 26) % 60;
  for (let x = 96 + 30 - off + 60; x < 96 + (1824 - 96) * bar - 20; x += 60) if (x > 96 + 8) holes.push(<rect key={x} x={x} y={Y - 12} width={22} height={24} rx={5} fill={col('bg')} />);
  const bt = Y - BH / 2 - 40;
  return (
    <AbsoluteFill style={{background: col('bg')}}>
      <Stage>
        <rect x={96} y={Y - BH / 2} width={(1824 - 96) * bar} height={BH} fill={col('bg2')} />
        <rect x={X0} y={Y - BH / 2} width={fx - X0} height={BH} fill={col('accent2')} />
        {holes}
        <rect x={X0 - 3} y={Y - BH / 2 - 22} width={6} height={BH + 44} fill={col('ink')} opacity={go(b, 0.6, 0.3)} />
        {/* 괄호: 1년 이상 — 오른쪽 끝은 열려 있다 */}
        <path d={`M${X0} ${bt + 22} V${bt} H${mix(X0, X1, br)}`} stroke={col('ink')} strokeWidth={4} fill="none" opacity={br > 0 ? 1 : 0} />
        <path d={`M${X1} ${bt} H${X1 + 110 * br}`} stroke={col('ink')} strokeWidth={4} strokeDasharray="12 10" fill="none" opacity={br >= 0.99 ? 1 : 0} />
        <g opacity={nO}>
          <rect x={nx - 3} y={Y - BH / 2 - 10} width={6} height={BH + 20} fill={col('ink')} />
          <path d={`M${nx - 14} ${Y + BH / 2 + 34} H${nx + 14} L${nx} ${Y + BH / 2 + 12}Z`} fill={col('ink')} />
        </g>
      </Stage>
      <At x={X0 / 1920} y={(Y + BH / 2 + 30) / 1080} ax={0.5}>
        <T role="label" at={0.7} dur={0.8} reveal="rise" font="display" weight={650}>{'2026. 1. 22'}</T>
      </At>
      <At x={(X0 + X1) / 2 / 1920} y={(bt - 14) / 1080} ax={0.5} ay={1}>
        <T role="title" at={3.0} dur={0.9} size={54} weight={700}>{'1년 이상'}</T>
      </At>
      <At x={(X0 + (X1 - X0) * 0.84) / 1920} y={(Y + BH / 2 + 44) / 1080} ax={0.5}>
        <T role="label" at={5.6} dur={0.7} reveal="rise" color="ink" font="display" weight={700}>{'지금 2026. 11'}</T>
      </At>
      <At x={0.95} y={0.08} ax={1}>
        <T role="display" at={0.3} dur={1.2} align="right" size={140}>{'계도기간\n최소 1년'}</T>
      </At>
      <At x={0.95} y={0.42} ax={1}>
        <T role="heading" at={2.6} reveal="rise" by="line" color="dim" align="right">{'그동안 과태료·사실조사 유예'}</T>
      </At>
    </AbsoluteFill>
  );
};
