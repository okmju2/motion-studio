import {ease} from '../../kit';
import {clamp} from './motif';

// box → end 사이에서 사진을 overlay가 넘겨받는 구간. box·end·overlay가 같은 값을 쓴다
// 전역 프레임: end 시작(23비트) = 370, 전환 끝 = 386
export const SEAM = {
  startF: 370,
  endF: 386,
  photoStartF: 80, // photo 장면 시작 프레임(5비트)
  lineStartF: 161, // line 장면 시작 프레임(10비트)
  boxStartF: 257, // box 장면 시작 프레임(16비트)
  from: {cx: 540, cy: 1200, k: 0.796, rot: 0},
  to: {cx: 480, cy: 1080, k: 0.435, rot: -4},
};
/** 자기 사진을 숨겨야 하는 프레임인가 (f는 그 장면의 프레임) */
export const seamOn = (f: number, scene: 'box' | 'end') => (scene === 'box' ? f + SEAM.boxStartF >= SEAM.startF : f + SEAM.startF < SEAM.endF);
/** line 끝 → box 처음에 사진 창이 올라오는 진행(F = 전역 프레임). 두 장면이 같은 값을 쓴다 */
export const winOpen = (F: number) => ease.enter(clamp((F - 254) / 16));
// photo → line: 두 장면이 상처(750,600)를 중심으로 같은 배율로 커진다. 배율이 지수라 속도가 고르게 느껴진다
/** 가속·감속이 완만한 이동(큰 면이 한 프레임에 몰려 바뀌지 않게) */
export const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const DIVE = {x: 750, y: 600, r0: 135.1, r1: 720, dur: 1.16};
export const diveK = (b: number) => Math.exp(Math.log(DIVE.r1 / DIVE.r0) * (0.2 * clamp(b / DIVE.dur) + 0.8 * smooth(b / DIVE.dur)));
/** photo에서 사진이 멈춘 자리 */
export const PHOTO_REST = {cx: 640, cy: 640, k: 0.759, rot: 5};
/** push(23–24비트) 동안의 화면: q = 엔진이 장면을 미는 진행, edge = 크림 면 윗선의 화면 y(고른 속도) */
export const pushAt = (f: number) => {
  const t = clamp(f / (SEAM.endF - SEAM.startF));
  const q = ease.swift(t);
  return {q, top: 1920 * (1 - q), edge: 1920 * (1 - t)};
};
/** 창이 아래에서 올라오는 거리(px) */
export const WIN_RISE = 1240;
