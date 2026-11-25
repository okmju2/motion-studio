import React from 'react';
import {AbsoluteFill} from 'remotion';
import {At, Camera, Draw, Grid, Layer, Move, Panel, T, ease, useAnim, useBeat, useColor, usePulse, useTrack, useU} from '../../../kit';
import {RegMark} from '../motif';

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const Bg: React.FC<{c: string; children: React.ReactNode}> = ({c, children}) => {
  const col = useColor();
  return <AbsoluteFill style={{background: col(c)}}>{children}</AbsoluteFill>;
};

/** 1 기획: 헤매던 선이 목적지를 찾는다 */
export const Plan: React.FC = () => (
  <Bg c="bg">
    <Camera scale={[[0, 1.06], [4.8, 1, 'settle']]} x={[[0, -50], [4.8, 24, 'settle']]}>
      <Layer depth={0.9}>
        <At x={0.0} y={0.06}><Draw d="M -60 250 C 180 60 330 430 560 260 S 760 -40 900 180 S 1010 520 1240 330 S 1560 120 1800 150" vb={[1920, 620]} w={1920} at={0.3} dur={2.3} stroke={9} color="accent" e="move" dot /></At>
      </Layer>
      <Layer depth={1.2}>
        <At x={0.085} y={0.9} ay={1}><T role="display" at={0.36} size={360} weight={850}>{'기획'}</T></At>
        <At x={0.92} y={0.86} ax={1} ay={1}><T role="heading" at={1} reveal="rise" align="right" size={84}>{'무엇이\n변하는가'}</T></At>
      </Layer>
      <Layer depth={1.5}><At x={0.9365} y={0.199} ax={0.5} ay={0.5}><RegMark r={58} at={2.1} stroke={6} split={[[2.1, 40], [3.2, 0, 'enter']]} /></At></Layer>
    </Camera>
  </Bg>
);

/** 2 디자인: 70·22·8 색면이 판을 나눈다 */
export const Look: React.FC = () => {
  const u = useU();
  const col = useColor();
  const fill = useAnim(2.85, 1.1, 'move'); // 먹색 판이 화면을 덮어 다음 장면의 바탕이 된다
  return (
    <Bg c="surface">
      <Camera scale={[[0, 1], [4, 1.03, 'settle']]} x={[[0, 30], [4, -14, 'settle']]}>
        <Layer depth={0.6}><Grid cols={12} rows={7} at={-0.4} dur={1.4} opacity={0.75} /></Layer>
        <Layer depth={1}>
          <At x={0.5833} y={-0.03}><Panel at={0.3} dur={1.1} from="top" bg="accent2" style={{width: u(480), height: u(1145)}} /></At>
          <At x={0.8333} y={-0.03}><Panel at={0.52} dur={1.1} from="bottom" bg="accent" style={{width: u(172), height: u(1145)}} /></At>
          <At x={0.9229} y={-0.03}><Panel at={0.7} dur={1.1} from="top" bg="ink" style={{width: u(220), height: u(1145)}} /></At>
        </Layer>
        <Layer depth={1.15}>
          <At x={0.085} y={0.11}><T role="display" at={0.35} size={300} weight={850}>{'디자인'}</T></At>
          <At x={0.088} y={0.88} ay={1}><T role="heading" at={0.9} reveal="rise" size={84}>{'시선은\n한 곳으로'}</T></At>
        </Layer>
        <div style={{position: 'absolute', right: 0, top: 0, bottom: 0, width: '100%', background: col('ink'), transform: `scaleX(${fill})`, transformOrigin: '100% 50%'}} />
      </Camera>
    </Bg>
  );
};

/** 3 움직임: 감속 곡선을 따라 원이 잔상을 남긴다 */
export const Motion: React.FC = () => {
  const u = useU();
  const b = useBeat();
  const col = useColor();
  const pos = (t: number) => ease.enter(clamp(t));
  const prog = (b - 0.1) / 2.6;
  return (
    <Bg c="ink">
      <Camera scale={[[0, 1.06], [5, 1, 'settle']]}>
        <Layer depth={1}>
          {Array.from({length: 14}, (_, i) => {
            const t = i / 13;
            const on = prog >= t * 0.8;
            const x = 150 + 1480 * pos(t);
            return <div key={i} style={{position: 'absolute', left: u(x - 105), top: u(220), width: u(210), height: u(210), borderRadius: '50%', boxSizing: 'border-box', border: `${u(5)}px solid ${col('accent')}`, opacity: on ? 0.95 * clamp((prog - t * 0.8) * 8) : 0}} />;
          })}
          <div style={{position: 'absolute', left: u(150 + 1480 * pos(prog / 0.8) - 105), top: u(220), width: u(210), height: u(210), borderRadius: '50%', background: col('accent')}} />
        </Layer>
        <Layer depth={1.15}>
          <At x={0.085} y={0.9} ay={1}><T role="display" at={0.05} size={330} weight={850} color="bg" reveal="weight">{'움직임'}</T></At>
          <At x={0.92} y={0.86} ax={1} ay={1}><T role="heading" at={0.6} reveal="rise" color="bg" align="right" size={84}>{'겹치고\n무게를 싣고'}</T></At>
        </Layer>
      </Camera>
    </Bg>
  );
};

/** 4 소리: 박자에 맞춰 세로판이 튄다 */
export const Sound: React.FC = () => {
  const u = useU();
  const b = useBeat();
  const col = useColor();
  const hit = usePulse(1, 2.6);
  const N = 22;
  const grow = useAnim(0.1, 1, 'enter');
  const fill = useAnim(2.9, 1.0, 'move'); // 막대가 화면을 채워 다음 장면의 종이가 된다
  return (
    <Bg c="accent2">
      <Camera scale={[[0, 1], [4, 1.03, 'settle']]}>
        <Layer depth={1}>
          <div style={{position: 'absolute', left: u(-40), right: u(-40), bottom: 0, height: u(1080), display: 'flex', alignItems: 'flex-end', gap: u(14 * (1 - fill))}}>
            {Array.from({length: N}, (_, i) => {
              const w = Math.abs(Math.sin(i * 1.31 + 0.6)) * 0.55 + Math.abs(Math.sin(i * 0.47 + b * 0.9)) * 0.45;
              return <div key={i} style={{flex: 1, height: `${(7 + 48 * w * (0.4 + 0.6 * hit)) * grow * (1 - fill) + 104 * fill}%`, marginRight: u(-4 * fill), background: col('bg')}} />;
            })}
          </div>
        </Layer>
        <Layer depth={1.1}>
          <At x={0.915} y={0.12} ax={1}><T role="display" at={0.4} out={2.9} size={330} weight={850} color="bg" align="right" stagger={0.1}>{'소리'}</T></At>
          <At x={0.085} y={0.17}><T role="heading" at={0.8} out={2.9} reveal="rise" color="bg" size={84}>{'박자 위에\n정확히'}</T></At>
        </Layer>
      </Camera>
    </Bg>
  );
};

/** 5 검수: 조준 틀이 좁혀지고, 소리와 움직임이 멎는다 */
export const Check: React.FC = () => {
  const u = useU();
  const col = useColor();
  const k = useTrack([[0, 1], [1.4, 0.06, 'enter'], [4, 0, 'settle']], 1);
  const w = 1040 + 820 * k;
  const h = 560 + 420 * k;
  const L = 110;
  const c: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  return (
    <Bg c="bg">
      <Camera scale={[[0, 1.1], [1.6, 1, 'enter'], [4, 0.985, 'settle']]}>
        <Layer depth={0.7}>
          <At x={0.5} y={0.5} ax={0.5} ay={0.5}><RegMark r={300} at={-0.5} stroke={3} color="line" c1="accent" c2="accent2" split={[[0.3, 90], [1.5, 34, 'enter'], [4, 26, 'settle']]} spin={6} /></At>
        </Layer>
        <Layer depth={1}>
          {c.map(([sx, sy], i) => (
            <Move key={i} style={{position: 'absolute', left: '50%', top: '50%'}}>
              <div style={{position: 'absolute', left: u((sx * w) / 2 - (sx > 0 ? L : 0)), top: u((sy * h) / 2 - (sy > 0 ? 10 : 0)), width: u(L), height: u(10), background: col('ink')}} />
              <div style={{position: 'absolute', left: u((sx * w) / 2 - (sx > 0 ? 10 : 0)), top: u((sy * h) / 2 - (sy > 0 ? L : 0)), width: u(10), height: u(L), background: col('ink')}} />
            </Move>
          ))}
          <At x={0.5} y={0.45} ax={0.5} ay={0.5}><T role="display" at={0.25} size={300} weight={850} align="center" out={3.45} outDur={0.5}>{'검수'}</T></At>
          <At x={0.5} y={0.675} ax={0.5} ay={0.5}><T role="heading" at={0.8} reveal="rise" align="center" size={76} out={3.45} outDur={0.5}>{'어긋나면 *다시*'}</T></At>
        </Layer>
      </Camera>
    </Bg>
  );
};
