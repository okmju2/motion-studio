# Blender 레시피 — 기초에서 고급까지

모든 레시피는 `engine/src/projects/blender-demo/blender/`에 **실행 가능한 파일**로 있다. 문서보다 파일이 정답이다. 실행 명령은 각 파일 첫 줄에 있다.

| 파일 | 단계 | 확인한 것 |
| --- | --- | --- |
| `lab-basic.py` | 기초 | 프리미티브, soft 재질, 3점 조명, 비트 트랙, 함수 구동 회전 |
| `lab-mid.py` | 중급 | 셀 셰이딩 + 외곽선, 한글 3D 글자, 투명 배경 + 그림자 받이, 공전 카메라 |
| `lab-adv.py` | 고급 | 지오메트리 노드, 리지드바디, 유리·발광 + 블룸, 경로 이동, 모션 블러 |
| `bars.py` | 실전 | 아이소메트릭 3톤 막대, 바닥에서 자라기, 투명 합성 |
| `stack.py` | 실전 | 낙하(exit) → 찌그러짐 → 복원(overshoot), 불투명 배경 + 그림자 |

## 1. 기초

### 샷의 뼈대
```python
from mskit import *
S = shot()                                   # 크기·fps·bpm·길이는 실행기가 timeline.json에서 넘긴다
S.look(bg='#F4EFE6', samples=24)             # Standard 색관리, 배경, EEVEE 샘플
# ... 오브젝트·조명·카메라·트랙 ...
S.render()                                   # 트랙 굽기 → 그림자 받이 보정 → 물리 → 렌더
```

### 형태
| 함수 | 메모 |
| --- | --- |
| `rbox(size, loc, bevel=0.08)` | 모서리 굴린 상자. 베벨 없는 상자는 빛을 못 잡아 CG 티가 난다 |
| `sphere(r, loc)` · `cyl(r, depth, loc)` · `torus(R, r, loc)` | 스무스 처리됨 |
| `plane(size, loc, mat)` | 바닥 |
| `instance(src, loc)` | 메시 공유 복제. 수백 개까지 |
| `empty(loc)` · `parent(child, par)` | 묶어서 움직일 축 |

### 재질 (색은 항상 theme hex)
| 함수 | 모양 | 조명 영향 |
| --- | --- | --- |
| `flat(hex)` | 완전 평면 색. 단독으로 쓰면 실루엣만 남아 입체가 사라진다 | 없음 |
| `soft(hex, rough, metal, coat)` | 클레이·플라스틱 | 있음 → 화면 색이 hex와 달라진다 |

### 카메라와 빛
- `camera(loc, target, lens)` — target은 좌표 또는 오브젝트. Track To 제약으로 항상 바라본다. 망원(lens 60~85)은 원근이 납작해 그래픽적, 광각(24~35)은 역동적.
- `three_point(key, ratio, rim)` — 키(따뜻) + 필(차갑게·약하게) + 림(뒤 윤곽).
- `light('SUN', loc, energy, soft=각도)` — 해는 위치가 아니라 **방향**만 의미 있다. 그림자 받이를 쓰면 필수.

### 움직임
```python
track(obj, 'location', 2, [[0, 4], [1, 0.8, 'exit']])         # 한 축
track_xyz(obj, 'scale', [[0, (0,0,0)], [1, (1,1,1), 'overshoot']])  # 세 축 한 번에
track(cam.data, 'lens', None, [[0, 35], [4, 50, 'move']])    # 스칼라 속성 (idx=None)
track_input(mat_node.inputs['Strength'], [[0, 0], [1, 6]])   # 셰이더 입력
drive(obj, 'rotation_euler', 2, lambda f, b: b * 0.8)          # 함수: f=프레임, b=비트
drive(obj, 'location', 2, lambda f, b: 0.3 * pulse(b, every=1)) # 키트 usePulse와 같은 펄스
```
이징 이름의 용도는 키트와 같다: 등장 enter/settle · 퇴장 exit · 화면 안 이동 move · 극적 swift · 강조 overshoot(남용 금지) · 준비 anticipate · 앰비언트 linear. **떨어지는 물체는 exit(가속)**, 멈추는 물체는 enter(감속)다.

## 2. 중급

### 평면 그래픽 감성의 3D — `facet`
```python
D = (-0.3, -0.55, 0.78)                 # 아이소 카메라 기준: 윗면=밝게, 정면(-y)=원색, 옆면(+x)=어둡게
red = facet('#FF8A6E', '#B82D17', '#FF4D2E', dir=D)   # (윗면, 옆면, 정면)
```
조명과 무관하게 면 방향으로 세 가지 hex만 칠한다 → 렌더마다 동일, 테마 색 그대로. 밝은/어두운 톤은 art-director가 style에 같이 정한다(원색 기준 밝은 면 +35% 명도, 어두운 면 −30% 정도가 무난했다).

### 그림자 받이 — 투명 배경 위 진짜 그림자
```python
S.look(transparent=True, ambient='#FFFFFF', ambient_strength=0.3)
shadow_catcher(80, strength=0.35)      # 그림자 최대 진하기 0~1, hexc로 그림자 색(기본 검정)
light('SUN', (-4, -9, 12), 4, soft=4)  # 해가 없으면 바닥 전체가 그림자가 된다
```
- 투명 모드: 바닥 알파 0, 그림자만 반투명 → Remotion 배경 위에 얹는다(`bars.py`).
- 불투명 모드: 바닥이 bg와 정확히 같은 색, 그림자만 진해진다(`stack.py`). 지평선 경계가 안 보인다.

### 바닥 기준으로 자라기·찌그러지기
```python
b = anchor_bottom(rbox((1.3, 1.3, h), (x, 0, h/2), mat=red))
track(b, 'scale', 2, [[at, 0.001], [at + 1.4, 1, 'overshoot']])            # 바닥에서 솟음
track_xyz(b, 'scale', [[land, (1,1,1)], [land+0.12, (1.1,1.1,0.8), 'linear'], [land+0.9, (1,1,1), 'overshoot']])  # 착지 스쿼시
```
스케일 0은 법선이 깨지므로 0.001. 이때 **윗면이 납작한 색 타일로 보인다**(bars 첫 프레임: 막대 자리에 타일이 깔려 있다가 솟는다). 자리 표시로 쓰면 좋고, 안 보여야 하면 `drive(b, 'hide_render', None, lambda f, bt: bt < at)`로 솟기 전까지 숨긴다.

### 카메라 연출
```python
cam, tgt = iso_camera(scale=18, target=(x, y, z))   # 진짜 아이소메트릭(직교). 인포그래픽
track(cam.data, 'ortho_scale', None, [[0, 18], [8, 16.2, 'move']])   # 직교 카메라의 '줌'
piv = orbit(cam); track(piv, 'rotation_euler', 2, [[0, -0.25], [8, 0.25, 'move']])  # 공전
camera(..., dof=2.8)                                  # 피사계 심도(f값). 대상 = target
```
직교 카메라 구도 옮기기: 화면 오른쪽 = 월드 (+x+y) 대각. 대상을 화면 오른쪽에 두려면 target을 (−k, −k, 0)만큼 민다.

### 셀 셰이딩·외곽선
```python
m = toon('#FF4D2E', '#B82D17', cut=0.35)    # 두 단계. 드리운 그림자도 그늘색이 된다
outline(obj, 0.035, '#141414')               # 뒤집힌 껍질. 프리스타일보다 빠르다
```
`cut`은 키라이트 세기에 따라 바뀐다 → still로 맞춘다. 흔들리면 `facet`. 평평한 면만 있는 상자는 정면이 모두 해를 받아 한 톤으로 보일 수 있다 — 셀 셰이딩은 구·원기둥처럼 곡면에서 두 톤이 잘 산다(lab-mid).

### 한글 3D 글자
```python
t = text3d('입체', size=1.4, depth=0.3, bevel=0.02, weight='Black', loc=(0, 0.8, 2.9),
           mat=facet('#FF8A6E', '#B82D17', '#141414', dir=(0.25, -0.75, 0.6), cuts=(0.25, 0.9)))  # 정면 먹 + 주홍 두께
```
기본으로 카메라(−Y)를 향해 세워진다. 쌓이는 글자 블록처럼 **오브젝트로서의 글자**에만. 정보 카피는 Remotion `T`.

## 3. 고급

### 지오메트리 노드 — 수백~수천 개를 하나의 오브젝트로
`lab-adv.py`의 city 블록: Grid → Mesh to Points → Instance on Points(Cube, 바닥 원점으로 Transform) → Noise로 Z 스케일 → Realize → Set Material. **Value 노드를 트랙**하면(`track(value_node.outputs[0], 'default_value', None, ...)`) 노이즈가 흘러 물결친다.
- 노드 그룹 입출력은 `ng.interface.new_socket(name, in_out='INPUT'|'OUTPUT', socket_type='NodeSocketGeometry')`.
- 노드를 만들 땐 `bl_idname`(`GeometryNodeMeshGrid` 등), 소켓은 이름으로 찾되 없는 이름이면 `[i.name for i in node.inputs]`로 확인.
- 머티리얼은 Set Material 노드에 직접 넣는다.

### 리지드바디
```python
floor = rbox((30,30,1), (0,0,-0.5), bevel=0); rigid(floor, 'PASSIVE', 'BOX')
ball = sphere(0.9, (0,0,6)); rigid(ball, 'ACTIVE', 'SPHERE', bounce=0.6)
hammer = rbox(...); rigid(hammer, 'ACTIVE', 'BOX', animated=True)   # 키로 움직여 다른 것을 민다
```
`S.render()`가 0프레임부터 시뮬레이션을 채운다. 결과는 같은 스크립트면 매번 같다. 물리로는 "착지 비트"를 정확히 맞추기 어렵다 → 소리·글자를 맞춰야 하면 시뮬레이션 후 strip으로 실제 착지 프레임을 찾아 sfx 비트를 거기에 맞추거나, 물리 대신 `track`의 exit→overshoot를 쓴다.

### 셰이프 키 — 형태 변형
```python
o.shape_key_add(name='Basis'); k = o.shape_key_add(name='squash')
for v in k.data: v.co.z *= 0.3
track(k, 'value', None, [[0, 0], [1, 1, 'enter']])
```

### 경로 따라 이동
```python
bpy.ops.curve.primitive_bezier_circle_add(radius=3.2); ring = bpy.context.object
c = obj.constraints.new('FOLLOW_PATH'); c.target = ring; c.use_fixed_location = True
track(c, 'offset_factor', None, [[0, 0], [6, 1, 'linear']])   # 0→1 = 한 바퀴
```
`use_curve_follow=True`면 진행 방향으로 몸을 돌린다.

### 발광·블룸·유리·모션 블러
```python
S.look(..., raytrace=True, motion_blur=0.5)   # raytrace: 유리·반사. motion_blur: 셔터(0.5 = 180°)
glow('#FF4D2E', 6)                            # 발광 세기 >1 이어야 블룸이 걸린다
bloom(threshold=1.0, size=0.6, strength=0.9)  # 컴포지터 Glare(Bloom)
glass('#DDE8FF', rough=0.02)                  # EEVEE는 근사. 굴절이 주제면 S.look(engine='CYCLES') — 4배 이상 느리다
```
모션 블러는 빠른 낙하·회전에서 프레임 끊김을 없앤다. 단 Remotion 위에서 추가 블러를 또 걸지 않는다.

### 에셋 가져오기 (GUI Blender + MCP가 켜져 있을 때만)
MCP for Blender의 `search_assets`/`import_asset`(Poly Haven CC0, Poly Pizza 로우폴리)로 모델·HDRI를 받아 `.blend`로 저장한 뒤, 샷 스크립트에서 `bpy.ops.wm.append`로 불러온다. 크기가 제각각이라 바운딩 박스로 정규화한다. 라이선스(CC-BY는 크레딧)를 `정보.md`에 적는다.
