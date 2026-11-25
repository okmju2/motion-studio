import {defineTheme} from '../../kit';

// 과일 상자 라벨(석판 별색 인쇄): 남청 바탕 + 종이 크림 + 별색 노랑, 사과는 빨강 4단 면분할
// 노랑(accent)은 1·박스·이름표 전용이다. 사과 하이라이트·폴더·커서에 쓰지 않는다.
export const theme = defineTheme({
  name: 'crate-label',
  color: {
    bg: '#13263A', // 남청 바탕(hook·box), 크림 바탕 위의 글자
    bg2: '#1E3852', // 폴더 뒷판, 남청 위의 한 단 밝은 면
    ink: '#F6EBD2', // 크림. 어두운 면 위의 글자 = 종이 바탕(photo·end)
    dim: '#B9B39F', // 어두운 면 위의 보조
    accent: '#FFC93C', // 1 · 박스 · 이름표
    accent2: '#EBCB8B', // 상처(껍질이 비어 드러난 자리). accent보다 흐리다
    line: '#3A506A', // 남청 위의 가는 선
    surface: '#F6EBD2', // 사진 테두리·종이
    paper2: '#E6D6B4', // 종이 위의 그림자 면
    skin: '#C23327', // 사과 기본 면
    skinLit: '#DE5138', // 사과 밝은 면
    gloss: '#F0785A', // 사과 하이라이트(흰색 금지)
    skinDeep: '#8E1B22', // 사과 그늘 면, 뒷줄 사과 기본 면
    wine: '#551520', // line 장면 바탕, 뒷줄 사과 그늘 면
    stem: '#2E1A14',
    stemLit: '#8A5A34',
  },
  type: {
    display: {size: 212, weight: 850, tracking: -0.035, leading: 1.06},
    title: {size: 132, weight: 800, tracking: -0.03, leading: 1.06},
    heading: {size: 96, weight: 750, tracking: -0.025, leading: 1.08},
    body: {size: 72, weight: 650, tracking: -0.02, leading: 1.25},
    label: {size: 52, weight: 650, tracking: 0, leading: 1.25},
  },
  grain: 0.08,
  vignette: 0.1,
});
