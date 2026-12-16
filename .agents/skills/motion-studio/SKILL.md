---
name: motion-studio
description: Create or revise a motion graphics video, animated title, short explainer, intro, or product demo using this project's Remotion engine. 영상·쇼츠·인트로·타이포 모션 제작 및 수정에 사용한다.
---

# Motion Studio for Codex

현재 Codex 세션이 제작을 담당한다. Claude Code 호출이나 Claude 모델 인증은 필요 없다.

1. 프로젝트 루트의 `.claude/skills/motion-studio-orchestrator/SKILL.md`에서 요청에 해당하는 제작 단계를 확인한다. 그 파일의 Claude 역할명은 산출물과 책임을 설명한다. Codex에서는 각 단계를 직접 수행한다.
2. 기획에는 `.claude/skills/motion-direction/SKILL.md`, 룩에는 `.claude/skills/visual-style/SKILL.md`, 구현에는 `.claude/skills/engine-api/SKILL.md`와 `.claude/skills/motion-craft/SKILL.md`, 장면 이음새에는 `.claude/skills/motion-joints/SKILL.md`를 사용한다. 입체·그림자·물리·재질이 필요한 장면은 `.claude/skills/blender-3d/SKILL.md`(Blender 헤드리스 3D 샷)와 같은 폴더의 `blender-modeling`(모형)·`blender-look`(카메라·조명)·`blender-reference`(참고 이미지 맞추기)를 사용한다. 사운드 작업 시 `.claude/agents/sound-designer.md`의 편성·싱크 기준을 참고한다.
3. 풀 제작에서는 창작 방향을 먼저 정하고 실제 장면과 오디오를 만든다. 검수할 때는 `workflow/quality.md`와 `.claude/skills/critique-rubric/SKILL.md`를 적용한다. 렌더 프레임과 오디오 측정값을 근거로 판단하고, 자체 검수 여부를 적는다.
4. 자동 검수 실패를 해결한 뒤 최종 MP4를 렌더하고 파일 길이, 해상도, 오디오 포함 여부를 확인한다. 실제 검증 범위와 남은 약점을 함께 보고한다.
