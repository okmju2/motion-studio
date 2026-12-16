"""Motion Studio 모델링·화면 도우미. mskit 위에 얹어 쓴다(mskit은 바꾸지 않는다).

    from mskit import *
    from msmodel import *

모델링: cut(파내기) · lathe(회전체) · tube(파이프) · plate(두께 있는 납작판: 열쇠·톱니) · row / ring(반복 배치)
화면:   fit_camera(글자 자리를 비우고 담기) · dolly(한 곳으로 다가가기) · framing(카메라가 움직이는 동안의 여백 측정) · light_rig(조명 세 벌)
점검:   inspect_pass() — 환경변수 MS_PASS=silhouette|clay 일 때만 재질을 덮어 형태만 본다
움직임: stepped(스톱모션처럼 N프레임마다 갱신)

절차와 기준은 .claude/skills/의 blender-modeling · blender-look · blender-reference 스킬에 있다.
"""
import bpy, math, os
from mathutils import Vector
import mskit as K

__all__ = ['cut', 'lathe', 'tube', 'plate', 'gear_outline', 'row', 'ring', 'fit_camera', 'dolly', 'view_of', 'view_path', 'framing', 'light_rig', 'inspect_pass', 'stepped']

# ───────────────────────── 모델링 ─────────────────────────
def cut(target, cutter, mat=None, edge=0.018):
    """target에서 cutter 모양을 파낸다(불리언 EXACT, 비파괴). mat을 주면 파인 안쪽 면의 재질이 된다.
    - 순서는 몸통 베벨 → 파내기 → 파낸 모서리 베벨(edge). 파내기를 몸통 베벨 앞에 두면 굵은 베벨이 구멍에 걸려
      바깥 모서리까지 망가진다(실측: 0.22 베벨이 0.04로 줄었다)
    - cutter는 파낼 면보다 밖으로 조금 나오게 둔다(면이 딱 맞으면 깨진다)
    - outline()은 cut()을 모두 끝낸 뒤에 부른다"""
    if any(m.name.startswith('outline') for m in target.modifiers): raise ValueError('outline()보다 cut()을 먼저 부른다')
    if mat:
        if mat.name not in [m.name for m in target.data.materials if m]: target.data.materials.append(mat)
        K.assign(cutter, mat)
    bpy.context.view_layer.update()
    M = target.modifiers
    m = M.new('cut', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = cutter
    try: m.solver = 'EXACT'
    except TypeError as e: print('[mskit] 불리언 solver:', e)
    try: m.material_mode = 'TRANSFER'
    except (AttributeError, TypeError): pass
    ev = M.get('cut edge')
    if edge and not ev:
        ev = M.new('cut edge', 'BEVEL'); ev.width = edge; ev.segments = 2; ev.limit_method = 'ANGLE'
        ev.angle_limit = math.radians(50); ev.harden_normals = True   # 이미 굴린 몸통 모서리(한 단 30도 이하)는 건드리지 않는다
        # 파낸 뒤에는 rbox의 harden_normals가 풀려 큰 면에 얼룩 그늘이 생긴다 → 면적이 큰 면 쪽으로 법선을 다시 맞춘다
        wn = M.new('cut normals', 'WEIGHTED_NORMAL'); wn.keep_sharp = True; wn.weight = 100; wn.mode = 'FACE_AREA'
        for x in M:
            if x.type == 'NODES' and getattr(x, 'use_pin_to_last', False): x.use_pin_to_last = False; M.move(M.find(x.name), M.find('cut normals') - 1)
    elif ev:   # 두 번째 구멍부터: 새 불리언을 모서리 베벨 앞으로. 스무스 모디파이어는 맨 뒤에 고정돼 있어 번호를 이름으로 찾는다
        M.move(M.find(m.name), M.find('cut edge'))
    cutter.hide_render = True; cutter.display_type = 'WIRE'
    if cutter.parent is None: K.parent(cutter, target)   # 물체가 움직이면 구멍도 따라간다
    return m

def _finish(o, mat, angle=40):
    bpy.context.view_layer.update()   # 장면을 비운 직후에는 지워진 물체가 목록에 None으로 남아 있다
    for x in bpy.context.view_layer.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
    try: bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception: pass
    if mat: K.assign(o, mat)
    return o

def lathe(profile, loc=(0, 0, 0), mat=None, segments=96, name='lathe'):
    """회전체(손잡이·병·전등갓·컵). profile=[(반지름, 높이), ...] 아래→위. 반지름 0이면 뾰족하게 닫힌다.
    속이 빈 그릇은 바깥을 올라갔다가 안쪽으로 내려오게 적는다. 처음과 끝이 같은 점이면 가운데가 뚫린 고리가 된다(띠·테두리)"""
    loop = len(profile) > 3 and tuple(profile[0]) == tuple(profile[-1])
    if loop: profile = profile[:-1]
    vs, rings = [], []
    for r, z in profile:
        if r <= 1e-6: rings.append([len(vs)]); vs.append((0, 0, z)); continue
        rings.append(list(range(len(vs), len(vs) + segments)))
        vs += [(r * math.cos(2 * math.pi * i / segments), r * math.sin(2 * math.pi * i / segments), z) for i in range(segments)]
    fs = []
    for a, b in zip(rings, rings[1:] + rings[:1] if loop else rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            q = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            q = list(dict.fromkeys(q))
            if len(q) >= 3: fs.append(q)
    for ends, flip in ((rings[0], True), (rings[-1], False)):
        if len(ends) > 1 and not loop: fs.append(ends[::-1] if flip else ends)
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); o.location = loc; bpy.context.scene.collection.objects.link(o)
    return _finish(o, mat)

def tube(points, r=0.05, mat=None, closed=False, smooth=True, name='tube'):
    """점들을 잇는 파이프(손잡이·전선·안테나). smooth=False면 꺾인 막대. 메시로 바꾸므로 outline·cut에 쓸 수 있다"""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 6
    cu.resolution_u = 16; cu.use_fill_caps = True
    if smooth:
        s = cu.splines.new('BEZIER'); s.bezier_points.add(len(points) - 1)
        for p, co in zip(s.bezier_points, points): p.co = co; p.handle_left_type = p.handle_right_type = 'AUTO'
    else:
        s = cu.splines.new('POLY'); s.points.add(len(points) - 1)
        for p, co in zip(s.points, points): p.co = (*co, 1)
    s.use_cyclic_u = closed
    tmp = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(tmp)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp, do_unlink=True)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return _finish(o, mat)

def plate(points, depth=0.1, loc=(0, 0, 0), bevel=0.02, mat=None, name='plate'):
    """윤곽 [(x, z), ...]을 앞뒤(y)로 두께 depth만큼 세운 판(열쇠·톱니·화살표). 원점은 윤곽의 (0, 0), 앞면은 −y.
    점은 어느 방향으로 돌아도 된다. 오목한 모양도 되지만 선이 스스로 교차하면 안 된다"""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1]))
    pts = points if area > 0 else points[::-1]; n = len(pts); h = depth / 2
    vs = [(x, -h, z) for x, z in pts] + [(x, h, z) for x, z in pts]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new(name, me); o.location = loc; bpy.context.scene.collection.objects.link(o)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50); b.harden_normals = True
    return _finish(o, mat)

def gear_outline(teeth, pitch_r, depth=None):
    """plate에 넣을 톱니 윤곽. 맞물리는 두 톱니는 pitch_r/teeth가 같아야 한다. 이 하나가 각도 0(+x)에 온다.
    중심 거리 = 두 pitch_r의 합. 상대 톱니는 맞닿는 방향에 골이 오게 반 칸 돌린다"""
    m = 2 * pitch_r / teeth; d = depth or m; P = 2 * math.pi / teeth; out = []
    for i in range(teeth):
        for a, r in ((-0.31, pitch_r - 1.15 * d), (-0.225, pitch_r), (-0.12, pitch_r + 0.9 * d), (0.12, pitch_r + 0.9 * d), (0.225, pitch_r), (0.31, pitch_r - 1.15 * d)):
            t = P * (i + a); out.append((r * math.cos(t), r * math.sin(t)))
    return out

def row(src, n, step):
    """src를 step=(x,y,z) 간격으로 n개. src가 첫 번째. 메시는 공유한다"""
    return [src] + [_copy(src, Vector(src.location) + Vector(step) * i, f'{src.name}.{i}') for i in range(1, n)]

def ring(src, n, axis='Z', center=(0, 0, 0)):
    """src를 center를 지나는 축 둘레로 n개(눈금·볼트·살). 방향도 함께 돈다. src가 첫 번째"""
    from mathutils import Matrix
    bpy.context.view_layer.update(); c = Matrix.Translation(Vector(center)); out = [src]
    for i in range(1, n):
        o = _copy(src, src.location, f'{src.name}.{i}')
        o.matrix_world = c @ Matrix.Rotation(2 * math.pi * i / n, 4, axis) @ c.inverted() @ src.matrix_world
        out.append(o)
    return out

def _copy(src, loc, name): return K.instance(src, tuple(loc), name)

# ───────────────────────── 화면 ─────────────────────────
def _extent(cam, objs):
    """화면에서 물체가 차지하는 범위(0~1, 왼쪽 위 원점). 모디파이어까지 적용한 실제 꼭짓점으로 잰다"""
    from bpy_extras.object_utils import world_to_camera_view as w2c
    sc = bpy.context.scene; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in objs:
        e = o.evaluated_get(dg); me = e.to_mesh()
        P += [w2c(sc, cam, e.matrix_world @ v.co) for v in me.vertices]; e.to_mesh_clear()
    if any(p.z <= 0 for p in P): raise ValueError('물체가 카메라 뒤에 있다. 카메라를 더 멀리 둔다')
    return min(p.x for p in P), 1 - max(p.y for p in P), max(p.x for p in P), 1 - min(p.y for p in P)

def _meshes(objs):
    if objs is None: objs = [o for o in bpy.context.scene.objects if not o.name.startswith(('shadow_catcher', 'ground'))]
    return [o for o in objs if o.type == 'MESH' and not o.hide_render]

def fit_camera(cam, objs=None, box=(0.42, 0.12, 0.94, 0.88), at=None):
    """물체가 화면의 box=(왼쪽, 위, 오른쪽, 아래, 0~1) 안에 꽉 차게 카메라 거리와 시프트를 맞춘다.
    각도와 렌즈는 그대로다. 남는 쪽이 Remotion 글자 자리다. orbit()·parent()·dolly()보다 먼저 부른다.
    움직이는 물체는 at=비트를 준다: 그 비트의 자세로 잰다. 안 주면 트랙을 적용하기 전 자리로 재서 구도가 어긋난다"""
    if cam.parent: raise ValueError('fit_camera는 orbit()/parent()보다 먼저 부른다')
    if at is not None:
        for (o, path, idx, fn) in K._SHOT._tracks:
            v = fn(K._SHOT.b2f(at), at)
            if idx is None: setattr(o, path, v)
            else: getattr(o, path)[idx] = v
    objs = _meshes(objs); d = cam.data; r = bpy.context.scene.render
    tgt = bpy.data.objects[cam['target']]; asp = r.resolution_y / r.resolution_x
    ux, uy = (1, asp) if asp <= 1 else (1 / asp, 1)     # 시프트 단위 = 화면의 긴 변
    for _ in range(12):
        x0, y0, x1, y1 = _extent(cam, objs)
        s = max((x1 - x0) / (box[2] - box[0]), (y1 - y0) / (box[3] - box[1]))
        if d.type == 'ORTHO': d.ortho_scale *= s
        else:
            bpy.context.view_layer.update(); t = tgt.matrix_world.translation
            cam.location = t + (cam.location - t) * s
        x0, y0, x1, y1 = _extent(cam, objs)
        d.shift_x += ((x0 + x1) - (box[0] + box[2])) / 2 * ux
        d.shift_y -= ((y0 + y1) - (box[1] + box[3])) / 2 * uy
    e = _extent(cam, objs); print('[mskit] fit_camera 화면 범위 ' + ' '.join(f'{v:.3f}' for v in e))
    return e

def dolly(cam, tgt, trk):
    """다가가고 물러나기. trk=[[비트, 거리 배율, (x, y, z) 또는 None, 이징?], ...]. 1 = fit_camera로 잡은 거리, 0.5 = 절반 거리.
    (x, y, z)는 볼 곳이고 None이면 처음 조준점이다. 볼 곳은 처음 조준점이 있던 화면 자리에 온다(시프트 유지).
    fit_camera 뒤에 부른다. orbit()과 함께 쓸 수 있다"""
    t0 = tuple(tgt.location); d0 = tuple(cam.location[i] - t0[i] for i in range(3))
    T = [[k[0], (k[1],) + tuple(k[2] or t0)] + list(k[3:4]) for k in trk]
    for i in range(3):
        K.drive(tgt, 'location', i, lambda f, b, i=i: K.value_at(T, b)[1 + i])
        K.drive(cam, 'location', i, lambda f, b, i=i: K.value_at(T, b)[1 + i] + d0[i] * K.value_at(T, b)[0])

def view_of(cam):
    """지금 카메라의 구도를 값으로 꺼낸다(위치·볼 곳·시프트·렌즈). 두 샷이 같은 구도를 나눠 쓸 때 model.py에 상수로 적어 둔다"""
    bpy.context.view_layer.update(); d = cam.data; t = bpy.data.objects[cam['target']].matrix_world.translation
    r = lambda v: tuple(round(x, 4) for x in v)
    return dict(loc=r(cam.matrix_world.translation), tgt=r(t), shift=r((d.shift_x, d.shift_y)), lens=round(d.lens, 3))

def view_path(cam, tgt, trk):
    """구도에서 구도로 옮겨 간다. trk=[[비트, view, 이징?], ...]. 앞 샷의 마지막 view = 뒤 샷의 첫 view로 두면 컷이 보이지 않는다.
    orbit()·dolly()와 함께 쓰지 않는다"""
    if cam.parent: raise ValueError('view_path는 orbit()한 카메라에 쓸 수 없다')
    flat = lambda v: tuple(v['loc']) + tuple(v['tgt']) + tuple(v['shift']) + (v['lens'],)
    T = [[k[0], flat(k[1])] + list(k[2:3]) for k in trk]
    for i in range(3):
        K.drive(cam, 'location', i, lambda f, b, i=i: K.value_at(T, b)[i])
        K.drive(tgt, 'location', i, lambda f, b, i=i: K.value_at(T, b)[3 + i])
    for j, p in ((6, 'shift_x'), (7, 'shift_y'), (8, 'lens')):
        K.drive(cam.data, p, None, lambda f, b, j=j: K.value_at(T, b)[j])

def framing(S, objs=None, margin=0.04, samples=9):
    """카메라와 물체가 움직이는 동안 물체가 화면 여백(margin)을 넘는지 잰다. 트랙을 모두 단 뒤 S.render() 직전에 부른다"""
    S.bake(); sc = S.scene; objs = _meshes(objs); worst = [1, 1, 0, 0]; bad = []
    for f in sorted({round(i * (S.frames - 1) / max(1, samples - 1)) for i in range(samples)}):
        sc.frame_set(f); e = _extent(sc.camera, objs)
        worst = [min(worst[0], e[0]), min(worst[1], e[1]), max(worst[2], e[2]), max(worst[3], e[3])]
        if min(e[0], e[1], 1 - e[2], 1 - e[3]) < margin: bad.append(f)
    sc.frame_set(0)
    print('[mskit] framing 전체 범위 ' + ' '.join(f'{v:.3f}' for v in worst) + (f' · 여백 {margin} 미만 프레임 {bad}' if bad else ' · 여백 OK'))
    return worst, bad

_RIGS = {  # 해: (세기, 방위°, 고도°, 부드러움°, 색), 필, 림 = (카메라 기준 방위°, 높이 배수, 세기, 색)
    'product': dict(sun=(3.0, -40, 50, 12, '#FFF4E6'), fill=(55, 0.5, 0.10, '#DDE8FF'), rim=(160, 1.1, 0.22, '#FFFFFF')),
    'graphic': dict(sun=(4.0, -45, 48, 1, '#FFFFFF'), fill=None, rim=None),
    'dusk':    dict(sun=(2.6, -75, 18, 4, '#FFB070'), fill=(60, 0.6, 0.10, '#7FA0E0'), rim=(150, 0.9, 0.45, '#9DB8FF')),
}
def light_rig(kind='product', cam=None, size=3.0, target=(0, 0, 1)):
    """조명 한 벌. 방위는 카메라 기준(−는 왼쪽, 180은 물체 뒤). size는 물체의 대략적인 지름(m).
    product: 큰 소프트박스 느낌 + 림 · graphic: 또렷한 해 하나(toon·facet용) · dusk: 낮고 따뜻한 해 + 찬 림
    바닥 그림자는 해가 만든다. shadow_catcher와 모형을 먼저 만든 뒤 부른다(필·림이 바닥을 비추지 않게 빼 준다). S.look의 ambient_strength는 0.2~0.4에서 시작한다"""
    R = _RIGS[kind]; cam = cam or bpy.context.scene.camera; bpy.context.view_layer.update()
    v = cam.matrix_world.translation - Vector(target); base = math.atan2(v.y, v.x); out = []
    def at(az, el_dist, h): a = base + math.radians(az); return (target[0] + math.cos(a) * el_dist, target[1] + math.sin(a) * el_dist, target[2] + h)
    e, az, el, soft, c = R['sun']; d = size * 4
    out.append(K.light('SUN', at(az, d * math.cos(math.radians(el)), d * math.sin(math.radians(el))), e, c, target=target, soft=soft, name='key'))
    # mskit의 그림자 받이는 해를 흰색으로 보고 바닥 밝기를 계산한다. 색 있는 해는 휘도가 낮아 바닥 전체가 그림자로 깔리고 지평선 띠가 생긴다
    # → 색의 휘도를 1로 맞추고 그만큼 세기를 줄인다(보이는 빛은 같고 계산만 맞는다)
    L = out[0].data; lum = 0.2126 * L.color[0] + 0.7152 * L.color[1] + 0.0722 * L.color[2]
    L.color = [v / lum for v in L.color]; L.energy *= lum
    for nm in ('fill', 'rim'):
        if R[nm]:
            az, h, k, c = R[nm]; dist = size * 1.8
            L = K.light('AREA', at(az, dist, size * h), 60 * k * dist * dist, c, size=size, target=target, name=nm)
            if nm == 'rim': L.data.specular_factor = 0.25   # 윗면에 하얗게 날아간 반사가 생기지 않게
            _skip_catcher(L, nm); out.append(L)
    return out

def _skip_catcher(L, nm):
    """필·림이 그림자 받이를 비추면 그 자리 그림자가 지워진다 → 라이트 링킹으로 바닥만 뺀다"""
    floor = [o for o in bpy.context.scene.objects if o.name.startswith('shadow_catcher')]
    if not floor: return
    c = bpy.data.collections.new('link ' + nm)
    for o in floor: c.objects.link(o)
    for co in c.collection_objects: co.light_linking.link_state = 'EXCLUDE'
    L.light_linking.receiver_collection = c

# ───────────────────────── 점검·움직임 ─────────────────────────
def inspect_pass():
    """S.render() 직전에 항상 불러 둔다. 환경변수 MS_PASS가 없으면 아무것도 하지 않는다.
    silhouette: 검은 한 색 → 윤곽만으로 무엇인지 읽히나 · clay: 회색 한 재질 → 면과 빛만으로 형태가 서나"""
    p = os.environ.get('MS_PASS')
    if not p: return
    if p not in ('silhouette', 'clay'): raise ValueError('MS_PASS는 silhouette 또는 clay')
    if '--still' not in os.sys.argv: raise RuntimeError('MS_PASS는 --still과 함께만 쓴다(클립을 점검용 그림으로 덮어쓰지 않도록)')
    for o in bpy.context.scene.objects:
        if o.name.startswith('shadow_catcher') and p == 'silhouette': o.hide_render = True
        if o.type != 'MESH' or o.name.startswith('shadow_catcher'): continue
        for m in list(o.modifiers):
            if m.name.startswith('outline'): o.modifiers.remove(m)
        m = K.flat('#000000', 'inspect') if p == 'silhouette' else K.soft('#B8B4AC', 0.7, name='inspect')
        if not o.data.materials: o.data.materials.append(m)
        for i in range(len(o.data.materials)): o.data.materials[i] = m
    print(f'[mskit] 점검 패스: {p}')

def stepped(trk, every=2):
    """track 대신 drive에 넣는 함수: N프레임마다 한 번만 갱신한다(클레이·종이 스톱모션 느낌).
    drive(o, 'rotation_euler', 2, stepped([[0, 0], [4, 1, 'move']]))  — 카메라에는 쓰지 않는다"""
    return lambda f, b: K.value_at(trk, K._SHOT.f2b(f // every * every))
