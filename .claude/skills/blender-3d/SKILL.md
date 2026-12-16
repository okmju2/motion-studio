---
name: blender-3d
description: 장면에 진짜 입체·조명·그림자·물리·재질이 필요할 때 Blender(5.x, 헤드리스)로 3D 샷을 렌더해 Remotion 장면에 합성한다. "3D로", "입체", "블렌더", 아이소메트릭 인포그래픽, 떨어지고 쌓이는 블록, 제품처럼 빛나는 오브젝트, 카메라가 공간을 도는 장면, SVG로 흉내 내면 싸 보이는 재질(유리·금속·광택)이 필요할 때 사용한다.
---

# Blender 3D 샷

Remotion은 평면 그래픽에 강하고, 원근·그림자·재질·물리는 흉내만 낸다. 그 부분만 Blender로 렌더해 **클립 한 장**으로 장면에 깐다. 글자·전환·검수·납품은 기존 하네스 그대로다.

```
src/projects/<id>/blender/<shot>.py  ──node scripts/blender.mjs──▶  public/projects/<id>/blender/<shot>.webm
   (mskit로 장면을 짓는 파이썬)            Blender 헤드리스 → PNG → VP9         ▲
                                                                     <BlenderShot shot="<shot>" /> (장면 tsx)
```

예시 프로젝트: `engine/src/projects/blender-demo/` (투명 배경 아이소 막대 + 불투명 블록 쌓기). 처음이면 `bars.py`와 `scenes.tsx`를 먼저 읽는다.

## 언제 쓰고 언제 쓰지 않나

| 쓴다 | 쓰지 않는다 |
| --- | --- |
| 물체가 공간에 놓여 그림자를 드리워야 할 때 | 색면·선·글자만으로 되는 장면 (Remotion이 더 빠르고 선명) |
| 아이소메트릭 막대·도시·다이어그램 | 화면에서 **읽혀야 하는** 카피 → 항상 Remotion `T` |
| 떨어짐·쌓임·충돌(리지드바디) | 실사 인물·캐릭터 연기 (하네스 범위 밖) |
| 유리·금속·광택처럼 재질이 볼거리일 때 (SVG로 흉내 내면 싸 보인다) | 장면 전체를 2~3프레임마다 고칠 실험 단계 → 먼저 Remotion 러프 |
| 카메라가 오브젝트 주위를 돌거나 파고드는 연출 | |

3D를 넣어도 이 하네스의 기본 감각(볼드한 색면, 평면 그래픽)은 유지한다. 그래서 기본 재질은 **`facet`(면 방향 3톤, 테마 hex 그대로)** 이다. 사실적인 `soft`/`glass`는 재질이 주제일 때만.

## 함께 쓰는 스킬

이 문서는 렌더와 합성 절차다. 화면의 질은 아래 세 스킬이 맡는다.

| 필요한 것 | 스킬 |
| --- | --- |
| 물체 모형(파내기·회전체·파이프·반복 부품), 장난감처럼 보임, 외곽선 끊김 | [blender-modeling](../blender-modeling/SKILL.md) |
| 카메라·렌즈·글자 자리·조명·카메라 움직임, 밋밋함 | [blender-look](../blender-look/SKILL.md) |
| 사용자가 준 사진·스케치에 맞추기 | [blender-reference](../blender-reference/SKILL.md) |

## 작업 순서 (반드시 이 순서)

1. **설계** — `03-notes.md`에 샷마다: 무엇이 움직이나, 카메라, 투명/불투명, 길이(장면 id 또는 비트), 화면에서 글자가 들어갈 빈 자리.
2. **스크립트** — `src/projects/<id>/blender/<shot>.py`. `from mskit import *`로 시작한다. API는 `engine/blender/mskit.py` 상단 독스트링과 [레시피](references/recipes.md).
3. **구도 미리보기** (프레임당 ~1초)
   `node scripts/blender.mjs <id> <shot> --preview` → 처음·중간·끝 3장. 잘림·여백·글자 자리를 여기서 잡는다.
4. **품질 still** (프레임당 4~8초) — 핵심 프레임 2~3장만: `--still 40,100`. 시트로 색·그림자·외곽선, 물체끼리 뚫거나 떠 있는 곳을 확인한다. 움직이는 샷은 **시작·가장 큰 동작·끝** 자세를 반드시 포함한다.
5. **클립** — `node scripts/blender.mjs <id> <shot>` (최종) 또는 `--draft`(절반 해상도, 납품 금지). 끝나면 `out/<id>/blender/<shot>-strip.png` 필름스트립을 **반드시 본다**.
6. **합성** — 장면 tsx에 `<BlenderShot shot="..." />`, 그 위에 `T`. 그다음은 평소대로 `check` → `verify` → 비평 → `render`.
   같은 샷을 낮은 해상도 칸으로 보여 줘야 하면(모자이크·격자 연출) `node scripts/mosaic.mjs <id> <shot> 16,32,64`. 여러 장면이 한 모형을 쓰면 [함정 문서](references/gotchas.md)의 '여러 샷을 한 모형으로 이어 붙이기'를 따른다.

`--still`·`--preview`는 `out/<id>/blender/<shot>-stills.png`에 시트를 만든다. 투명 샷은 `theme.ts`의 bg 위에 얹힌다(없으면 흰색). 투명 PNG를 바로 열면 검은 바탕이라 그림자와 외곽선이 안 보이므로 **시트를 본다.**

## 길이와 타이밍

- 샷 이름이 장면 id와 같으면 길이는 자동: **장면 길이 + 다음 전환 길이**(Remotion 장면 Sequence와 같은 프레임 수). 다르면 `--scene`, `--beats`, `--frames`.
- 스크립트 안 시간은 **비트**다. `track(obj, 'location', 2, [[1, 9], [1.7, 0, 'exit']])`는 키트 `useTrack`과 같은 규칙·같은 이징 곡선(enter/settle/exit/move/swift/overshoot/anticipate/linear). 소리·글자와 같은 비트에 맞춘다.
- 상태는 프레임마다 계산해 LINEAR 키로 굽는다. Blender의 베지어 핸들 이징을 쓰지 않는다(Remotion과 곡선이 달라진다).
- 장면 중간에 시작하는 샷: `<BlenderShot shot="x" at={2} />` + `--beats`로 남은 길이만큼.

## 실측한 성능 (이 PC: i5-1334U, 내장 GPU, 1920×1080)

| 모드 | 프레임당 | 용도 |
| --- | --- | --- |
| `--preview` (Workbench) | 0.4~1.4초 | 구도·타이밍 |
| EEVEE 24샘플 애니메이션 (발광 재질 + 그림자) | 1.9~2.5초 | 대부분의 샷 (still 한 장은 3~8초: 셰이더를 매번 컴파일) |
| EEVEE 64샘플 | 5~7초 | 반사·부드러운 그림자가 핵심 |
| Cycles CPU 32샘플 + 디노이즈 (960×540) | ~8초 | 유리·굴절·정확한 GI만 |

5초 샷(150프레임) EEVEE 24샘플 ≈ 5분, 64샘플 ≈ 15분. 그래서 preview·still로 문제를 다 잡은 뒤 한 번만 전체 렌더한다. 샘플은 발광(facet/flat) 위주면 16~24로 충분하다. GPU(CUDA/OptiX)는 없다.

## 함정 (모두 실제로 겪은 것)

자세한 원인·측정값은 [Blender 5.x 함정](references/gotchas.md).

1. **색관리 AgX(기본값)는 원색을 뺀다** → mskit `look()`이 Standard로 둔다. 이 상태에서 `flat('#FF5B2E')`은 (255,91,46) 그대로 나온다(실측).
2. **`transform_apply(scale=True)`는 위치·회전까지 굽는다**(인자 기본값이 모두 True). 원점이 (0,0,0)으로 가서 위치가 두 번 더해지고, 리지드바디는 폭발한다.
3. **Blender 5.x엔 `action.fcurves`가 없다** → `fcurves(obj)` 도우미(레이어→스트립→채널백).
4. **Diffuse BSDF 기본 색은 0.8 회색**이라 밝기 기준을 잡는 노드(그림자 받이·셀 셰이딩)가 20% 어긋난다.
5. **그림자 받이는 해(SUN)가 있어야 한다.** 없으면 바닥 전체가 그림자로 판정돼 회색 막이 깔린다.
6. **스무스 셰이딩 + 베벨이면 큰 평면의 법선이 휜다** → 면 방향 재질에 곡선 경계. `harden_normals`(rbox 기본).
7. **노드는 이름이 아닌 type으로 찾는다**(`n.type == 'BSDF_PRINCIPLED'`). 이름은 언어 설정에 따라 바뀐다.
8. **엔진 enum은 실제보다 적게 보인다**(EEVEE만 나옴). 할당은 try/except TypeError.
9. **렌더 원점 처리**: 바닥에서 자라는 막대·착지 찌그러짐은 `anchor_bottom()`으로 원점을 바닥에.
10. **리지드바디는 순서 의존**: 중간 프레임 still도 0부터 시뮬레이션(`S.render()`가 자동). 새 오브젝트 위치는 `view_layer.update()` 후에야 확정된다.
11. **외곽선 껍질이 그림자를 드리워** 셀 셰이딩이 그늘색 하나로 뭉갠다 → `outline()`이 그림자 광선에 투명하게 처리.
12. **영역광은 거리 감쇠** → 넓은 바닥에 회색 지평선. 바닥은 `shadow_catcher` + 해.
13. **노드 type은 bl_idname과 다르다**(`ShaderNodeShaderToRGB` → `SHADERTORGB`). 표는 gotchas.md.

## 품질 규칙

- 첫 프레임과 마지막 프레임에 3D가 **정지**해 있으면 정지화면 검사에 걸릴 수 있다. 카메라를 장면 내내 천천히 움직인다(`ortho_scale`이나 `orbit`). 단 hold 비트에서는 글자를 가리지 않게.
- 3D 안에 글자를 넣을 때(`text3d`)는 오브젝트로서의 글자(쌓이는 글자 블록 등)만. 정보 전달 카피를 3D로 쓰면 검수기가 못 읽고 원근 때문에 가독성도 떨어진다.
- 색은 theme.ts의 hex만. facet의 밝은/어두운 면 색은 style 문서에 함께 적는다(art-director 몫).
- 렌더한 클립은 필름스트립을 보고, Remotion 합성 후 `verify --strip`으로 장면 경계를 다시 본다.
- `--draft` 클립은 초기 화면 검수까지만 쓴다. `check`와 `render`가 초안·오래된·짧은 클립을 막는다(기록은 클립 옆 `<shot>.json`, 지우지 않는다).
- 렌더가 끊기면 같은 명령을 다시 실행한다. 스크립트·길이·화질이 같으면 끝난 프레임 다음부터 잇는다. 처음부터 다시 뽑으려면 `--fresh`. 불러온 이미지·모델 파일만 바뀐 경우는 감지하지 못하므로 `--fresh`를 쓴다.

## 단계별 학습 경로

| 단계 | 할 수 있게 되는 것 | 레시피 |
| --- | --- | --- |
| 기초 | 상자·구·원기둥, flat/soft 재질, 카메라·조명, 키 애니메이션, 투명 배경 | [recipes.md §1](references/recipes.md#1-기초) |
| 중급 | 아이소메트릭 3톤(facet), 그림자 받이, 바닥 기준 성장·착지 찌그러짐, 카메라 공전·줌, 셀 셰이딩·외곽선, 한글 3D 글자 | [§2](references/recipes.md#2-중급) |
| 고급 | 지오메트리 노드 대량 배치, 리지드바디, 셰이프 키 변형, 경로 따라 이동, 블룸·발광, 유리(Cycles), 모션 블러, 에셋 가져오기 | [§3](references/recipes.md#3-고급) |
