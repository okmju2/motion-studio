import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, Burst, Camera, Layer, Ripple, T, ease, useAnim, useBeat, useColor, usePulse, useTrack, useU} from '../../../kit';
import {Plates, RegMark} from '../motif';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
// 매치컷 좌표: align의 마지막과 end의 처음이 같은 자리
const SHEET = {s: 0.5, x: 400, y: -10, r: 4};

const Poster: React.FC<{beat: number; seam?: boolean}> = ({beat, seam}) => {
  const u = useU();
  const col = useColor();
  const flip = ease.enter(clamp((beat - 2) / 0.9));
  const pulse = usePulse(1, 3.4, 2);
  const t = {role: 'display' as const, size: 400, weight: 850, at: seam ? -9 : 0.1, reveal: 'none' as const, align: 'center' as const, leading: 1.15, children: '맞물린다'};
  return (
    <div style={{position: 'absolute', inset: 0, overflow: 'hidden', background: col('bg')}}>
      <div style={{position: 'absolute', inset: 0, background: col('accent'), clipPath: `circle(${flip * 78}% at 50% 50%)`}} />
      <At x={0.5} y={0.5} ax={0.5} ay={0.5}>
        <RegMark r={430} at={seam ? -9 : -0.8} stroke={4} color="ink" c1="accent" c2="accent2" split={seam ? 0 : [[0, 150], [0.9, 170, 'settle'], [2, 0, 'swift']]} spin={3} />
      </At>
      <At x={0.5} y={0.5} ax={0.5} ay={0.5} style={{width: u(1720)}}>
        <div style={{transform: `scale(${1 + (beat > 2 && !seam ? pulse * 0.022 : 0)})`}}>
          <Plates
            x1={seam ? 0 : [[0, 260], [0.9, 210, 'settle'], [2, 0, 'swift']]} y1={seam ? 0 : [[0, 320], [0.9, 290, 'settle'], [2, 0, 'swift']]}
            x2={seam ? 0 : [[0, -260], [0.9, -210, 'settle'], [2, 0, 'swift']]} y2={seam ? 0 : [[0, -320], [0.9, -290, 'settle'], [2, 0, 'swift']]}
            t={t}
          />
        </div>
      </At>
    </div>
  );
};

/** 절정: 세 판이 날아와 한 장으로 맞물리고, 물러나니 인쇄물 한 장이 된다 */
export const Align: React.FC = () => {
  const u = useU();
  const b = useBeat();
  const col = useColor();
  const z = ease.swift(clamp((b - 5) / 2.2));
  const s = 1 - (1 - SHEET.s) * z;
  const shake = b > 2 && b < 3 ? Math.sin((b - 2) * 46) * Math.exp(-(b - 2) * 6) * 16 : 0;
  const slow = useTrack([[2, 1], [5, 1.035, 'settle'], [7.2, 1, 'swift']], 1);
  return (
    <AbsoluteFill style={{background: col('bg'), overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `translate(${u(SHEET.x * z + shake)}px, ${u(SHEET.y * z)}px) rotate(${SHEET.r * z}deg) scale(${s * slow})`, boxShadow: `0 ${u(30 * z)}px ${u(70 * z)}px ${col('line')}`}}>
        <Poster beat={b} />
        <At x={0.5} y={0.5} ax={0.5} ay={0.5}><Ripple at={2} r={900} color="ink" stroke={10} n={3} gap={0.25} dur={1.8} /></At>
        <At x={0.5} y={0.5} ax={0.5} ay={0.5}><Burst at={2} r0={470} r1={900} n={24} color="ink" stroke={9} dur={1.3} /></At>
      </div>
    </AbsoluteFill>
  );
};

/** 여운: 완성된 한 장과 결론 */
export const End: React.FC = () => {
  const u = useU();
  const b = useBeat();
  const col = useColor();
  const rot = useTrack([[0, SHEET.r], [8, SHEET.r - 2.4, 'settle']], SHEET.r);
  const lift = useTrack([[0, SHEET.y], [8, SHEET.y - 22, 'settle']], SHEET.y);
  const line = useAnim(2.2, 1.2, 'move');
  return (
    <AbsoluteFill style={{background: col('bg'), overflow: 'hidden'}}>
      <div style={{position: 'absolute', inset: 0, transform: `translate(${u(SHEET.x)}px, ${u(lift)}px) rotate(${rot}deg) scale(${SHEET.s})`, boxShadow: `0 ${u(30)}px ${u(70)}px ${col('line')}`}}><Poster beat={b + 9} seam /></div>
      <Camera scale={[[0, 1], [7, 1.02, 'settle']]}>
        <Layer depth={1}>
          <At x={0.07} y={0.275}><T role="heading" at={0.2} reveal="rise" color="dim" size={72} weight={700}>{'프롬프트가 아니라'}</T></At>
          <At x={0.064} y={0.385}><T role="display" at={0.8} size={300} weight={850}>{'*공정*'}</T></At>
          <At x={0.068} y={0.735}><div style={{width: u(590), height: u(5), background: col('ink'), transform: `scaleX(${line})`, transformOrigin: '0 50%'}} /></At>
          <At x={0.068} y={0.77}><T role="label" at={2.8} size={40} reveal="spread" by="line" dur={1.4}>{'motion-studio'}</T></At>
        </Layer>
      </Camera>
    </AbsoluteFill>
  );
};
