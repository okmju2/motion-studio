import React, {createContext, useContext} from 'react';
import {AbsoluteFill} from 'remotion';
import {noise2D} from '@remotion/noise';
import {useBeat, useTrack, useTimeline, useU, type Track} from './time';

const Cam = createContext({x: 0, y: 0, s: 1, r: 0});
/** 장면 전체 카메라. x,y는 1080 기준 px, 트랙은 비트 키프레임. drift는 손맛 나는 미세 흔들림(0~1). */
export const Camera: React.FC<{x?: Track | number; y?: Track | number; scale?: Track | number; rotate?: Track | number; drift?: number; children: React.ReactNode}> = ({x, y, scale, rotate, drift = 0.35, children}) => {
  const u = useU();
  const b = useBeat();
  const {analysis} = useTimeline();
  const d = analysis ? 0 : drift;
  const v = {
    x: u(useTrack(x, 0) + noise2D('cx', b * 0.09, 0) * 14 * d),
    y: u(useTrack(y, 0) + noise2D('cy', 0, b * 0.09) * 10 * d),
    s: useTrack(scale, 1),
    r: useTrack(rotate, 0) + noise2D('cr', b * 0.06, 9) * 0.25 * d,
  };
  return <Cam.Provider value={v}><AbsoluteFill style={{overflow: 'hidden'}}>{children}</AbsoluteFill></Cam.Provider>;
};
/** depth: 0=고정(UI), 0.3=원경, 1=피사체, 1.6=근경. 깊이 차가 공간감을 만든다. */
export const Layer: React.FC<{depth?: number; blur?: number; opacity?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({depth = 1, blur, opacity, style, children}) => {
  const c = useContext(Cam);
  return (
    <AbsoluteFill style={{transform: `scale(${1 + (c.s - 1) * depth}) rotate(${c.r * depth}deg) translate(${-c.x * depth}px, ${-c.y * depth}px)`, filter: blur ? `blur(${blur}px)` : undefined, opacity, ...style}}>
      {children}
    </AbsoluteFill>
  );
};
/** 3D 기울임 */
export const Tilt: React.FC<{rx?: Track | number; ry?: Track | number; rz?: Track | number; z?: Track | number; persp?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({rx, ry, rz, z, persp = 1800, style, children}) => {
  const u = useU();
  const X = useTrack(rx, 0);
  const Y = useTrack(ry, 0);
  const Z = useTrack(rz, 0);
  const D = useTrack(z, 0);
  return <div style={{transform: `perspective(${u(persp)}px) translateZ(${u(D)}px) rotateX(${X}deg) rotateY(${Y}deg) rotateZ(${Z}deg)`, ...style}}>{children}</div>;
};
/** 절대 배치. x,y는 화면 비율(0~1), ax,ay는 자기 자신의 기준점(0~1) */
export const At: React.FC<{x: number; y: number; ax?: number; ay?: number; style?: React.CSSProperties; children: React.ReactNode}> = ({x, y, ax = 0, ay = 0, style, children}) => (
  <div style={{position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, transform: `translate(${-ax * 100}%, ${-ay * 100}%)`, ...style}}>{children}</div>
);
/** 위치·크기·회전·투명도 키프레임을 한 번에. 도형/그룹 이동용 */
export const Move: React.FC<{x?: Track | number; y?: Track | number; scale?: Track | number; rotate?: Track | number; opacity?: Track | number; origin?: string; style?: React.CSSProperties; children?: React.ReactNode}> = ({x, y, scale, rotate, opacity, origin, style, children}) => {
  const u = useU();
  const X = useTrack(x, 0);
  const Y = useTrack(y, 0);
  const S = useTrack(scale, 1);
  const R = useTrack(rotate, 0);
  const O = useTrack(opacity, 1);
  return <div style={{transform: `translate(${u(X)}px, ${u(Y)}px) rotate(${R}deg) scale(${S})`, transformOrigin: origin, opacity: O, ...style}}>{children}</div>;
};
