# [모델링] 파내기·회전체·파이프·반복 배치 + 셀 셰이딩. 글자 자리(왼쪽)를 비우고 담는다
# 실행: node scripts/blender.mjs blender-demo lab-model --beats 6 --still 0,48,95
# 형태 점검: MS_PASS=silhouette node scripts/blender.mjs blender-demo lab-model --beats 6 --still 0   (clay도 된다)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from radio import *
S = shot()
S.look(transparent=True, ambient='#FFFFFF', ambient_strength=0.25, samples=24)
shadow_catcher(60, strength=0.3)
t = lambda a, b: toon(a, b, cut=0.4)
P = build(dict(body=t('#E4572E', '#A9361A'), inner=t('#3A2A22', '#231812'), trim=t('#F6E7C8', '#CDB68B'), dark=t('#2A211C', '#16110E'), dial=t('#FFD27A', '#D79A35')), line='#16110E')
cam, tgt = camera((4.2, -9, 4.2), (0, 0, 1.3), lens=60)
fit_camera(cam, box=(0.44, 0.14, 0.92, 0.84))
light_rig('graphic', cam)
piv = orbit(cam); track(piv, 'rotation_euler', 2, [[0, -0.12], [6, 0.12, 'linear']])
track(P['knobs'][0], 'rotation_euler', 1, [[1, 0], [2, 1.6, 'overshoot']])
track(P['needle'], 'location', 0, [[1, 0.66], [2.2, 1.2, 'move']])
framing(S); inspect_pass()
S.render()
