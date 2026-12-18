---
name: engine-api
description: motion-studio 렌더 엔진의 키트 컴포넌트, timeline.json 형식, 스크립트 명령, 문제 해결을 찾을 때 사용한다. 장면 코드를 쓰기 전에 읽는다.
---

# Engine API

모든 명령은 `engine/`에서 실행한다. 예시 구현은 `engine/src/projects/showcase/`.

## 명령

| 명령 | 하는 일 |
| --- | --- |
| `node scripts/new.mjs <id> --size 1080x1920 --fps 30` | 프로젝트 뼈대 |
| `node scripts/check.mjs <id>` | 코드·테마·타임라인·타입 검사 |
| `node scripts/verify.mjs <id> --still 12.5` | 12.5비트(영상 전체 기준) 한 장 |
| `node scripts/verify.mjs <id> --strip 8 11` | 8~11비트 12컷 필름스트립 |
| `node scripts/verify.mjs <id> --frames 4,14,26` | 초기 화면 검수용: 대표 화면 원본 + 나란히 보기 + 작게 보기 → `out/<id>/early/` |
| `node scripts/verify.mjs <id> --stills` | 레이아웃만 빠르게 검사 |
| `node scripts/verify.mjs <id>` | 전체 검사 + 비평용 이미지 |
| `node scripts/audio.mjs <id>` | 음악·효과음 합성 → mix.wav |
| `node scripts/render.mjs <id> --draft` | 절반 해상도 미리보기 mp4 |
| `node scripts/render.mjs <id>` | 최종 mp4 → `결과물/<id>/` (검수 통과 필수) |
| `node scripts/joints.mjs <id>` | 첫 프레임과 장면 경계마다 앞뒤 6장 → `out/<id>/joints.png`, '멈춘 컷' 찾기 (`motion-joints` 스킬) |
| `node scripts/flicker.mjs <id>` | 납품 MP4의 번쩍임·떨림 측정(`--self-test`는 검사기 자체 시험) |
| `node scripts/mosaic.mjs <id> <shot> 16,32,64` | 최종 Blender 샷을 n칸 모자이크 클립으로(`<shot>-m16.webm` …). 칸이 정사각형이 되게 n×높이/너비가 정수여야 한다. 해상도가 단계적으로 올라가는 연출·격자 모티프용 |
| `node scripts/blender.mjs <id> <shot> [--preview / --still 0,60 / --draft / --fresh]` | Blender 3D 샷 → `public/projects/<id>/blender/<shot>.webm` (`blender-3d` 스킬). 끊긴 렌더는 같은 명령으로 이어진다 |
| `node scripts/refcompare.mjs <참고> <렌더> [--bg #hex]` | 두 그림을 나란히 놓고 색·명암 비교 (`blender-reference`, `blender-look` 스킬) |

## 프로젝트 구조

```
src/projects/<id>/
  project.tsx     defineProject({timeline, theme, scenes: {장면id: 컴포넌트}, overlay?})
  timeline.json   장면·전환·음악·효과음
  theme.ts        색·글자 토큰 (색 값은 여기에만)
  motif.tsx       모티프 공용 컴포넌트
  scenes/*.tsx    장면당 파일 하나
```

`timeline.json`
```json
{"id":"x","title":"","fps":30,"width":1920,"height":1080,"bpm":112,"safe":{"x":0.05,"y":0.06},
 "scenes":[{"id":"hook","beats":6,"energy":0.4,"hold":[4],"events":[[0,"판이 갈라진다"],[1.5,"반쪽이 뒤집힌다"],[3,"글자가 끼어든다"]],"rests":[[3.5,5.5,"독해"]]},
           {"id":"turn","beats":8,"energy":0.9,"hold":[3,6],"in":{"type":"iris","beats":1,"x":0.7,"y":0.4},"events":[[0.5,"…"],[1.5,"…"]]}],
 "music":{"style":"pulse|cinematic|minimal","root":"A","mode":"minor|major|dorian|lydian","progression":[0,5,2,6],"gain":1},
 "narration":null,
 "sfx":[{"scene":"hook","beat":0,"type":"impact","gain":0.8,"pan":0}]}
```
- `ui`(선택): 플랫폼 UI가 덮는 자리. `"shorts"`(쇼츠·릴스 세로판: 아래 25%와 아래쪽 절반의 오른쪽 192px) 또는 `[[x0,y0,x1,y1],…]` 비율 사각형. 글자가 닿으면 verify `ui-overlap` FAIL. 세로 숏폼은 `"safe":{"x":0.07,"y":0.12},"ui":"shorts"`로 시작한다.
- `in`은 그 장면이 **들어올 때**의 전환이다. 전환은 앞 장면의 `beats` **끝에서 시작해** 앞 장면을 `beats`만큼 **연장**한다(앞 장면의 꼬리). **총 길이 = 장면 `beats`의 합**이며 전환 길이를 빼지 않는다. 앞 장면 컴포넌트는 `beats + 다음 전환 beats`까지 그려야 한다. 장면 시계는 전환 시작에서 0이므로 첫 글자 `at`은 전환 길이의 절반 이후로 준다.
- `events`: 비트시트 사건 격자. `[[장면 내 비트, "동사"], …]`. 사건 = 구도가 바뀌는 순간(위치·크기·형태·개수·색면·화면 크기). `check`가 간격(2비트 이하, 쉼 제외)을, `verify`가 렌더에서 실제로 구도가 바뀌었는지(`event-missing`)를 본다.
- `rests`: 이유 있는 쉼. `[[시작, 끝, "독해"|"긴장"|"여운"], …]`, 하나에 4비트 이하. `verify`의 `stall` 검사에서 빠진다.
- 전환: `cut` / `iris(x,y,zoom)` / `push(dir)` / `wipe(dir,color)` / `shutter(color)` / `zoom` / `fade` / `whip(dir)`(흐림과 늘어짐이 있는 빠른 팬) / `slats(n)`(띠 n개가 양옆에서 엇갈려 닫힘). iris의 `zoom`(기본 0.07)은 나가는 장면이 커지는 정도이며, 앞뒤 그림을 이어 붙일 때 0으로 둔다.
- 장면 경계는 프레임으로 반올림된다. 두 장면의 그림을 이어 붙일 때는 비트가 아니라 프레임 차로 맞춘다.
- `hold`는 장면 내 비트. 전환 구간 밖, 글자가 다 자리 잡은 시점.
- `hits`: 타자·타격처럼 **의도한** 순간 변화의 비트. 튐(pop) 검사에서 빠진다. 결함을 덮는 데 쓰지 않는다(영상당 12개 이하).
- sfx: `impact whoosh swish riser tick pop shimmer glitch thud reverse`. riser·reverse는 **끝나는 시점**이 beat다. `beat`는 0 ~ `beats + 다음 장면 전환 beats`(꼬리 포함).
- `music.mutes`: `[[시작, 끝], …]` **전역** 비트 구간에서 음악(과 그 잔향 입력)을 20ms 경사로 끈다. 효과음은 남는다. 장면 안의 정적은 energy가 아니라 이것으로 만든다.
- `lufs`(최상위, 선택): 목표 통합 음량. 피크 -1dBFS 정규화 결과가 이보다 크면 낮춘다. 쇼츠·SNS는 -14, 조용한 납품은 -16~-20.
- `music.file`: `public/projects/<id>/`의 44.1kHz 16bit wav. `narration.file`: 같은 폴더의 wav/mp3.

## 키트

시간: `useBeat()` `useAnim(at,dur,이징)` `useInOut(at,out)` `useTrack([[비트,값,이징?],…])` `usePulse(every,decay,offset)` `useSceneBeats()` `useEventBeats()`(이 장면 events 비트) `useSteps(beats?, dur, 이징)` `useU()`(1080 기준 px 변환) `useColor()`(토큰→색).

`useSteps`는 사건마다 자세를 한 단계씩 넘기는 계단이다. 기본값은 이 장면의 `events`라서 비트시트와 같은 박에 구도가 바뀐다.
```tsx
const s = useSteps();                    // events가 [0, 1.5, 3, 5]이면 4단계
const x = s.pick([0.5, 0.3, 0.7, 0.7, 0.5]); // 사건 전 0.5 → 사건마다 다음 값으로 (enter 이징 0.6비트)
const k = s.pick([0, 1, 1, 2.4, 1]);       // 개수·크기·회전도 같은 계단에 묶는다
```

| 컴포넌트 | 핵심 속성 |
| --- | --- |
| `T` | role(display/title/heading/body/label) at dur out reveal by stagger color hi hiStyle(color/marker/outline) size weight font align deco. `*강조*`, `\n` 줄바꿈. **자식은 문자열 하나** |
| `Count` | from to decimals prefix suffix countDur + T 속성 |
| `Camera` + `Layer` | Camera: x y scale rotate drift(트랙) / Layer: depth blur opacity |
| `At` | x y(화면 비율) ax ay(자기 기준점) |
| `Move` `Tilt` | x y scale rotate opacity / rx ry rz z 트랙 |
| `Panel` | at from(left/right/top/bottom/center) bg radius pad out — 잘려 열리는 면 |
| `Draw` `Morph` | d vb w at dur color stroke / a b 경로 |
| `Ring` `Ripple` `Burst` `Bars` | 원호·파동·방사·막대 |
| `Glow` `Grid` `Particles` | 배경. 이유가 있을 때만 |
| `BlenderShot` | shot at style — Blender 클립(알파 유지)을 장면에 깐다. 글자는 그 위에 T로 |

```tsx
<Camera scale={[[0, 1.08], [8, 1, 'settle']]} x={[[0, -60], [8, 0, 'settle']]}>
  <Layer depth={0.3}><Grid cols={12} rows={7} /></Layer>
  <Layer depth={1}>
    <At x={0.07} y={0.86} ay={1}><T role="display" at={0.4} out={7} size={260}>{'손이\n*두 번* 안 간다'}</T></At>
  </Layer>
</Camera>
```

## 규칙 (check가 강제)

- 화면 글자는 `T`/`Count`로만. 색은 토큰만. `Math.random`·`Date`·CSS 애니메이션 금지(난수는 remotion의 `random('seed')`).
- 요소를 조건부로 넣었다 빼지 않는다. 항상 렌더하고 값으로 숨긴다.
- 같은 위치에 글자를 교체하려면 앞 글자의 `out`과 뒷 글자의 `at`을 0.3비트 이상 벌린다.
- 안전영역 밖으로 일부러 자르는 글자는 `deco`를 주고 정보를 담지 않는다.

## 문제 해결

| 증상 | 원인·조치 |
| --- | --- |
| `장면 컴포넌트 없음` | project.tsx의 scenes 키와 timeline의 scene id 불일치, 또는 아직 만들지 않은 장면. 그 장면을 그릴 때만 멈춘다 |
| `delayRender … 글꼴 로딩` 타임아웃 | `node scripts/setup.mjs` 재실행 |
| `이후 소스가 바뀌었습니다` | 괄호 안 파일이 검수 뒤에 바뀌었다(프로젝트 코드·공용 키트·Blender 클립·이미지). check → verify를 다시 돌린 뒤 render |
| `clip-draft` / `clip-stale` / `clip-short` | 초안 화질이거나, 샷 스크립트·fps·BPM·크기가 바뀐 뒤 다시 뽑지 않았거나, 장면보다 짧은 Blender 클립. 메시지의 명령으로 다시 뽑고 verify부터 다시 |
| `clip-unknown` / `clip-kit` | 제작 기록이 없거나 공용 도우미(`mskit.py`·`msmodel.py`)가 바뀐 뒤 다시 뽑지 않은 클립. 필름스트립으로 그림이 맞는지 확인하고, 다르면 다시 뽑는다 |
| `타임라인이 바뀐 뒤 소리를…` | `audio.mjs`를 다시 실행 |
| `no-early-check` | `artifacts/<id>/02-early-check.md`에 `판정: 통과`가 없다. 오케스트레이터 Phase 2.5 |
| `flash` / `red-flash` | 화면이 넓게(1/3×1/3 구역의 25% 이상) 1초에 3회 넘게 번쩍이면 FAIL, 딱 3회면 WARN. `out/<id>/flicker.png`에서 구간을 보고 번쩍임 수·면적·명암 차를 줄인다. 흐르거나 회전하는 무늬는 세지 않는다. WCAG 2.3.1을 근사한 값이며 방송용 공인 검사를 대신하지 않는다 |
| `shimmer` | 화면 1% 이상이 프레임마다 밝았다 어두웠다를 반복한다. 움직이는 가는 선·망점의 굵기·간격·대비를 키우거나 줄이고, 빠른 반복 무늬는 한 프레임 이동량이 무늬 간격의 절반에 가까워지지 않게 한다 |
| 렌더가 느리다 | 큰 `blur` 필터·Particles 수를 줄인다 |
| 글자 일부가 잘린다 | `leading`을 1.1 이상으로 하거나 reveal을 rise로 |
| `text-hidden` / `text-part` | 글자 획이 다른 층(면·사진·마스크)에 가렸다. verify가 '글자 획만 투명'과 '가림 없는 글자만' 그림을 따로 렌더해 보이는 비율을 잰다. 가린 층을 옮기거나 글자를 그 위로 올린다 |
| `stall` | 1.8초 넘게 구도가 거의 그대로(회전·맥동·드리프트만). 사건을 넣거나, 글을 읽히는 구간이면 `rests`에 `독해`로 적는다. 회전을 키워 넘기지 않는다 |
| `climax` / `under-energy` | 절정(energy 최대 장면)의 구도 변화가 다른 장면보다 작다 / 계획 energy보다 훨씬 조용하다. 절정의 사건을 더 촘촘하고 크게 하거나, 앞 장면을 덜어 낸다 |
| `no-prompt` / `prompt-incomplete` | 제작 프롬프트 `artifacts/<id>/00-prompt.md`가 없거나 필수 절(한 줄 목표·톤·이번 영상의 위험·성공 조건)이 빠졌다. `workflow/production-prompt.md` 형식으로 쓴다 |
| `event-missing` | 선언한 사건 비트 뒤 0.8초 안에 구도 변화도, 한 프레임 스파이크(인접 프레임 차이가 주변의 4배)도 없다. 사건이 너무 작거나(화면의 일부 소품) 비트가 어긋났다. 모자이크 세분화·색 반전처럼 세부가 한 번에 바뀌는 사건은 스파이크로 인정된다 |
| `climax`가 끝 장면 때문에 걸림 | 고대비 반복 무늬(필름 구멍·줄무늬·격자)가 평행 이동하면 구도 지도에서 크게 잡힌다. 끝 장면의 흐름 속도를 낮추고, 절정에는 화면 크기가 계단식으로 바뀌는 사건(예: 쪼갤 때마다 1.1배씩 다가가기)을 더한다 |
| 라벨에 ◎·□가 보인다 | 원문자(①②)·특수 기호가 JetBrains Mono에 없다. `font="mono"` 라벨은 "1단계 · 모양"처럼 쓴다 |
| `slats` 끝에 가장자리 조각이 남는다 | 띠의 이징 꼬리가 길면 마지막 띠가 늦게 닫혀 고장처럼 보인다. 키트는 0.85에 모두 닫히게 고쳤다(2026-12-11) |
| verify가 아무 출력 없이 끝난다 | Node가 정상 종료하면 "완료 전에 종료됨" 경고가 나온다. 그것도 없으면 프로세스가 외부에서 죽은 것이므로 그대로 다시 실행한다(이전 결과는 시작 때 지워져 남지 않는다) |
| `BlenderShot` 클립을 못 찾는다(404) | `node scripts/blender.mjs <id> <shot>`을 먼저 실행 |
| 디스크 부족 | `engine/out/<id>/low` 및 오래된 `out/` 폴더 정리(사용자 확인 후) |

Windows에서 번들 FFmpeg 또는 FFprobe가 충돌하면 Remotion compositor 패키지의 복사본과 호환 FFmpeg·FFprobe를 engine/.tools/remotion-binaries/에 두면 render와 listen에서 자동으로 찾는다. 다른 경로는 MOTION_STUDIO_BINARIES_DIR로 지정한다. remotion.exe와 동봉 DLL을 함께 두고, FFmpeg는 Remotion 4.0.546의 filter_script:a와 zscale을 지원하는 빌드를 사용한다.

Remotion 라이선스: 개인·3인 이하 회사는 무료, 그 이상 규모의 회사는 유료 라이선스가 필요하다.
