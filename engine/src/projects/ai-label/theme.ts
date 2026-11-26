import {defineTheme} from '../../kit';

// 편집실 라이트박스 + 필름 베이스 + 붉은 검수 스티커. accent(붉은색)는 'AI 표시' 전용이다
export const theme = defineTheme({
  name: 'lightbox-label',
  color: {
    bg: '#EFE9DD', // 라이트박스
    bg2: '#17130F', // 필름 베이스, deep 바탕
    ink: '#1A1612',
    dim: '#5E554A',
    accent: '#C8321F', // 표시
    accentInk: '#A82816', // 작은 붉은 글자(대비 4.5)
    accent2: '#E7B75A', // 프레임 그림의 빛
    line: '#B9AE9C',
    surface: '#F7F3EA',
    paper: '#F3EEE4', // 어두운 면 위 글자
    paperDim: '#B8AFA2',
    frameIn: '#2B241D',
    rail: '#2A231C', // 어두운 바탕 위 필름 띠
    sky: '#9DB0B2',
    hill: '#4C5A50',
  },
  type: {
    display: {size: 150, weight: 800, tracking: -0.035, leading: 1.08},
    title: {size: 64, weight: 750, tracking: -0.025, leading: 1.15},
    heading: {size: 46, weight: 600, tracking: -0.02, leading: 1.3},
    body: {size: 40, weight: 550, tracking: -0.015, leading: 1.35},
    label: {size: 30, weight: 560, tracking: 0, leading: 1.3},
  },
  grain: 0.06,
  vignette: 0.12,
});
