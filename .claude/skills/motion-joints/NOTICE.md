# 출처

이 스킬과 `visual-style`의 'AI 티 점검', `critique-rubric`의 추가 항목은 아래 세 저장소의 생각을 골라 이 하네스에 맞게 다시 쓴 것이다. 원문·코드·예제 영상은 가져오지 않았다.

| 저장소 | 커밋 | 라이선스 | 참고한 문서 |
| --- | --- | --- | --- |
| https://github.com/Tejashmakwana/motionmaxxing | `8c8ec0f` | Apache-2.0 | references/motion · transitions · slop · judgment · type |
| https://github.com/Vincentwei1021/video-shotcraft | `16e66b0` | Apache-2.0 | references/aesthetic-rules, shots/transition · rhythm · typography 일부 |
| https://github.com/echris6/motion-video-kit | `e4b1c00` | MIT, Copyright (c) 2026 echris6 | business-motion-film/references/motion-grammar · quality-bar · gauntlet · critic-prompts |

## 바꾸거나 빼고 가져온 것

- **등장 속도**: motionmaxxing의 측정값(이동 12프레임)을 그대로 넣지 않았다. 우리 키트를 재 보니 글자 하나가 6–8프레임이라 이미 더 빨랐다. 긴 문장에 대한 규칙만 남겼다.
- **빠르게 대 느리게**: motionmaxxing은 빠른 등장을, shotcraft는 느린 첫 판을 권한다. "등장은 빠르게, 머무름은 길게"로 합쳤다.
- **화면 이름표 금지**(motionmaxxing): 홍보 영상 기준이다. 우리 설명 영상은 단계 이름이 내용이라 금지하지 않고 '내용이 없는 이름표'만 뺀다.
- **0.6초 넘는 정지 금지**(motion-video-kit): 읽을 시간이 필요한 한글 설명 영상에는 맞지 않아 넣지 않았다. 우리 `stall`·`rests` 검사를 그대로 쓴다.
- 홍보·광고 전용 내용(행동 유도 문구, 화면 녹화, 로고 마무리, 가짜 화면 만들기)은 뺐다.
- 검사 도구 `engine/scripts/joints.mjs`와 `msmodel.py`의 `view_of`·`view_path`는 새로 썼다.
