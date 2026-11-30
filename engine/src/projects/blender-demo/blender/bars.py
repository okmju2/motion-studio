# bars: 아이소메트릭 3톤 막대가 바닥에서 차례로 솟는다. 투명 배경 + 그림자만 → Remotion bg 위에 합성
from mskit import *
S = shot()
S.look(transparent=True, ambient='#FFFFFF', ambient_strength=0.3, samples=24)   # 발광 재질이라 샘플은 그림자 품질에만 쓰인다
shadow_catcher(80, strength=0.35)
light('SUN', (-4, -9, 12), 4, soft=4)          # 그림자를 드리울 해. facet 재질은 발광이라 색은 그대로

# 면 방향 3톤(윗면 밝게·정면 원색·옆면 어둡게). 빛 방향: 아이소 카메라 기준 +x 면이 옆면
D = (-0.3, -0.55, 0.78)
P = {
    'red':    facet('#FF8A6E', '#B82D17', '#FF4D2E', dir=D),
    'blue':   facet('#7D97FF', '#1A36A8', '#2B59FF', dir=D),
    'yellow': facet('#FFE48A', '#C98F00', '#FFC21A', dir=D),
    'ink':    facet('#5A5752', '#141414', '#2E2C29', dir=D),
}
data = [('ink', 2.0), ('blue', 3.1), ('yellow', 2.5), ('red', 4.6), ('blue', 5.8)]
for i, (c, h) in enumerate(data):
    b = anchor_bottom(rbox((1.3, 1.3, h), (i * 1.7, 0, h / 2), bevel=0.06, mat=P[c], name=f'bar{i}'))
    at = 1.0 + i * 0.4                                      # 비트: 0.4박 간격으로 연달아
    track(b, 'scale', 2, [[at, 0.001], [at + 1.4, 1, 'overshoot']])

# 막대 무리를 화면 오른쪽 절반에 두려고 카메라 목표를 화면 왼쪽 방향(-x-y 대각)으로 민다
cx = 2 * 1.7
cam, tgt = iso_camera(scale=18, target=(cx - 1.7, -1.7, 1.9))
track(cam.data, 'ortho_scale', None, [[0, 18], [8, 16.2, 'move']])   # 장면 내내 천천히 다가간다
S.render()
