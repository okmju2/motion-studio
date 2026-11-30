# stack: 파란 바닥 위로 블록이 한 박에 하나씩 떨어져 쌓인다. 떨어질 때 가속(exit), 착지 때 찌그러졌다 복원
from mskit import *
S = shot()
BG = '#2B59FF'
S.look(bg=BG, ambient='#FFFFFF', ambient_strength=0.3, samples=24)
shadow_catcher(80, strength=0.45)          # 불투명 모드에서도 투명부는 bg 색 그대로, 그림자만 진해진다
light('SUN', (-5, -6, 12), 4, soft=4)
D = (-0.3, -0.55, 0.78)
P = {
    'red':    facet('#FF8A6E', '#B82D17', '#FF4D2E', dir=D),
    'yellow': facet('#FFE48A', '#C98F00', '#FFC21A', dir=D),
    'cream':  facet('#FFFFFF', '#CFC6B6', '#F4EFE6', dir=D),
    'ink':    facet('#5A5752', '#141414', '#2E2C29', dir=D),
}
blocks = [('ink', (3.2, 3.2, 1.0)), ('red', (2.6, 2.6, 1.3)), ('cream', (2.0, 2.0, 0.9)), ('yellow', (1.4, 1.4, 1.4))]
z = 0.0
for i, (c, s) in enumerate(blocks):
    b = anchor_bottom(rbox(s, (0, 0, z + s[2] / 2), bevel=0.07, mat=P[c], name=f'blk{i}'))
    land = 1.2 + i * 1.0                                    # 착지 비트
    b.rotation_euler[2] = 0.18 * (1 if i % 2 else -1)      # 블록마다 살짝 엇갈려 쌓인 맛
    track(b, 'location', 2, [[land - 0.7, z + 9], [land, z, 'exit']])
    track_xyz(b, 'scale', [[land, (1, 1, 1)], [land + 0.12, (1.1, 1.1, 0.8), 'linear'], [land + 0.9, (1, 1, 1), 'overshoot']])
    z += s[2]

cam, tgt = camera((9, -11, 6.5), (0, 0, 2.3), lens=44)
piv = orbit(cam)
track(piv, 'rotation_euler', 2, [[0, -0.25], [9, 0.25, 'move']])     # 장면 내내 천천히 공전
S.render()
