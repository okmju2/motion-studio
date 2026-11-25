---
name: advanced-motion
description: Design, implement, and diagnose complex Remotion motion graphics where momentum, an articulated fold, a 2.5D camera move, a match cut, or tightly synchronized type and sound must read clearly.
---

# Advanced Motion

이 스킬은 핵심 동작이 설득력이 없거나, 이징·회전축·카메라·시선 인계를 기존 모션 키트만으로 어떻게 구성할지 결정해야 할 때 사용한다. 우선 화면에서 겪는 문제 하나를 고르고 [기법과 구현](references/techniques.md)에서 해당 항목만 읽는다.

| 보이는 증상 | 먼저 적용할 기법 |
| --- | --- |
| 중간 키프레임마다 멈췄다 다시 움직인다 | 속도 연속성, 경로와 시간 분리 |
| 종이, 관절, 뚜껑이 찌그러지거나 미끄러진다 | 로컬 회전축, 고정 면과 움직이는 면 분리 |
| 오브젝트가 가볍고 화면이 뜬다 | 준비 동작, 충격점, 뒤따라 정착하는 부위 |
| 카메라 전환에서 시선을 잃는다 | 화면 좌표·진행 방향 인계, 시차 |
| 글자와 소리가 동작과 따로 논다 | 사건 프레임과 완전히 읽히는 구간 분리 |

타이밍 비교나 마감 순서가 문제라면 프로젝트 루트의 `workflow/practitioner-methods.md`도 참고한다.

데이터 모션, 조판, 합성 또는 납품 조건이 함께 걸린 장면은 `workflow/motion-knowledge/README.md`에서 해당 절을 찾는다.

## 구현 전과 후

1. 비트시트 또는 수정 노트에 관찰한 문제, 움직일 부위, 고정할 기준, 결정 프레임을 적는다. 복잡한 동작은 **준비 / 결정 직전 / 결정 / 정착**을 먼저 잡는다.
2. `engine/src/kit`의 실제 API와 해당 프로젝트의 fps와 BPM을 확인한다. `useTrack`으로 해결하기 어려운 연속 경로, 관절 또는 힌지만 프로젝트 내부에 구현한다. 임의의 재생 시계 대신 요청된 렌더 프레임에서 상태를 계산한다.
3. 결정 직전·직후와 경계 프레임을 `verify --strip` 또는 실제 MP4 프레임으로 비교한다. 먼저 무음으로 의도한 행동이 읽히는지 본다. 이후 카피 가독 구간과 소리를 확인한다.
4. 경계가 튀면 속도와 앵커를 먼저 고친다. 접힘이 어색하면 축과 면 순서를 먼저 고친다. 최종 검수는 프로젝트의 공통 품질 기준을 적용한다.
