# Blender 5.x 함정 — 실측 기록

2026-11-30, Blender 5.3.0 헤드리스(`-b --factory-startup`), i5-1334U(GPU 없음)에서 직접 확인한 것만 적는다. 새 버전에서 결과가 다르면 이 파일을 고친다.

## 환경

| 항목 | 확인 결과 |
| --- | --- |
| 실행 파일 | `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (실행기는 `BLENDER_PATH` 환경변수 → Program Files → Steam 순으로 찾는다) |
| 헤드리스 EEVEE | 된다(`-b`에서도 렌더). Workbench·Cycles도 된다 |
| GPU 연산 | 없음. CUDA/HIP 라이브러리 초기화 경고(CUEW/HIPEW)는 무시해도 된다 |
| 엔진 enum | `RenderSettings.engine` enum을 읽으면 `BLENDER_EEVEE`만 나온다. 그래도 `CYCLES`, `BLENDER_WORKBENCH` 할당은 된다 → try/except TypeError |
| view_transform enum | 정적으로 읽으면 `['NONE']`. 실제 값(Standard, AgX, Filmic, Raw…)은 할당으로 확인 |
| 한글 폰트 | `bpy.data.fonts.load(Pretendard-*.otf)`로 3D 글자 렌더 OK (`engine/node_modules/pretendard/dist/public/static/`) |
| MCP for Blender | GUI Blender의 애드온 서버(localhost:9876)가 필요. 하네스는 MCP 없이 헤드리스로 돈다. MCP는 사용자가 GUI에서 대화형으로 볼 때만 보조로 쓴다 |

## 색

- 기본 view transform **AgX**는 원색 `#FF5B2E` 계열을 연어색으로 뺀다. 모션그래픽은 **Standard**.
- Standard + 발광(Emission strength 1) + sRGB→linear 변환한 hex → 출력 픽셀이 hex와 **정확히 같다**: `#FF5B2E` → (255, 91, 46). `#2B59FF` 배경 → (43, 89, 255).
- 셰이더 입력은 linear다. hex를 그대로 0~1로 나눠 넣으면 밝게 뜬다 → `lin()`.
- `material.diffuse_color`는 뷰포트(Workbench)에만 쓰인다. 렌더 색은 노드 입력에.

## 변형·원점

- `bpy.ops.object.transform_apply(scale=True)`는 **location·rotation도 True가 기본**이다. 위치가 메시에 구워져 원점이 (0,0,0)이 되고, 이후 `location`을 키로 주면 위치가 두 번 더해진다. 반드시 `transform_apply(location=False, rotation=False, scale=True)`.
- 원점이 부피 중심이면 z 스케일이 위아래로 같이 늘어난다. 바닥에서 자라기·착지 찌그러짐은 원점을 바닥으로(`anchor_bottom`).

## 애니메이션

- Blender 5.x: `action.fcurves` 없음(AttributeError). `action.layers[i].strips[j].channelbag(slot).fcurves`. 또는 `bpy_extras.anim_utils.action_get_channelbag_for_slot`.
- 새 키 보간은 `preferences.edit.keyframe_new_interpolation_type = 'LINEAR'`로 지정할 수 있다(헤드리스에서도 됨).
- 노드 소켓(`node.inputs[x]`), 카메라 데이터(`cam.data.ortho_scale`), 셰이프 키(`key_block.value`), 제약(`constraint.offset_factor`) 모두 `keyframe_insert`가 된다.

## 조명·그림자

- 바닥 선형 밝기 = 환경광 세기 × 환경색 휘도 + Σ(해 세기 × cosθ / π). 해 1W/m², 고도 58° → 0.27(실측 0.267). 이 식으로 그림자 받이가 기준을 자동 계산한다.
- **Diffuse BSDF 기본 색은 0.8**이다. Shader to RGB로 밝기를 재는 노드에선 흰색(1.0)으로 바꾼다. 안 바꾸면 기준이 정확히 0.8배로 어긋난다(측정 1.026 vs 계산 1.284).
- 해 없이 환경광만 있으면 그림자 받이는 바닥 전체를 그림자로 칠한다.
- 발광 재질(facet/flat) 오브젝트도 그림자는 **드리운다**(받지는 않는다). 그래서 facet + 해 + 그림자 받이 조합이 "평면 색 + 진짜 그림자"가 된다.

## 셰이딩

- 스무스 + 베벨 + 자동 스무스(40°)면 베벨 첫 단(22.5°)과 큰 면이 스무스로 이어져 큰 면 법선이 휜다 → 면 방향 재질에 곡선 경계. 베벨 `harden_normals = True`로 해결.
- `bpy.ops.object.shade_auto_smooth(angle=…)`는 5.3에서 "Smooth by Angle" 지오메트리 노드 모디파이어를 추가한다(작동함).
- UV 구 기본 세그먼트(32)는 실루엣이 각져 보인다 → 64×32.
- 조명 기반 셀 셰이딩(Shader to RGB → Constant 램프)은 경계가 조명 세기·환경광에 따라 흔들린다. 조명과 무관한 3톤은 법선·방향 내적(`facet`).

## 물리

- 새로 만든 오브젝트는 depsgraph 평가 전 `matrix_world`가 확정되지 않는다. 시뮬레이션 전에 `view_layer.update()`.
- 두께 0 평면 바닥 + CONVEX_HULL은 빠른 물체가 뚫는다. 바닥은 두께 있는 상자 + `BOX`.
- 캐시는 0프레임부터 순서대로 `frame_set`해야 채워진다. 중간 프레임만 렌더해도 처음부터 돌린다.

## 컴포지터

- 5.x: `scene.compositing_node_group = bpy.data.node_groups.new(..., 'CompositorNodeTree')`, 출력은 Composite 노드가 아니라 `NodeGroupOutput`(인터페이스에 Image 출력 소켓을 만든다).
- EEVEE(Next)엔 블룸 토글이 없다. Glare 노드의 Type 입력(소켓)을 'Bloom'으로.

## 렌더 시간 (1920×1080 기준, 이 PC)

| 설정 | 프레임당 |
| --- | --- |
| Workbench | 0.4~1.4초 |
| EEVEE 16샘플 960×540 | ~2초 |
| EEVEE 24샘플 1080p 애니메이션 (facet + 해 그림자) | 1.9~2.5초 (bars 145프레임 273초, stack 128프레임 323초) |
| EEVEE 같은 설정 still 한 장 | 3~8초 (매번 셰이더 컴파일이 다시 돈다 → still은 애니메이션보다 프레임당 느리다) |
| EEVEE 64샘플 1080p | 5~7초 |
| Cycles CPU 32샘플 + 디노이즈 960×540 | ~8초 |

## 노드 type 식별자 (찾을 때 쓰는 값 — bl_idname과 다르다)

| bl_idname (만들 때) | `node.type` (찾을 때) |
| --- | --- |
| ShaderNodeBsdfPrincipled | BSDF_PRINCIPLED |
| ShaderNodeEmission | EMISSION |
| ShaderNodeShaderToRGB | SHADERTORGB (밑줄 없음) |
| ShaderNodeValToRGB | VALTORGB |
| ShaderNodeMapRange | MAP_RANGE |
| ShaderNodeNewGeometry | NEW_GEOMETRY |
| ShaderNodeVectorMath | VECT_MATH |
| ShaderNodeRGBToBW | RGBTOBW |
| (월드) Background / World Output | BACKGROUND / OUTPUT_WORLD |

모를 땐 `nt.nodes.new(idname).type`을 출력해 본다.

## 외곽선·조명 추가 사항

- 뒤집힌 껍질 외곽선(Solidify + 뒤집은 법선)은 카메라에선 안 보여도 **그림자를 드리운다**. 오브젝트가 자기 껍질 그림자 속에 갇혀 셀 셰이딩이 그늘색 하나로 뭉갠다. 외곽선 재질을 Light Path의 Is Shadow Ray에서 투명으로(mskit `outline`이 처리).
- 영역광(AREA)은 거리에 따라 약해진다. 넓은 바닥을 영역광으로만 비추면 멀리서 회색 띠(지평선)가 생긴다. 바닥은 그림자 받이 + 해.
- 그림자 받이 보정은 해만 계산한다. 영역광이 바닥을 더 밝히면 그 자리 그림자는 옅어진다(지워지진 않음). 그림자가 주인공이면 해를 키로 쓴다.
- EEVEE 유리는 뒤에 굴절시킬 밝은 것이 없으면 어두운 덩어리로 보인다. 유리는 밝은 배경·발광체 앞에 둔다.

## 합성 경로 실측

- Blender PNG (41,85,243) → VP9 WebM(bt709) → Remotion `OffthreadVideo transparent` → H.264 최종: (41~43, 85~87, 244~246). 테마 그레인·비네트 포함 ±2.
- verify는 클립 위 글자의 대비를 실제 픽셀로 잰다(파란 3D 배경 위 주홍 글자 대비 1.3을 FAIL로 잡음). Blender 배경색을 정할 때 그 위 글자색까지 같이 정한다.
- 필름스트립(`<shot>-strip.png`)에서 투명 영역은 흰색으로 보인다.
- 그림자 받이 기준 밝기는 예전엔 **0프레임의 해**만 봤다. 해 세기를 0에서 키우는 샷("불이 켜진다")이면 기준이 0이 되어 그림자가 통째로 사라졌다(one-frame light, 로그에 `해 0.000`). 지금은 샷 전체에서 가장 밝은 순간을 기준으로 쓴다. 그래도 해를 0까지 끄면 그 구간에는 바닥 전체가 그림자색으로 덮인다. '어둠 → 불 켜짐'은 해를 고정하고 재질 발광 세기와 Remotion 어둠 막으로 만든다.

## 여러 샷을 한 모형으로 이어 붙이기 (one-frame에서 확인)

- 모형·재질·카메라 리그를 프로젝트의 `blender/model.py`에 두고 샷마다 `sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))` 후 `from model import *`. 실행기는 `engine/blender`만 경로에 넣는다.
- 장면을 컷으로 잇는 샷은 카메라 각도를 **이야기 비트 함수**(예: `drift_angle(G) = -28 + 1.6·G`)로 정하고 각 샷이 자기 구간만 계산한다. 앞 샷 끝과 뒤 샷 처음이 같은 각도가 되어 매치컷이 맞는다.
- 클레이 → 컬러처럼 재질이 바뀌는 연출은 셀 셰이딩 두 벌을 Mix(RGBA)로 섞고 fac 소켓을 `track_input`으로 움직인다. 색 램프 요소 색은 소켓이 아니라 트랙할 수 없다.
- 이름이 장면 id와 다른 샷(예: 여러 장면이 재사용하는 hero)은 `--beats N`으로 길이를 준다.

## 투명 샷을 Remotion 틀(화면 틀·마스크) 안에 넣을 때

- 렌더 카메라 거리를 틀 크기에 맞춘다. one-frame camera 샷은 HERO 거리(9)로 찍어 릴이 화면 틀 위로 삐져나왔고, 틀 밖을 지우는 연출에 모형이 반쯤 잘렸다. 거리 14로 다시 렌더해 해결. **strip으로 틀과 모형의 겹침을 먼저 본다.**
- 불투명 HERO 샷을 작은 틀에 그대로 줄여 넣으면 모형이 틀 한쪽에 쏠린다(HERO 구도는 글자 자리를 비워 둔 구도). 틀 안에서는 1.2–1.3배로 키우고 이동해 모형을 가운데로 맞춘다.
- 셀 셰이딩 경계가 큰 면을 넘는 순간과 가속 낙하의 착지는 verify `pop`에 걸린다. 의도한 타격이면 timeline `hits`에 비트를 적는다.

## 렌더가 '성공'인데 그림이 멈춘 경우 (2026-12-16)

- 긴 렌더 도중 `Shadow buffer full` 오류가 쏟아지면 EEVEE가 그 뒤 프레임을 **같은 그림으로 채우고 정상 종료**한다. 프레임당 시간이 갑자기 빨라진다(3.8초 → 1.0초). 같은 스크립트를 다시 돌리면 정상으로 나온다.
- `blender.mjs`가 이런 오류를 10건 넘게 세면 실패로 처리하고 처음부터 다시 뽑게 한다. 그래도 클립을 만든 뒤 `<shot>-strip.png`은 반드시 본다.
- 절전으로 렌더가 끊기면 같은 명령으로 이어진다. 긴 렌더 전에는 절전 시간을 확인한다.
