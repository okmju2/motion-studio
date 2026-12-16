"""Motion Studio Blender kit — Blender 5.x 헤드리스용 도우미.

샷 스크립트(src/projects/<id>/blender/<shot>.py)는 이렇게 시작한다.

    from mskit import *
    S = shot()                       # 실행기(scripts/blender.mjs)가 넘긴 크기·fps·bpm·길이를 읽는다
    S.look(bg='#101010')             # 색관리 Standard, 배경, 렌더 품질
    box = rbox(size=(2, 2, 2), mat=flat('#FF5B2E'))
    track(box, 'location', 2, [[0, -3], [1, 0, 'enter']])   # 키트 useTrack과 같은 [비트, 값, 이징]
    S.render()

원칙
- 시간은 비트로 쓴다(키트와 같은 b2f). 상태는 프레임마다 계산해 LINEAR 키로 굽는다 → Remotion과 같은 이징 곡선.
- 색은 theme.ts의 hex를 그대로 넘긴다. 내부에서 sRGB→linear 변환하고 view transform을 Standard로 둬서
  flat() 재질은 hex와 같은 화면 색이 나온다(AgX/Filmic 기본값은 원색을 빼므로 쓰지 않는다).
- 노드는 이름이 아니라 type으로 찾는다(이름은 언어 설정에 따라 바뀐다).
"""
import bpy, math, os, sys, json, time

# ───────────────────────── 인자 ─────────────────────────
def _args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = {}
    i = 0
    while i < len(a):
        if a[i].startswith('--'):
            k = a[i][2:]
            v = a[i + 1] if i + 1 < len(a) and not a[i + 1].startswith('--') else True
            o[k] = v
            i += 2 if v is not True else 1
        else:
            i += 1
    return o

ARGS = _args()
HERE = os.path.dirname(os.path.abspath(__file__))
FONT_DIR = os.path.join(HERE, '..', 'node_modules', 'pretendard', 'dist', 'public', 'static')

# ───────────────────────── 이징 (kit/ease.ts와 같은 값) ─────────────────────────
def _bezier(x1, y1, x2, y2):
    def bx(t): return 3 * x1 * (1 - t) ** 2 * t + 3 * x2 * (1 - t) * t * t + t ** 3
    def by(t): return 3 * y1 * (1 - t) ** 2 * t + 3 * y2 * (1 - t) * t * t + t ** 3
    def dx(t): return 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * (1 - t) * t + 3 * (1 - x2) * t * t
    def f(x):
        if x <= 0: return 0.0
        if x >= 1: return 1.0
        t = x
        for _ in range(8):  # 뉴턴
            d = dx(t)
            if abs(d) < 1e-6: break
            t -= (bx(t) - x) / d
        lo, hi = 0.0, 1.0
        if not (0 <= t <= 1) or abs(bx(t) - x) > 1e-5:  # 이분법 보정
            t = x
            for _ in range(40):
                if bx(t) < x: lo = t
                else: hi = t
                t = (lo + hi) / 2
        return by(t)
    return f

EASE = {
    'enter': _bezier(0.16, 1, 0.3, 1), 'settle': _bezier(0.22, 1, 0.36, 1), 'exit': _bezier(0.7, 0, 0.84, 0),
    'move': _bezier(0.76, 0, 0.24, 1), 'swift': _bezier(0.87, 0, 0.13, 1), 'overshoot': _bezier(0.34, 1.4, 0.64, 1),
    'anticipate': _bezier(0.5, -0.4, 0.2, 1), 'linear': lambda t: t,
}

def value_at(trk, b):
    """키트 useTrack과 같은 규칙. trk=[[beat, value, ease?], ...] — value는 숫자 또는 튜플"""
    if not isinstance(trk, (list, tuple)) or not trk or not isinstance(trk[0], (list, tuple)):
        return trk
    def lerp(a, c, p):
        if isinstance(a, (list, tuple)): return tuple(x + (y - x) * p for x, y in zip(a, c))
        return a + (c - a) * p
    if b <= trk[0][0]: return trk[0][1]
    for i in range(1, len(trk)):
        if b <= trk[i][0]:
            b0, v0 = trk[i - 1][0], trk[i - 1][1]
            b1, v1 = trk[i][0], trk[i][1]
            e = trk[i][2] if len(trk[i]) > 2 else 'move'
            return lerp(v0, v1, EASE[e]((b - b0) / (b1 - b0)))
    return trk[-1][1]

def pulse(b, every=1, decay=4, offset=0):
    """키트 usePulse와 같다"""
    b -= offset
    if b < 0: return 0.0
    ph = (b / every) % 1
    return min(1, ph / 0.14) * math.exp(-decay * max(0, ph - 0.14))

# ───────────────────────── 색 ─────────────────────────
def lin(hexstr, a=1.0):
    """'#FF5B2E' → linear RGBA. 셰이더 입력은 linear다"""
    h = hexstr.lstrip('#')
    def c(v):
        v = int(v, 16) / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (c(h[0:2]), c(h[2:4]), c(h[4:6]), a)

# ───────────────────────── 샷 ─────────────────────────
class Shot:
    def __init__(self):
        A = ARGS
        self.fps = int(A.get('fps', 30)); self.bpm = float(A.get('bpm', 120))
        self.w = int(A.get('w', 1920)); self.h = int(A.get('h', 1080))
        self.frames = int(A.get('frames', 90))
        self.out = A.get('out', os.path.join(os.getcwd(), 'blender-out'))
        self.draft = 'draft' in A
        self.stills = [int(x) for x in str(A['still']).split(',')] if 'still' in A else None
        self.transparent = False
        self._tracks = []
        sc = bpy.context.scene
        for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
        for c in list(bpy.data.collections): bpy.data.collections.remove(c)
        sc.render.fps = self.fps; sc.frame_start = 0; sc.frame_end = self.frames - 1
        sc.render.resolution_x = self.w; sc.render.resolution_y = self.h
        sc.render.resolution_percentage = 50 if self.draft else 100
        self.scene = sc

    def f2b(self, f): return f * self.bpm / (60 * self.fps)
    def b2f(self, b): return round(b * 60 * self.fps / self.bpm)

    def look(self, bg='#101010', transparent=False, engine='EEVEE', samples=None, view='Standard',
             exposure=0.0, ambient=None, ambient_strength=1.0, shadows=True, raytrace=False, motion_blur=0.0):
        """렌더 품질과 색관리. ambient=None이면 bg색을 환경광으로 쓴다"""
        sc = self.scene; r = sc.render
        want = {'EEVEE': 'BLENDER_EEVEE', 'CYCLES': 'CYCLES', 'WORKBENCH': 'BLENDER_WORKBENCH'}.get(engine, engine)
        try: r.engine = want
        except TypeError as e: print('[mskit] 엔진 설정 실패:', e)
        try: sc.view_settings.view_transform = view
        except TypeError as e: print('[mskit] view transform 실패:', e)
        try: sc.view_settings.look = 'None'
        except TypeError: pass
        sc.view_settings.exposure = exposure; sc.view_settings.gamma = 1.0
        sc.display_settings.display_device = 'sRGB'
        self.transparent = transparent; r.film_transparent = transparent
        if 'preview' in ARGS:  # 구도 확인용: Workbench로 프레임당 1초 미만. 색은 재질의 뷰포트 색
            r.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading
            sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_shadows = True
            self.bg = bg; return self
        s = samples or (16 if self.draft else 64)
        if r.engine == 'BLENDER_EEVEE':
            ee = sc.eevee; ee.taa_render_samples = s; ee.use_shadows = shadows; ee.use_raytracing = raytrace
            if motion_blur: r.use_motion_blur = True; r.motion_blur_shutter = motion_blur
        elif r.engine == 'CYCLES':
            sc.cycles.samples = s; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
            if motion_blur: r.use_motion_blur = True; r.motion_blur_shutter = motion_blur
        w = sc.world or bpy.data.worlds.new('World'); sc.world = w
        bgn = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
        bgn.inputs['Color'].default_value = lin(ambient or bg); bgn.inputs['Strength'].default_value = ambient_strength
        self.bg = bg
        if not transparent and ambient is not None:
            # 환경광 색과 화면 배경색을 분리: 카메라에만 bg를 보여준다
            nt = w.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_WORLD')
            lp = nt.nodes.new('ShaderNodeLightPath'); cam_bg = nt.nodes.new('ShaderNodeBackground'); mix = nt.nodes.new('ShaderNodeMixShader')
            cam_bg.inputs['Color'].default_value = lin(bg)
            nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); nt.links.new(bgn.outputs[0], mix.inputs[1])
            nt.links.new(cam_bg.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs['Surface'])
        return self

    # ── 애니메이션 굽기 ──
    def bake(self):
        try: bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
        except Exception: pass
        sc = self.scene
        for f in range(self.frames):
            b = self.f2b(f)
            for (obj, path, idx, fn) in self._tracks:
                v = fn(f, b)
                target = obj
                prop = path
                if idx is None:
                    setattr(target, prop, v) if not isinstance(v, tuple) else setattr(target, prop, v)
                    target.keyframe_insert(prop, frame=f)
                else:
                    getattr(target, prop)[idx] = v
                    target.keyframe_insert(prop, index=idx, frame=f)
        for (obj, *_rest) in self._tracks:
            for fc in fcurves(obj):
                for k in fc.keyframe_points: k.interpolation = 'LINEAR'
        self._tracks = []

    def _calibrate_catchers(self):
        """바닥 선형 밝기 = 환경광 세기(흰 환경 기준 휘도) + Σ 해 세기·cosθ/π (실측으로 확인한 식)"""
        if not _CATCHERS: return
        w = self.scene.world; amb = 0.0
        if w:
            bg = next((n for n in w.node_tree.nodes if n.type == 'BACKGROUND'), None)
            if bg:
                c = bg.inputs['Color'].default_value
                amb = bg.inputs['Strength'].default_value * (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])
        from mathutils import Vector
        # 해의 세기·방향이 애니메이션되면 0프레임만 보면 안 된다(0프레임에 꺼져 있으면 기준이 0 → 그림자 전체 소실).
        # 샷 전체에서 바닥을 가장 밝게 비추는 순간을 '해가 다 비추는 밝기'로 쓴다
        sun = 0.0
        suns = [o for o in self.scene.objects if o.type == 'LIGHT' and o.data.type == 'SUN' and not o.hide_render]
        for f in range(0, self.frames, max(1, self.frames // 24)) if suns else []:
            self.scene.frame_set(f); s = 0.0
            for o in suns:
                dl = (o.matrix_world.to_quaternion() @ Vector((0, 0, -1))).normalized()
                s += o.data.energy * max(0.0, -dl.z) / math.pi
            sun = max(sun, s)
        self.scene.frame_set(0)
        if sun <= 0: print('[mskit] 경고: shadow_catcher가 있는데 SUN 조명이 없다 → 그림자가 생기지 않는다')
        for (o, mr) in _CATCHERS:
            mr.inputs['From Min'].default_value = amb * 0.98           # 해가 완전히 가려진 밝기 → strength
            mr.inputs['From Max'].default_value = amb + sun * 0.97     # 해가 다 비추는 밝기 → 0(투명)
        print(f'[mskit] shadow catcher 기준: 환경 {amb:.3f} · 해 {sun:.3f}')

    def simulate(self):
        """리지드바디 캐시를 0프레임부터 끝까지 순서대로 채운다. 물리는 앞 프레임에 의존하므로
        still로 중간 프레임만 렌더할 때도 반드시 처음부터 돌려야 같은 결과가 나온다"""
        sc = self.scene; w = sc.rigidbody_world
        if not w: return
        bpy.context.view_layer.update()   # 새로 만든 오브젝트의 위치를 확정(안 하면 원점에서 시작해 폭발한다)
        w.point_cache.frame_start = 0; w.point_cache.frame_end = self.frames - 1
        t0 = time.time()
        for f in range(self.frames): sc.frame_set(f)
        sc.frame_set(0)
        print(f'[mskit] 물리 시뮬레이션 {self.frames}프레임 · {time.time() - t0:.1f}s')

    def render(self):
        self.bake()
        self._calibrate_catchers()
        self.simulate()
        sc = self.scene; r = sc.render
        r.image_settings.file_format = 'PNG'
        r.image_settings.color_mode = 'RGBA' if self.transparent else 'RGB'
        r.image_settings.color_depth = '8'
        os.makedirs(self.out, exist_ok=True)
        t0 = time.time()
        if self.stills is not None:
            for f in sorted(self.stills):
                sc.frame_set(f); r.filepath = os.path.join(self.out, f'still-{f:04d}.png')
                bpy.ops.render.render(write_still=True)
                print(f'[mskit] still {f} → {r.filepath}')
        else:
            r.filepath = os.path.join(self.out, '####')
            r.use_file_extension = True
            start = int(ARGS.get('start', 0))      # 끊긴 렌더 잇기. 키프레임·물리는 위에서 0부터 다 계산한 뒤라 결과가 같다
            sc.frame_start = start
            lock = os.path.join(self.out, 'render.pid')
            with open(lock, 'w') as fp: fp.write(str(os.getpid()))
            try: bpy.ops.render.render(animation=True)
            finally: os.remove(lock)
        dt = time.time() - t0
        n = len(self.stills) if self.stills is not None else self.frames - int(ARGS.get('start', 0))
        print(f'[mskit] done {n} frames · {dt:.1f}s · {dt / max(1, n):.2f}s/frame')
        with open(os.path.join(self.out, 'meta.json'), 'w', encoding='utf8') as fp:
            json.dump({'fps': self.fps, 'frames': self.frames, 'w': self.w, 'h': self.h, 'transparent': self.transparent,
                       'engine': sc.render.engine, 'draft': self.draft, 'preview': 'preview' in ARGS,
                       'stills': self.stills, 'sec_per_frame': round(dt / max(1, n), 2)}, fp)
        if 'save' in ARGS: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(self.out, 'scene.blend'))

_SHOT = None
def shot():
    global _SHOT
    _SHOT = Shot(); return _SHOT

def fcurves(obj_or_id):
    """Blender 5.x: action.fcurves가 없다. 레이어→스트립→채널백에서 꺼낸다(4.x 호환)"""
    ad = getattr(obj_or_id, 'animation_data', None)
    if not ad or not ad.action: return []
    a = ad.action
    if hasattr(a, 'fcurves'): return list(a.fcurves)
    out = []
    for L in a.layers:
        for s in L.strips:
            cb = s.channelbag(ad.action_slot)
            if cb: out += list(cb.fcurves)
    return out

def track(obj, path, idx, trk):
    """obj.path[idx]에 [비트, 값, 이징] 트랙을 단다. idx=None이면 스칼라 속성 전체"""
    _SHOT._tracks.append((obj, path, idx, lambda f, b: value_at(trk, b)))

def drive(obj, path, idx, fn):
    """임의 함수 fn(frame, beat) → 값. 펄스·회전·노이즈처럼 트랙으로 안 되는 것"""
    _SHOT._tracks.append((obj, path, idx, fn))

def track_xyz(obj, path, trk):
    """값이 (x,y,z)인 트랙. 위치·스케일·회전을 한 번에"""
    for i in range(3):
        _SHOT._tracks.append((obj, path, i, (lambda i: lambda f, b: value_at(trk, b)[i])(i)))

def track_input(node_input, trk):
    """셰이더/지오노드 입력 소켓(default_value) 트랙. 예: 발광 세기, 색 섞기"""
    _SHOT._tracks.append((node_input, 'default_value', None, lambda f, b: value_at(trk, b)))

# ───────────────────────── 재질 ─────────────────────────
def _new_mat(name, hexc=None):
    m = bpy.data.materials.new(name)
    if hexc: m.diffuse_color = lin(hexc)  # --preview(Workbench)에서 보이는 색
    try: m.use_nodes = True
    except Exception: pass
    return m

def flat(hexc, name=None):
    """조명 무시, hex 그대로(Standard 기준). 평면 그래픽의 색면을 3D로 옮길 때"""
    m = _new_mat(name or 'flat ' + hexc, hexc); nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = lin(hexc); e.inputs['Strength'].default_value = 1
    nt.links.new(e.outputs[0], out.inputs['Surface'])
    return m

def soft(hexc, rough=0.55, metal=0.0, coat=0.0, name=None):
    """클레이·무광 플라스틱. 빛과 그림자로 입체감"""
    m = _new_mat(name or 'soft ' + hexc, hexc)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(hexc); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    return m

def glow(hexc, strength=4.0, name=None):
    """발광. bloom(S.bloom)과 함께 써야 빛나 보인다"""
    m = flat(hexc, name or 'glow ' + hexc)
    next(n for n in m.node_tree.nodes if n.type == 'EMISSION').inputs['Strength'].default_value = strength
    return m

def glass(hexc='#FFFFFF', rough=0.05, ior=1.45, name=None):
    """유리. EEVEE에선 raytrace=True가 필요, 정확도는 Cycles가 낫다"""
    m = _new_mat(name or 'glass', hexc)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(hexc); b.inputs['Roughness'].default_value = rough
    b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = ior
    return m

def facet(top_hex, side_hex, front_hex=None, dir=(0.35, -0.55, 0.76), cuts=(0.25, 0.75), name=None):
    """면 방향으로 색을 고른다(조명 무관, 렌더마다 동일). 윗면=top, 정면=front, 옆·아래=side.
    포스터·아이소메트릭 인포그래픽의 '3톤 입체'. 모든 색이 theme hex 그대로 나온다.
    dir=카메라 쪽에서 본 '빛' 방향(정규화 불필요). front_hex 생략 시 top과 side 중간 없이 2톤"""
    m = _new_mat(name or f'facet {top_hex}', top_hex); nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    geo = nt.nodes.new('ShaderNodeNewGeometry'); dot = nt.nodes.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
    L = math.sqrt(sum(v * v for v in dir)); dot.inputs[1].default_value = tuple(v / L for v in dir)
    ramp = nt.nodes.new('ShaderNodeValToRGB'); cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
    cr.elements[0].position = 0; cr.elements[0].color = lin(side_hex)
    if front_hex:
        cr.elements[1].position = cuts[1]; cr.elements[1].color = lin(top_hex)
        e2 = cr.elements.new(cuts[0]); e2.color = lin(front_hex)
    else:
        cr.elements[1].position = cuts[0]; cr.elements[1].color = lin(top_hex)
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(geo.outputs['Normal'], dot.inputs[0]); nt.links.new(dot.outputs['Value'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m

def toon(hexc, shade_hex, cut=0.2, rim_hex=None, name=None):
    """셀 셰이딩(EEVEE 전용): 빛 받는 면=hexc, 그늘=shade_hex 두 단계. 드리운 그림자까지 나온다.
    경계(cut)는 조명 세기·환경광에 따라 달라진다 → 키라이트를 정한 뒤 still로 cut을 맞춘다.
    조명과 무관한 3톤이 필요하면 facet()"""
    m = _new_mat(name or f'toon {hexc}', hexc); nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value = (1, 1, 1, 1)  # 기본값 0.8 회색이면 밝기 기준이 20% 어긋난다
    s2r = nt.nodes.new('ShaderNodeShaderToRGB')
    ramp = nt.nodes.new('ShaderNodeValToRGB'); e = nt.nodes.new('ShaderNodeEmission')
    cr = ramp.color_ramp; cr.interpolation = 'CONSTANT'
    cr.elements[0].position = 0; cr.elements[0].color = lin(shade_hex)
    cr.elements[1].position = cut; cr.elements[1].color = lin(hexc)
    nt.links.new(d.outputs[0], s2r.inputs[0]); nt.links.new(s2r.outputs['Color'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], e.inputs['Color']); nt.links.new(e.outputs[0], out.inputs['Surface'])
    return m

def outline(obj, width=0.03, hexc='#101010'):
    """뒤집은 껍질(inverted hull) 외곽선. 프리스타일보다 빠르고 렌더마다 같다.
    껍질은 오브젝트를 감싸므로 그림자를 드리우면 오브젝트 전체가 자기 껍질 그림자 속에 갇힌다
    (셀 셰이딩이 그늘색 하나로 뭉개짐) → 그림자 광선에는 투명하게 만든다"""
    m = flat(hexc, 'outline ' + hexc); m.use_backface_culling = True
    nt = m.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); em = next(n for n in nt.nodes if n.type == 'EMISSION')
    lp = nt.nodes.new('ShaderNodeLightPath'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mix.inputs[0]); nt.links.new(em.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], out.inputs['Surface'])
    try: m.use_transparent_shadow = True
    except Exception: pass
    obj.data.materials.append(m)
    sol = obj.modifiers.new('outline', 'SOLIDIFY')
    sol.thickness = width; sol.offset = 1; sol.use_flip_normals = True
    sol.material_offset = len(obj.data.materials) - 1
    return sol

def assign(obj, mat):
    if obj.data.materials: obj.data.materials[0] = mat
    else: obj.data.materials.append(mat)
    return obj

# ───────────────────────── 형태 ─────────────────────────
def _active(): return bpy.context.view_layer.objects.active

def rbox(size=(1, 1, 1), loc=(0, 0, 0), bevel=0.08, segments=4, mat=None, name='box'):
    """모서리를 굴린 상자. 날카로운 모서리는 빛을 못 잡아 CG처럼 보인다"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = _active(); o.name = name
    o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)  # 기본값은 셋 다 True → 위치까지 메시에 구워 원점이 (0,0,0)이 된다
    if bevel:
        bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = bevel; bv.segments = segments; bv.limit_method = 'ANGLE'; bv.harden_normals = True  # 평면은 평평하게(면 방향 재질에 곡선 경계가 생기지 않게)
    bpy.ops.object.shade_smooth()
    try: bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
    except Exception: pass
    if mat: assign(o, mat)
    return o

def sphere(r=1, loc=(0, 0, 0), mat=None, name='sphere'):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=64, ring_count=32); o = _active(); o.name = name
    bpy.ops.object.shade_smooth()
    if mat: assign(o, mat)
    return o

def cyl(r=1, depth=1, loc=(0, 0, 0), bevel=0.04, mat=None, verts=96, name='cyl'):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, location=loc, vertices=verts); o = _active(); o.name = name
    if bevel:
        bv = o.modifiers.new('bevel', 'BEVEL'); bv.width = bevel; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.harden_normals = True
    bpy.ops.object.shade_smooth()
    try: bpy.ops.object.shade_auto_smooth(angle=math.radians(40))
    except Exception: pass
    if mat: assign(o, mat)
    return o

def torus(R=1, r=0.25, loc=(0, 0, 0), mat=None, name='torus'):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, major_segments=96, minor_segments=32)
    o = _active(); o.name = name; bpy.ops.object.shade_smooth()
    if mat: assign(o, mat)
    return o

def plane(size=40, loc=(0, 0, 0), mat=None, name='ground'):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc); o = _active(); o.name = name
    if mat: assign(o, mat)
    return o

_CATCHERS = []

def shadow_catcher(size=40, loc=(0, 0, 0), strength=0.5, hexc='#000000'):
    """그림자만 남기는 바닥(나머지는 투명 → 투명 모드면 알파 0, 불투명 모드면 bg색 그대로).
    EEVEE: 바닥 밝기를 '해가 다 비출 때의 밝기'와 비교해 어두운 만큼 그림자색(hexc)을 strength까지 칠한다.
    기준 밝기는 렌더 직전에 장면의 SUN 조명과 환경광 세기로 자동 계산된다 → 해(light('SUN'))가 꼭 있어야 한다.
    Cycles: 엔진 자체의 is_shadow_catcher"""
    o = plane(size, loc, name='shadow_catcher')
    if bpy.context.scene.render.engine == 'CYCLES':
        o.is_shadow_catcher = True; return o
    m = _new_mat('shadow catcher'); nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL': nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    d = nt.nodes.new('ShaderNodeBsdfDiffuse'); d.inputs['Color'].default_value = (1, 1, 1, 1)  # 기본값 0.8 회색이면 밝기 기준이 20% 어긋난다
    s2r = nt.nodes.new('ShaderNodeShaderToRGB')
    bw = nt.nodes.new('ShaderNodeRGBToBW'); mr = nt.nodes.new('ShaderNodeMapRange'); mr.clamp = True
    mr.inputs['To Min'].default_value = strength; mr.inputs['To Max'].default_value = 0.0
    tr = nt.nodes.new('ShaderNodeBsdfTransparent'); sh = nt.nodes.new('ShaderNodeEmission'); sh.inputs['Color'].default_value = lin(hexc)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(d.outputs[0], s2r.inputs[0]); nt.links.new(s2r.outputs['Color'], bw.inputs[0])
    nt.links.new(bw.outputs[0], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(sh.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    _CATCHERS.append((o, mr))
    try: m.surface_render_method = 'BLENDED'
    except Exception: pass
    assign(o, m)
    return o

def font(weight='Black'):
    """Pretendard (Thin·ExtraLight·Light·Regular·Medium·SemiBold·Bold·ExtraBold·Black)"""
    p = os.path.normpath(os.path.join(FONT_DIR, f'Pretendard-{weight}.otf'))
    for f in bpy.data.fonts:
        if f.filepath and os.path.normpath(bpy.path.abspath(f.filepath)) == p: return f
    return bpy.data.fonts.load(p)

def text3d(body, size=1.0, depth=0.15, bevel=0.015, weight='Black', align='CENTER', loc=(0, 0, 0), mat=None,
           spacing=1.0, line=1.0, name='text'):
    """3D 글자. 화면에서 '읽혀야 하는' 카피는 Remotion T로 올린다. 이건 오브젝트로서의 글자용"""
    bpy.ops.object.text_add(location=loc); o = _active(); o.name = name
    c = o.data; c.body = body; c.font = font(weight); c.size = size; c.extrude = depth
    c.bevel_depth = bevel; c.bevel_resolution = 3; c.align_x = align; c.align_y = 'CENTER'
    c.space_character = spacing; c.space_line = line
    o.rotation_euler = (math.radians(90), 0, 0)  # 기본 카메라(−Y에서 바라봄) 쪽으로 세운다
    if mat: c.materials.append(mat)
    return o

def anchor_bottom(o):
    """원점을 바닥 중앙으로. 막대가 '바닥에서 자라고', 착지 찌그러짐이 바닥 기준이 되게 한다.
    (Blender 원점은 기본이 부피 중심 → 그대로 z 스케일하면 위아래로 함께 늘어난다)"""
    from mathutils import Vector, Matrix
    zs = [v.co.z for v in o.data.vertices] if o.type == 'MESH' else [0]
    xs = [v.co.x for v in o.data.vertices]; ys = [v.co.y for v in o.data.vertices]
    off = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)))
    o.data.transform(Matrix.Translation(-off)); o.location = o.location + off  # 회전·스케일이 적용 안 된 상태 가정(rbox는 scale을 적용함)
    return o

def orbit(cam, center=(0, 0, 0)):
    """카메라를 중심 축(empty)에 매단다. 이 empty의 rotation_euler[2]를 트랙하면 공전한다"""
    piv = empty(center, cam.name + '_orbit'); parent(cam, piv); return piv

def rigid(o, kind='ACTIVE', shape='CONVEX_HULL', mass=1.0, bounce=0.1, friction=0.6, animated=False):
    """리지드바디. kind=ACTIVE(떨어지는 것)/PASSIVE(바닥·벽). 바닥은 두께 있는 rbox + shape='BOX'로
    (두께 0 평면은 빠른 물체가 뚫고 지나간다). animated=True면 키프레임으로 움직이며 다른 물체를 민다(망치·손)"""
    sc = bpy.context.scene
    for x in bpy.context.view_layer.objects: x.select_set(x == o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.rigidbody.object_add()
    rb = o.rigid_body; rb.type = kind; rb.collision_shape = shape; rb.mass = mass
    rb.restitution = bounce; rb.friction = friction; rb.kinematic = animated
    if sc.rigidbody_world: sc.rigidbody_world.substeps_per_frame = 20  # 30fps에서 관통·떨림 방지
    return o

def empty(loc=(0, 0, 0), name='pivot'):
    o = bpy.data.objects.new(name, None); o.location = loc; bpy.context.scene.collection.objects.link(o); return o

def parent(child, par, keep=True):
    child.parent = par
    if keep: child.matrix_parent_inverse = par.matrix_world.inverted()
    return child

def instance(src, loc=(0, 0, 0), name=None):
    """메시를 공유하는 복제(가볍다). 수백 개까지는 이걸로, 그 이상은 지오메트리 노드"""
    o = src.copy(); o.location = loc
    if name: o.name = name
    bpy.context.scene.collection.objects.link(o); return o

# ───────────────────────── 카메라·조명 ─────────────────────────
def camera(loc=(0, -10, 4), target=(0, 0, 0), lens=50, ortho=None, dof=None, name='cam'):
    """target은 좌표 또는 오브젝트. ortho=화면 세로 폭(m)이면 직교 카메라(아이소메트릭·평면 그래픽 감성)"""
    cam = bpy.data.cameras.new(name); o = bpy.data.objects.new(name, cam); bpy.context.scene.collection.objects.link(o)
    o.location = loc; cam.lens = lens; cam.clip_end = 500
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
    tgt = target if isinstance(target, bpy.types.Object) else empty(target, name + '_target')
    c = o.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    if dof:
        cam.dof.use_dof = True; cam.dof.focus_object = tgt; cam.dof.aperture_fstop = dof
    bpy.context.scene.camera = o
    o['target'] = tgt.name
    return o, tgt

def iso_camera(scale=12, target=(0, 0, 0), name='iso'):
    """진짜 아이소메트릭(35.264°, 45°). 인포그래픽·다이어그램 3D에 맞다"""
    d = 30
    loc = (target[0] + d * 0.7071, target[1] - d * 0.7071, target[2] + d * math.tan(math.radians(35.264)))
    return camera(loc, target, ortho=scale, name=name)

def light(kind='AREA', loc=(4, -4, 6), energy=600, hexc='#FFFFFF', size=4, target=(0, 0, 0), soft=None, name=None):
    L = bpy.data.lights.new(name or kind.lower(), kind); L.energy = energy; L.color = lin(hexc)[:3]
    if kind == 'AREA': L.size = size
    if kind == 'SUN': L.angle = math.radians(soft if soft is not None else 3)
    if kind in ('POINT', 'SPOT') and soft is not None: L.shadow_soft_size = soft
    o = bpy.data.objects.new(L.name, L); o.location = loc; bpy.context.scene.collection.objects.link(o)
    c = o.constraints.new('TRACK_TO'); c.target = empty(target, L.name + '_aim'); c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    return o

def three_point(key=800, ratio=0.35, rim=600, warm='#FFF1E0', cool='#DDE8FF', target=(0, 0, 0)):
    """키(따뜻·크게) + 필(차갑게·약하게) + 림(뒤에서 윤곽). 제품샷 기본"""
    return (light('AREA', (5, -5, 6), key, warm, 5, target, name='key'),
            light('AREA', (-6, -3, 3), key * ratio, cool, 6, target, name='fill'),
            light('AREA', (0, 6, 5), rim, '#FFFFFF', 3, target, name='rim'))

# ───────────────────────── 컴포지터 ─────────────────────────
def bloom(threshold=0.9, size=0.5, strength=1.0):
    """EEVEE Next엔 블룸 토글이 없다. 컴포지터 Glare(Bloom)로 넣는다 — Blender 5.x 노드 그룹 방식"""
    sc = bpy.context.scene
    ng = bpy.data.node_groups.new('ms_comp', 'CompositorNodeTree')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    rl = ng.nodes.new('CompositorNodeRLayers'); gl = ng.nodes.new('CompositorNodeGlare'); go = ng.nodes.new('NodeGroupOutput')
    def setin(node, names, v):
        for nm in names:
            if nm in node.inputs:
                try: node.inputs[nm].default_value = v; return True
                except Exception: pass
        return False
    if not setin(gl, ['Type'], 'Bloom'):
        try: gl.glare_type = 'BLOOM'
        except Exception as e: print('[mskit] glare type:', e)
    setin(gl, ['Threshold'], threshold); setin(gl, ['Size'], size); setin(gl, ['Strength'], strength)
    ng.links.new(rl.outputs['Image'], gl.inputs['Image']); ng.links.new(gl.outputs['Image'], go.inputs[0])
    sc.compositing_node_group = ng
    try: sc.render.use_compositing = True
    except Exception: pass
    return gl
