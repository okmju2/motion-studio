import {defineTheme} from '../../kit';

// 인쇄 교정지: 종이 + 먹 + 주홍 별색 + 청색 별색
export const theme = defineTheme({
  name: 'proof-sheet',
  color: {bg: '#EDE7DA', bg2: '#DFD7C6', ink: '#17150F', dim: '#5C5649', accent: '#E23D22', accent2: '#2148C7', line: '#BDB49F', surface: '#F7F3EA'},
  grain: 0.07,
  vignette: 0.12,
});
