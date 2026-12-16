# [룩] 같은 모형·같은 카메라에서 조명 한 벌만 바꿔 비교한다(한 번에 변수 하나)
# 실행: MS_RIG=product node scripts/blender.mjs blender-demo lab-look --beats 4 --still 0   (product | graphic | dusk)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from radio import *
S = shot(); kind = os.environ.get('MS_RIG', 'product')
bg, amb = {'product': ('#EDE6DA', 0.35), 'graphic': ('#EDE6DA', 0.25), 'dusk': ('#2A2F45', 0.5)}[kind]
S.look(bg=bg, ambient=bg if kind == 'dusk' else '#FFFFFF', ambient_strength=amb, samples=32)
shadow_catcher(60, strength=0.35, hexc='#1A1410')
P = build(dict(body=soft('#E4572E', 0.45), inner=soft('#2B201A', 0.8), trim=soft('#F1E2C2', 0.4), dark=soft('#1C1613', 0.6), dial=soft('#FFD27A', 0.5)))
cam, tgt = camera((4.2, -9, 4.2), (0, 0, 1.3), lens=85)
fit_camera(cam, box=(0.2, 0.12, 0.8, 0.86))
light_rig(kind, cam)
inspect_pass()
S.render()
