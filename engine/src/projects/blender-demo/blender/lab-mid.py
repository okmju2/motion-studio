# [중급] 셀 셰이딩 + 외곽선, 한글 3D 글자, 투명 배경 + 그림자 받이, 카메라 공전
# 실행: node scripts/blender.mjs blender-demo lab-mid --beats 4 --still 0,60
from mskit import *
S = shot()
S.look(transparent=True, ambient='#FFFFFF', ambient_strength=0.25, samples=24)
shadow_catcher(60, strength=0.4)
light('SUN', (4, -6, 9), 3.5, soft=3)
a = rbox((1.8, 1.8, 1.8), (-1.6, 0, 0.9), mat=toon('#FF4D2E', '#B82D17', cut=0.35), name='toon'); outline(a, 0.035, '#141414')
b = sphere(1.0, (1.6, 0, 1.0), mat=toon('#FFC21A', '#C98F00', cut=0.35), name='toonball'); outline(b, 0.035, '#141414')
t = text3d('입체', size=1.4, depth=0.3, bevel=0.02, loc=(0, 0.8, 2.9), mat=facet('#FF8A6E', '#B82D17', '#141414', dir=(0.25, -0.75, 0.6), cuts=(0.25, 0.9)))   # 정면=먹, 두께=주홍(윗면 밝게·옆면 어둡게)
cam, tgt = camera((0, -10, 3.5), (0, 0, 1.4), lens=40)
piv = orbit(cam)
track(piv, 'rotation_euler', 2, [[0, -0.35], [4, 0.35, 'move']])
S.render()
