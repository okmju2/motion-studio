import React, {useId} from 'react';
import {AbsoluteFill} from 'remotion';
import {At, Ripple, T, useBeat, useColor} from '../../../kit';
import {Stage, Strip, clamp, go, tagBox, type Art} from '../motif';

const FW = 300;
const FH = 169;
const GAP = 22;
const Y = 575;
const BOX = {x: 96, y: 440, w: 380, h: 270};
const GATE = 560; // 출구선: 여기를 지나면 '외부 유통'
const ZONE = {x0: 1470, x1: 1824};
const SPEED = 118; // px/비트
const ART: Art[] = ['land', 'toon', 'person', 'land', 'toon', 'land', 'person', 'toon', 'land'];

export const Who: React.FC = () => {
  const b = useBeat();
  const col = useColor();
  const cid = 'wc' + useId().replace(/[^a-zA-Z0-9]/g, '');
  // 띠 머리가 상자에서 밀려 나와 오른쪽으로 흐른다(프레임 0이 머리)
  const head = 640 + SPEED * b;
  const left = (i: number) => head - FW - i * (FW + GAP);
  const t = tagBox(FW, FH);
  const state = (i: number, x: number) => {
    const tx = x + t.x; // 표시 칸 왼쪽 끝
    return {stamp: clamp((tx - GATE) / 26), slot: 0};
  };
  const gate = go(b, 0.3, 0.8, 'settle');
  const zone = go(b, 5.6, 0.9, 'move');
  return (
    <AbsoluteFill style={{background: col('bg')}}>
      <Stage>
        {/* 띠: 프레임 0이 오른쪽(머리). Strip은 왼쪽부터 그리므로 거꾸로 배치 */}
        <defs><clipPath id={cid}><rect x={BOX.x + BOX.w - 12} y={0} width={1920} height={1080} /></clipPath></defs>
        <g clipPath={`url(#${cid})`}>
        <Strip left={left(ART.length - 1)} y={Y} fw={FW} fh={FH} n={ART.length} gap={GAP} art={(i) => ART[ART.length - 1 - i]} state={(i, x) => state(ART.length - 1 - i, x)} />
        </g>
        {/* 서비스 상자: 띠가 여기서 나온다 */}
        <rect x={BOX.x} y={BOX.y} width={BOX.w} height={BOX.h} rx={18} fill={col('ink')} />
        <rect x={BOX.x + BOX.w - 10} y={Y - FH / 2 - 34} width={14} height={FH + 68} fill={col('dim')} />
        {/* 출구선 */}
        <line x1={GATE} x2={GATE} y1={Y - 150} y2={mix0(Y - 150, Y + 150, gate)} stroke={col('accent')} strokeWidth={4} strokeDasharray="14 10" />
        {/* 이용자 구역 괄호 */}
        <path d={`M${ZONE.x0} ${Y - 170 + 26} V${Y - 170} H${ZONE.x0 + (ZONE.x1 - ZONE.x0) * zone} `} stroke={col('dim')} strokeWidth={3} fill="none" opacity={zone > 0 ? 1 : 0} />
        <path d={`M${ZONE.x1} ${Y - 170 + 26} V${Y - 170}`} stroke={col('dim')} strokeWidth={3} fill="none" opacity={zone >= 0.99 ? 1 : 0} />
      </Stage>
      {[2.75, 5.48, 8.2, 10.93].map((s) => (
        <At key={s} x={(GATE + t.w / 2) / 1920} y={(Y - FH / 2 + t.y + t.h / 2) / 1080} ax={0.5} ay={0.5}>
          <Ripple at={s} r={90} n={2} gap={0.18} dur={1.1} stroke={5} />
        </At>
      ))}
      <At x={(BOX.x + BOX.w / 2 - 6) / 1920} y={(BOX.y + BOX.h / 2) / 1080} ax={0.5} ay={0.5}>
        <T role="title" at={0.3} dur={0.9} color="paper" size={56}>{'AI 서비스'}</T>
      </At>
      <At x={GATE / 1920} y={(Y + 156) / 1080} ax={0.5}>
        <T role="label" at={1.0} dur={0.8} reveal="rise" color="accentInk" size={38} weight={700} font="display">{'다운로드·공유'}</T>
      </At>
      <At x={(ZONE.x0 + ZONE.x1) / 2 / 1920} y={(Y - 186) / 1080} ax={0.5} ay={1}>
        <T role="label" at={5.8} dur={0.8} reveal="rise" color="ink" size={38} weight={650} font="display">{'받는 쪽: 제작사·개인'}</T>
      </At>
      <At x={0.05} y={0.06}>
        <T role="display" at={0.5} dur={1.2} size={112}>{'표시는\n서비스가 붙인다'}</T>
      </At>
      <At x={0.05} y={0.855} ay={1}>
        <T role="heading" at={3.2} reveal="rise" by="line">{'의무: AI 서비스를 제공하는 사업자'}</T>
      </At>
      <At x={0.05} y={0.935} ay={1}>
        <T role="heading" at={6.6} reveal="rise" by="line" weight={700}>{'AI를 도구로 쓴 제작사·개인은 대상 아님'}</T>
      </At>
    </AbsoluteFill>
  );
};
const mix0 = (a: number, c: number, p: number) => a + (c - a) * p;
