# [기초] 상자·구·원기둥, flat/soft 재질, 3점 조명, 카메라, 비트 트랙, 불투명 배경
# 실행: node scripts/blender.mjs blender-demo lab-basic --beats 4 --still 0,30,60
from mskit import *
S = shot()
S.look(bg='#F4EFE6', ambient='#FFFFFF', ambient_strength=0.4, samples=24)
shadow_catcher(200, strength=0.35)   # 바닥 = bg색 그대로 + 그림자만. 무광 평면은 영역광에서 멀수록 어두워져 회색 지평선이 생긴다
light('SUN', (-3, -6, 10), 3, soft=5)
box = rbox((1.6, 1.6, 1.6), (-2.4, 0, 0.8), mat=soft('#FF4D2E', rough=0.45), name='box')
ball = sphere(0.9, (0, 0, 0.9), mat=soft('#2B59FF', rough=0.3, coat=0.6), name='ball')
can = cyl(0.7, 1.8, (2.4, 0, 0.9), mat=soft('#FFC21A', rough=0.5), name='can')
three_point(key=700, target=(0, 0, 0.8))
camera((0, -9, 3.2), (0, 0, 0.9), lens=42)

track(box, 'location', 2, [[0, 4], [1, 0.8, 'exit']])                    # 떨어짐: 가속(exit)
track(ball, 'scale', 0, [[0.5, 0.001], [1.5, 1, 'overshoot']])           # 등장: 튀어나옴 — x
track(ball, 'scale', 1, [[0.5, 0.001], [1.5, 1, 'overshoot']])           #               — y
track(ball, 'scale', 2, [[0.5, 0.001], [1.5, 1, 'overshoot']])           #               — z
drive(can, 'rotation_euler', 2, lambda f, b: b * 0.8)                      # 앰비언트 회전: 함수
S.render()
