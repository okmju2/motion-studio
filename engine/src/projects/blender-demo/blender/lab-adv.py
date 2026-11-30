# [고급] 지오메트리 노드 대량 배치(시간에 따라 물결), 리지드바디 낙하, 유리·발광 + 블룸, 경로 이동, 모션 블러
# 실행: node scripts/blender.mjs blender-demo lab-adv --beats 6 --still 20,80 --draft
from mskit import *
S = shot()
S.look(bg='#141414', ambient='#2A3350', ambient_strength=0.5, samples=32, raytrace=True, motion_blur=0.5)
light('SUN', (-5, -4, 10), 2.5, '#FFF1E0', soft=6)

# 1) 지오메트리 노드: 격자 위 기둥 12×12, 노이즈로 높이, 'time' 값을 트랙해 물결치게
host = plane(1, name='city_host')
ng = bpy.data.node_groups.new('city', 'GeometryNodeTree')
ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
N = ng.nodes; L = ng.links.new
go = N.new('NodeGroupOutput'); N.new('NodeGroupInput')
grid = N.new('GeometryNodeMeshGrid'); grid.inputs['Size X'].default_value = 11; grid.inputs['Size Y'].default_value = 11
grid.inputs['Vertices X'].default_value = 12; grid.inputs['Vertices Y'].default_value = 12
pts = N.new('GeometryNodeMeshToPoints'); cube = N.new('GeometryNodeMeshCube'); cube.inputs['Size'].default_value = (0.7, 0.7, 1)
tr = N.new('GeometryNodeTransform'); tr.inputs['Translation'].default_value = (0, 0, 0.5)   # 큐브 원점을 바닥으로
inst = N.new('GeometryNodeInstanceOnPoints'); pos = N.new('GeometryNodeInputPosition')
tv = N.new('ShaderNodeValue'); add = N.new('ShaderNodeVectorMath'); add.operation = 'ADD'
noise = N.new('ShaderNodeTexNoise'); noise.inputs['Scale'].default_value = 0.35
mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 5
comb = N.new('ShaderNodeCombineXYZ'); comb.inputs['X'].default_value = 1; comb.inputs['Y'].default_value = 1
real = N.new('GeometryNodeRealizeInstances'); setm = N.new('GeometryNodeSetMaterial')
L(grid.outputs['Mesh'], pts.inputs['Mesh']); L(pts.outputs['Points'], inst.inputs['Points'])
L(cube.outputs['Mesh'], tr.inputs['Geometry']); L(tr.outputs['Geometry'], inst.inputs['Instance'])
L(pos.outputs['Position'], add.inputs[0]); L(tv.outputs[0], add.inputs[1]); L(add.outputs[0], noise.inputs['Vector'])
L(noise.outputs['Fac'], mul.inputs[0]); L(mul.outputs[0], comb.inputs['Z']); L(comb.outputs[0], inst.inputs['Scale'])
L(inst.outputs['Instances'], real.inputs[0]); L(real.outputs[0], setm.inputs['Geometry']); L(setm.outputs[0], go.inputs[0])
setm.inputs['Material'].default_value = facet('#3A4466', '#141826', '#262D45', dir=(-0.3, -0.55, 0.78))
host.modifiers.new('city', 'NODES').node_group = ng
track(tv.outputs[0], 'default_value', None, [[0, 0.0], [6, 1.5, 'linear']])

# 2) 리지드바디: 두꺼운 바닥(PASSIVE, BOX) 위로 유리 공과 발광 상자가 떨어져 튄다
floor = rbox((30, 30, 1), (0, 0, -0.5), bevel=0, mat=soft('#141414', rough=0.8), name='floor'); rigid(floor, 'PASSIVE', 'BOX')
g = sphere(0.9, (-1.2, -4, 6), mat=glass('#DDE8FF', rough=0.02), name='glassball'); rigid(g, 'ACTIVE', 'SPHERE', bounce=0.6)
k = rbox((0.9, 0.9, 0.9), (1.2, -4.2, 8), mat=glow('#FF4D2E', 6), name='glowbox'); rigid(k, 'ACTIVE', 'BOX', bounce=0.4)
k.rotation_euler = (0.4, 0.3, 0.2)

# 3) 경로 이동: 원 궤도를 도는 발광 구슬(FOLLOW_PATH, offset_factor 트랙)
bpy.ops.curve.primitive_bezier_circle_add(radius=3.2, location=(0, -4, 1.2)); ring = bpy.context.object
orb = sphere(0.18, (0, 0, 0), mat=glow('#FFC21A', 10), name='orb')
c = orb.constraints.new('FOLLOW_PATH'); c.target = ring; c.use_fixed_location = True
track(c, 'offset_factor', None, [[0, 0], [6, 1, 'linear']])

bloom(threshold=1.0, size=0.6, strength=0.9)
camera((7, -15, 6), (0, -2, 1.2), lens=38)
S.render()
