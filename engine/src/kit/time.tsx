import React, {createContext, useContext} from 'react';
import {useCurrentFrame, useVideoConfig, interpolate} from 'remotion';
import {ease, type EaseName} from './ease';

export type TransitionType = 'cut' | 'iris' | 'push' | 'wipe' | 'shutter' | 'zoom' | 'fade' | 'whip' | 'slats';
export type Transition = {type: TransitionType; beats?: number; dir?: 'left' | 'right' | 'up' | 'down'; x?: number; y?: number; color?: string;
  /** iris에서 나가는 장면이 커지는 정도(기본 0.07). 앞뒤 장면의 그림을 이어 붙일 때 0 */
  zoom?: number;
  /** slats의 띠 개수(기본 6) */
  n?: number};
export type SceneSpec = {
  id: string;
  beats: number;
  /** 이 장면이 '들어올 때'의 전환. beats 동안 앞 장면과 겹친다. */
  in?: Transition;
  /** 검수기가 레이아웃을 재는 시점(장면 내 비트). 글자가 자리 잡은 순간이어야 한다. */
  hold?: number[];
  /** 의도한 순간 변화(타자·타격)의 장면 내 비트. 검수기의 '튐' 판정에서 제외된다 */
  hits?: number[];
  /** 0~1. 음악 레이어 양과 움직임 밀도의 기준 */
  energy?: number;
  /** 사건 격자: [[장면 내 비트, "동사"], …]. 구도가 바뀌는 순간. 간격 2비트 이하(check), 렌더에서 보였는지(verify) */
  events?: [number, string][];
  /** 이유 있는 쉼: [[시작 비트, 끝 비트, "독해"|"긴장"|"여운"], …]. 4비트 이하 */
  rests?: [number, number, string][];
};
export type Timeline = {
  id: string; title: string; fps: number; width: number; height: number; bpm: number;
  safe?: {x: number; y: number};
  /** 플랫폼 UI가 덮는 자리: 'shorts' 또는 [x0, y0, x1, y1] 비율 사각형들. 글자가 닿으면 verify FAIL(ui-overlap) */
  ui?: 'shorts' | [number, number, number, number][];
  scenes: SceneSpec[];
  music?: {style: string; root: string; mode: string; progression: number[]; gain?: number; file?: string; /** 음악을 끄는 전역 비트 구간 */ mutes?: number[][]} | null;
  /** 목표 음량(LUFS). 이보다 크면 낮춘다 */
  lufs?: number;
  narration?: {file: string; gain?: number} | null;
  sfx?: {scene: string; beat: number; type: string; gain?: number; pan?: number}[];
};
export const totalBeats = (t: Timeline) => t.scenes.reduce((a, s) => a + s.beats, 0);
export const b2f = (beats: number, t: {bpm: number; fps: number}) => Math.round((beats * 60 * t.fps) / t.bpm);
export const sceneStart = (t: Timeline, i: number) => t.scenes.slice(0, i).reduce((a, s) => a + s.beats, 0);

const clamp = (n: number) => Math.min(1, Math.max(0, n));
type Ctx = {t: Timeline; beats: number; analysis: boolean; scene?: string};
const C = createContext<Ctx>(null as never);
export const TimeProvider: React.FC<Ctx & {children: React.ReactNode}> = ({children, ...v}) => <C.Provider value={v}>{children}</C.Provider>;
export const useTimeline = () => useContext(C);

/** 장면 시작을 0으로 하는 현재 비트(소수). 모든 모션 타이밍의 기준. */
export const useBeat = () => {
  const f = useCurrentFrame();
  const {t} = useContext(C);
  return (f * t.bpm) / (60 * t.fps);
};
export const useSceneBeats = () => useContext(C).beats;
/** 현재 장면의 사건 격자(timeline events) 비트 목록. 장면 코드가 비트시트와 같은 박에 움직이게 할 때 */
export const useEventBeats = () => { const {t, scene} = useContext(C); return (t.scenes.find((s) => s.id === scene)?.events ?? []).map((e) => e[0]).sort((a, b) => a - b); };
/**
 * 사건 계단: beats(기본 = 이 장면의 events)마다 한 단계씩 넘어간다.
 * i = 지금까지 시작된 사건 수 - 1(-1이면 아직 없음), p = 그 사건의 진행(0→1, dur 비트, 이징 e).
 * pose[i]에서 pose[i+1]로 넘어가는 식으로 '사건마다 자세가 바뀌는' 안무를 만든다(회전·맥동만으로 버티지 않게).
 */
export const useSteps = (beats?: number[], dur = 0.6, e: EaseName = 'enter') => {
  const b = useBeat(); const ev = useEventBeats(); const list = beats ?? ev;
  let i = -1; for (let k = 0; k < list.length; k++) if (b >= list[k]) i = k;
  const p = i < 0 ? 0 : ease[e](clamp((b - list[i]) / Math.max(dur, 1e-4)));
  /** 자세 배열에서 현재 값: lerp(pose[i], pose[i+1], p). pose 길이 = 사건 수 + 1 (0번 = 첫 사건 전) */
  const pick = (pose: number[]) => { const c = (k: number) => pose[Math.min(pose.length - 1, Math.max(0, k))]; return i < 0 ? c(0) : c(i) + (c(i + 1) - c(i)) * p; };
  return {i, p, pick};
};
/** 1080 짧은 변 기준 단위. px 대신 u(24)처럼 쓴다. 세로·가로 모두 대응. */
export const useU = () => {
  const {width, height} = useVideoConfig();
  const k = Math.min(width, height) / 1080;
  return (n: number) => n * k;
};
/** at 비트에 시작해 dur 비트 동안 0→1 */
export const useAnim = (at: number, dur = 1, e: EaseName = 'enter') => {
  const b = useBeat();
  return ease[e](clamp((b - at) / Math.max(dur, 1e-4)));
};
/** 들어왔다 나가는 값: 0→1→0 */
export const useInOut = (at: number, out: number, din = 1, dout = 0.75, e: EaseName = 'enter', x: EaseName = 'exit') => {
  const b = useBeat();
  return ease[e](clamp((b - at) / din)) * (1 - ease[x](clamp((b - out) / dout)));
};
/** 키프레임 트랙: [[비트, 값, (이 키프레임으로 올 때의)이징?], ...] */
export type Track = [number, number, EaseName?][];
export const useTrack = (track: Track | number | undefined, fallback = 0) => {
  const b = useBeat();
  if (track === undefined) return fallback;
  if (typeof track === 'number') return track;
  if (b <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    if (b <= track[i][0]) {
      const [b0, v0] = track[i - 1];
      const [b1, v1, e] = track[i];
      return interpolate(ease[e ?? 'move']((b - b0) / (b1 - b0)), [0, 1], [v0, v1]);
    }
  }
  return track[track.length - 1][1];
};
/** 비트에 맞춘 감쇠 펄스(빠르게 1까지 올랐다가 감쇠). 킥에 맞춰 무언가를 '칠' 때. every=몇 비트마다 */
export const usePulse = (every = 1, decay = 4, offset = 0) => {
  const b = useBeat() - offset;
  if (b < 0) return 0;
  const ph = (b / every) % 1;
  return Math.min(1, ph / 0.14) * Math.exp(-decay * Math.max(0, ph - 0.14));
};
