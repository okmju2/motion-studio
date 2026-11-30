import {defineTheme} from '../../kit';

// 볼드 컬러 블록: 크림 바탕 + 먹 + 주홍·청·노랑 원색 면. accent는 글자 대비(≥3)를 위해 3D 주홍(#FF4D2E)보다 한 단계 어둡게
export const theme = defineTheme({
  name: 'blender-demo',
  color: {bg: '#F4EFE6', bg2: '#E8E0D2', ink: '#141414', dim: '#5E5A52', accent: '#E83A1C', accent2: '#2B59FF', line: '#CFC6B6', surface: '#FFFFFF'},
  grain: 0.04,
  vignette: 0.06,
});
