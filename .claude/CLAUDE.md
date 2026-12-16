# motion-studio Harness

한 줄 요청을 **검수를 통과한 고품질 모션그래픽 MP4**로 만드는 Claude Code 하네스입니다. 영상은 생성형 모델이 아니라 코드(Remotion)로 렌더링하므로 한글이 깨지지 않고, 1프레임 단위로 고칠 수 있고, 크레딧이 들지 않습니다.

## 왜 품질이 달라지는가

평범한 프롬프트는 기획·디자인·애니메이션·검수를 한 번에 시키고 결과를 보지 않은 채 끝낸다. 이 하네스는 여섯 가지를 강제한다.

0. **제작 프롬프트가 먼저다.** 한 줄 요청을 목표·조건·톤·위험·성공 조건이 담긴 `artifacts/<id>/00-prompt.md`로 바꾼 뒤 기획한다(`workflow/production-prompt.md`).
1. **기획이 먼저다.** 비트시트 없이 장면 코드를 쓰지 않는다.
2. **전체를 만들기 전에 본다.** 대표 화면 3장과 핵심 동작 하나를 먼저 비평받는다(`02-early-check.md`).
3. **맨땅에서 코딩하지 않는다.** 검증된 모션 키트(`engine/src/kit`)로 조립한다.
4. **기계가 먼저 잡는다.** 겹침·안전영역·대비·가독시간·정지화면·튐·깜빡임을 자동 측정하고, FAIL이거나 초안·오래된 Blender 클립이면 렌더가 막힌다.
5. **눈으로 본 것만 채점한다.** 비평가는 실제 프레임을 보고, 코드와 제작 의도는 보지 않는다.

## 주요 위치

- 에이전트 `.claude/agents/` · 스킬 `.claude/skills/`
- 렌더 엔진 `engine/` (장면 코드는 `engine/src/projects/<id>/`)
- 기획·검수 기록 `artifacts/<id>/`
- 완성 영상 `결과물/<id>/<id>.mp4` (작업 파일 `engine/out/<id>/`와 분리)
- 3D 샷: Blender 5.3 헤드리스. 도우미 `engine/blender/mskit.py`, 실행기 `engine/scripts/blender.mjs`, 샷 스크립트 `engine/src/projects/<id>/blender/*.py`, 합성 `<BlenderShot>`. 절차는 `blender-3d` 스킬, 모형은 `blender-modeling`, 카메라·조명은 `blender-look`, 참고 이미지 맞추기는 `blender-reference`(도우미 `engine/blender/msmodel.py`)

- 장면 이음새: `motion-joints` 스킬과 `engine/scripts/joints.mjs`(첫 프레임과 장면 경계 검사)

## 자연어 라우팅

아래와 같은 **영상·모션그래픽 제작 또는 수정 요청**이면 `motion-studio-orchestrator` 스킬을 먼저 사용한다.

- "우리 앱 소개 영상 만들어줘" / "30초 쇼츠로 만들어줘" / "인트로 만들어줘"
- "이 데이터를 모션그래픽으로" / "타이포 영상" / "설명 영상"
- "2번 장면 더 빠르게" / "색을 바꿔줘" / "음악이 밋밋해"

실사·캐릭터 연기가 핵심인 영상은 이 하네스의 범위가 아니다. `higgs-*` 스킬(힉스필드 커넥터, 크레딧 사용)을 안내한다.

## 실행 환경

Claude Code에서는 현재 Claude 세션이 제작과 납품을 책임진다. 아래 Claude 에이전트와 프로젝트 스킬을 사용하고 Codex에 작업을 넘기지 않는다. 원격 모델 호출이 필요한 경우 현재 Claude Code 인증을 사용한다. 두 환경의 공통 영상 품질 기준은 `workflow/quality.md`에 있다.

## 팀 구성

| Agent | 맡는 일 |
| --- | --- |
| `creative-director` | 핵심 메시지, 콘셉트 3안과 선택, 카피, 비트시트 |
| `art-director` | 색·글자·구도·시각 모티프, theme.ts, 장면별 화면 설계 |
| `motion-designer` | 장면 구현, 안무, 전환 |
| `sound-designer` | 음악 편성, 효과음 싱크 |
| `motion-critic` | 실제 프레임 채점 (코드와 격리) |

## 핵심 규칙

- **비평가에게 코드·제작 의도를 전달하지 않는다.** 시청자는 의도를 모른다.
- **렌더를 보지 않은 채 "완성"이라고 말하지 않는다.**
- **FAIL을 `--force`로 넘기지 않는다.** 검수 기준을 낮춰 통과시키지 않는다.
- **개선 루프는 3회까지.** 그래도 미달이면 점수와 남은 문제를 그대로 보고한다.
- **사실·수치·로고를 지어내지 않는다.** 없으면 묻거나 화면에서 뺀다.
- 특정 브랜드·작품의 영상을 그대로 베끼지 않는다. 레퍼런스는 리듬·구도 원리만 참고한다.

## 최초 1회

`engine/`에서 `npm install` 후 `node scripts/setup.mjs` (이 PC에서는 완료됨). 에이전트 파일을 처음 추가했거나 고쳤다면 세션을 새로 연다.
