import {Easing} from 'remotion';
const bz = Easing.bezier;
/** 이징 이름은 '용도'다. 등장=enter/settle, 퇴장=exit, 이동=move/swift, 강조=overshoot */
export const ease = {
  enter: bz(0.16, 1, 0.3, 1), // 빠르게 들어와 오래 감속 (기본 등장)
  settle: bz(0.22, 1, 0.36, 1), // 조금 부드러운 등장 (본문·보조)
  exit: bz(0.7, 0, 0.84, 0), // 가속하며 퇴장
  move: bz(0.76, 0, 0.24, 1), // 화면 안 이동·카메라
  swift: bz(0.87, 0, 0.13, 1), // 극적인 카메라·전환
  overshoot: bz(0.34, 1.4, 0.64, 1), // 강조 1회용. 남용 금지
  anticipate: bz(0.5, -0.4, 0.2, 1), // 살짝 뒤로 뺐다가 출발
  linear: (t: number) => t, // 앰비언트 전용 (회전·흐름)
} as const;
export type EaseName = keyof typeof ease;
