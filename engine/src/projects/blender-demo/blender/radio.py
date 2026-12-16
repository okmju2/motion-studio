# 모델링 예제 모형: 탁상 라디오. 큰 덩어리 → 파낸 면 → 작은 부품 순서로 짓는다(lab-model·lab-look이 함께 쓴다)
from mskit import *
from msmodel import *

def build(M, line=None):
    """M = {body, inner, trim, dark, dial}: 재질. line=외곽선 색(None이면 없음). 반환: {부위: 오브젝트}"""
    P = {}
    # 1단계: 윤곽을 만드는 덩어리
    body = P['body'] = rbox((3.2, 1.3, 1.9), (0, 0, 1.1), bevel=0.22, segments=6, mat=M['body'], name='body')
    P['handle'] = tube([(-1.1, 0, 1.95), (-1.02, 0, 2.38), (-0.7, 0, 2.6), (0.7, 0, 2.6), (1.02, 0, 2.38), (1.1, 0, 1.95)], 0.075, M['trim'], name='handle')
    # 2단계: 파낸 면. 빛과 그늘이 갈리는 곳
    cut(body, rbox((1.72, 0.3, 1.36), (-0.6, -0.65, 1.1), bevel=0.0, name='c_grille'), M['inner'])
    cut(body, rbox((0.92, 0.2, 0.5), (0.95, -0.65, 1.53), bevel=0.0, name='c_window'), M['dial'])
    # 3단계: 반복되는 작은 부품
    P['bars'] = row(rbox((0.09, 0.1, 1.36), (-1.36, -0.58, 1.1), bevel=0.03, mat=M['trim'], name='bar'), 9, (0.19, 0, 0))
    P['needle'] = rbox((0.035, 0.05, 0.42), (0.95, -0.57, 1.53), bevel=0.0, mat=M['trim'], name='needle')
    P['ticks'] = row(rbox((0.02, 0.02, 0.12), (0.6, -0.56, 1.66), bevel=0.0, mat=M['dark'], name='tick'), 8, (0.1, 0, 0))
    knobs = []
    for i, x in enumerate((0.68, 1.22)):
        k = lathe([(0, 0), (0.2, 0), (0.2, 0.2), (0.17, 0.24), (0, 0.24)], (x, -0.64, 0.78), M['trim'], name=f'knob{i}')
        k.rotation_euler = (math.radians(90), 0, 0)
        m = rbox((0.025, 0.12, 0.02), (0, 0.07, 0.245), bevel=0, mat=M['dark'], name=f'mark{i}'); m.parent = k
        knobs.append(k)
    P['knobs'] = knobs
    P['feet'] = row(cyl(0.14, 0.16, (-1.2, 0, 0.08), bevel=0.03, mat=M['dark'], name='foot'), 2, (2.4, 0, 0))
    ant = P['antenna'] = tube([(0, 0, 0), (0, 0, 1.5)], 0.03, M['trim'], smooth=False, name='antenna')
    tip = sphere(0.07, (0, 0, 1.5), M['trim'], 'tip'); tip.parent = ant
    ant.location = (1.35, 0.35, 1.95); ant.rotation_euler = (0, math.radians(24), 0)
    if line:
        for o in list(bpy.context.scene.objects):
            if o.type == 'MESH' and not o.hide_render and o.name != 'shadow_catcher' and not o.name.startswith(('tick', 'mark', 'needle')): outline(o, 0.022, line)
        # 맞닿는 곳은 외곽선 껍질이 상대 물체 속에 묻혀 선이 끊긴다 → 조금 큰 먹색 판을 사이에 끼워 접점 선을 그린다
        seat = lambda r, d, loc, rot=(0, 0, 0): setattr(cyl(r, d, loc, bevel=0, mat=flat(line), name='seat'), 'rotation_euler', rot)
        for x in (0.68, 1.22): seat(0.222, 0.03, (x, -0.655, 0.78), (math.radians(90), 0, 0))
        for x in (-1.1, 1.1): seat(0.1, 0.03, (x, 0, 2.055))
        seat(0.055, 0.03, (1.39, 0.35, 2.045))
    return P
