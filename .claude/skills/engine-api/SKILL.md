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
| `node scripts/verify.mjs <id> --stills` | 레이아웃만 빠르게 검사 |
| `node scripts/verify.mjs <id>` | 전체 검사 + 비평용 이미지 |
| `node scripts/audio.mjs <id>` | 음악·효과음 합성 → mix.wav |
| `node scripts/render.mjs <id> --draft` | 절반 해상도 미리보기 mp4 |
| `node scripts/render.mjs <id>` | 최종 mp4 → `결과물/<id>/` (검수 통과 필수) |
| `node scripts/blender.mjs <id> <shot> [--preview / --still 0,60 / --draft]` | Blender 3D 샷 → `public/projects/<id>/blender/<shot>.webm` (`blender-3d` 스킬) |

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
 "scenes":[{"id":"hook","beats":6,"energy":0.4,"hold":[4]},
           {"id":"turn","beats":8,"energy":0.9,"hold":[3,6],"in":{"type":"iris","beats":1,"x":0.7,"y":0.4}}],
 "music":{"style":"pulse|cinematic|minimal","root":"A","mode":"minor|major|dorian|lydian","progression":[0,5,2,6],"gain":1},
 "narration":null,
 "sfx":[{"scene":"hook","beat":0,"type":"impact","gain":0.8,"pan":0}]}
```
- `in`은 그 장면이 **들어올 때**의 전환이다. 전환은 앞 장면의 `beats` **끝에서 시작해** 앞 장면을 `beats`만큼 **연장**한다(앞 장면의 꼬리). **총 길이 = 장면 `beats`의 합**이며 전환 길이를 빼지 않는다. 앞 장면 컴포넌트는 `beats + 다음 전환 beats`까지 그려야 한다. 장면 시계는 전환 시작에서 0이므로 첫 글자 `at`은 전환 길이의 절반 이후로 준다.
- 전환: `cut` / `iris(x,y,zoom)` / `push(dir)` / `wipe(dir,color)` / `shutter(color)` / `zoom` / `fade`. iris의 `zoom`(기본 0.07)은 나가는 장면이 커지는 정도이며, 앞뒤 그림을 이어 붙일 때 0으로 둔다.
- 장면 경계는 프레임으로 반올림된다. 두 장면의 그림을 이어 붙일 때는 비트가 아니라 프레임 차로 맞춘다.
- `hold`는 장면 내 비트. 전환 구간 밖, 글자가 다 자리 잡은 시점.
- `hits`: 타자·타격처럼 **의도한** 순간 변화의 비트. 튐(pop) 검사에서 빠진다. 결함을 덮는 데 쓰지 않는다(영상당 12개 이하).
- sfx: `impact whoosh swish riser tick pop shimmer glitch thud reverse`. riser·reverse는 **끝나는 시점**이 beat다. `beat`는 0 ~ `beats + 다음 장면 전환 beats`(꼬리 포함).
- `music.mutes`: `[[시작, 끝], …]` **전역** 비트 구간에서 음악(과 그 잔향 입력)을 20ms 경사로 끈다. 효과음은 남는다. 장면 안의 정적은 energy가 아니라 이것으로 만든다.
- `lufs`(최상위, 선택): 목표 통합 음량. 피크 -1dBFS 정규화 결과가 이보다 크면 낮춘다. 쇼츠·SNS는 -14, 조용한 납품은 -16~-20.
- `music.file`: `public/projects/<id>/`의 44.1kHz 16bit wav. `narration.file`: 같은 폴더의 wav/mp3.

## 키트

시간: `useBeat()` `useAnim(at,dur,이징)` `useInOut(at,out)` `useTrack([[비트,값,이징?],…])` `usePulse(every,decay,offset)` `useSceneBeats()` `useU()`(1080 기준 px 변환) `useColor()`(토큰→색).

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
| `장면 컴포넌트 없음` | project.tsx의 scenes 키와 timeline의 scene id 불일치 |
| `delayRender … 글꼴 로딩` 타임아웃 | `node scripts/setup.mjs` 재실행 |
| `이후 소스가 바뀌었습니다` | check → verify를 다시 돌린 뒤 render |
| 렌더가 느리다 | 큰 `blur` 필터·Particles 수를 줄인다 |
| 글자 일부가 잘린다 | `leading`을 1.1 이상으로 하거나 reveal을 rise로 |
| `text-hidden` / `text-part` | 글자 획이 다른 층(면·사진·마스크)에 가렸다. verify가 '글자 획만 투명'과 '가림 없는 글자만' 그림을 따로 렌더해 보이는 비율을 잰다. 가린 층을 옮기거나 글자를 그 위로 올린다 |
| verify가 아무 출력 없이 끝난다 | Node가 정상 종료하면 "완료 전에 종료됨" 경고가 나온다. 그것도 없으면 프로세스가 외부에서 죽은 것이므로 그대로 다시 실행한다(이전 결과는 시작 때 지워져 남지 않는다) |
| `BlenderShot` 클립을 못 찾는다(404) | `node scripts/blender.mjs <id> <shot>`을 먼저 실행 |
| 디스크 부족 | `engine/out/<id>/low` 및 오래된 `out/` 폴더 정리(사용자 확인 후) |

Windows에서 번들 FFmpeg 또는 FFprobe가 충돌하면 Remotion compositor 패키지의 복사본과 호환 FFmpeg·FFprobe를 engine/.tools/remotion-binaries/에 두면 render와 listen에서 자동으로 찾는다. 다른 경로는 MOTION_STUDIO_BINARIES_DIR로 지정한다. remotion.exe와 동봉 DLL을 함께 두고, FFmpeg는 Remotion 4.0.546의 filter_script:a와 zscale을 지원하는 빌드를 사용한다.

Remotion 라이선스: 개인·3인 이하 회사는 무료, 그 이상 규모의 회사는 유료 라이선스가 필요하다.
