"""Project architectural light strips onto the existing world. No image rendering.
blender -b --factory-startup --python tools/world-continuity-v2/project_landmarks.py -- PATH/scene.json OUTPUT_DIRECTORY
"""
from pathlib import Path
import json, math, struct, sys
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

source, output = map(Path, sys.argv[sys.argv.index('--') + 1:])
data = json.loads(source.read_text())
blob = source.with_suffix('.bin').read_bytes()
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.resolution_x, scene.render.resolution_y = 900, int(900 * 1.29)
scene.render.resolution_percentage = 100
for idx, group in enumerate(data['groups']):
    verts = list(struct.iter_unpack('<fff', memoryview(blob)[group['position']:group['position']+12*group['vertices']]))
    faces = list(struct.iter_unpack('<III', memoryview(blob)[group['index']:group['index']+4*group['indices']]))
    mesh = bpy.data.meshes.new(str(idx))
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(str(idx), mesh)
    scene.collection.objects.link(obj)
camera = bpy.data.cameras.new('Existing atlas projection')
camera.type = 'ORTHO'
camera.ortho_scale = data['camera']['ortho']
camera.clip_end = 1200
obj = bpy.data.objects.new('Existing atlas camera', camera)
scene.collection.objects.link(obj)
scene.camera = obj

def segment(a,b): return (a,b)
def across(x0,x1,y,z):return segment((x0,y,z),(x1,y,z))
def ring(x,y,z,r,steps):
    p=[(x+r*math.cos(i*math.tau/steps),y+r*math.sin(i*math.tau/steps),z) for i in range(steps)]
    return list(zip(p,p[1:]+p[:1]))

# Styles are fixed materials, not ownership, alarm or activity. Coordinates
# trace the existing gate, windows, ridges, mast, parapets and rail apron.
regions={
 'citadel':[
    (0, across(-4.5,4.5,14.25,44.5)),
    *[(0, across(x-1.18,x+1.18,15.06,46.10)) for x in (-10.7,10.7)],
    (0, across(-4.4,4.4,-39.03,6.8)),
    (1, across(-6.1,-2.8,-34.8,26.3)),(1, across(2.8,6.1,-34.8,26.3)),
    (0, across(-27.75,-20.65,-28.8,17.72)),
    *[(1, s) for s in ring(25.6,-22.6,24.24,2.32,8)]],
 'blackglass_reach':[
    *[(2, s) for s in ring(-24,22,8.47,2.43,8)],
    *[(1, segment((25+9.1*math.cos(a),16.65,24.25+9.1*math.sin(a)),(25+9.1*math.cos(b),16.65,24.25+9.1*math.sin(b)))) for a,b in [(math.radians(k),math.radians(k+8)) for k in (18,34,56,92,116,137,178,201,237,259,305,321)]],
    *[(1, s) for s in ring(-28,-20,13.14,6.23,9)]],
 'iron_march':[
    *[(3, segment((5,17.37+u,11.7+u*20),(5,17.37+u+.28,17.3+u*20))) for u in (0,.31,.62)],
    *[(2,s) for x in (-32.3,-23.7) for s in ring(x,-26.5,26.82,2.75,6)],
    (0, across(-34.8,-31.5,-38.95,6.3)), (0, across(-24.5,-21.2,-38.95,6.3))],
 'locked_horizons':[
    (4, segment((33,32,26.72),(33,32,29.15))),
    (1, segment((33,32,22.4),(33,32,25.1))),
    *[(1,s) for s in ring(39,29,10.32,2.15,6)],
    *[(0,across(x-1.5,x+1.5,-28.95,11.05)) for x in (79,93)],
    *[(0,segment((x,-22,11.55),(x,-16,11.55))) for x in (77.9,94.1)],
    (0,across(78.5,93.5,-15.92,11.55)),
    *[(2,s) for s in ring(19,-82,12.49,5.13,10)],
    *[(0,across(x-1.6,x+1.6,-91.95,7.02)) for x in (62,68,74)],
    (0,across(77.4,82.9,-96.17,10.20)),
    *[(0,across(60.7,77.8,y,4.64)) for y in (-97.1,-94.4)]],
}

def transform(region, point):
    cx,cy,sx,sy,sz,z0=data['layout'][region]
    return Vector((point[0]*sx+cx,point[1]*sy+cy,point[2]*sz+z0))

def project(point):
    p=world_to_camera_view(scene,obj,point)
    return [round(p.x*100000),round((1-p.y)*100000)]

target=Vector(data['camera']['target'])
el=math.radians(data['camera']['pitch'])
dist=data['camera']['distance']
result={k:[] for k in regions}
reference=json.loads((source.parent/'views.json').read_text())
for i in range(24):
    angle=(25+i*15)%360
    rad=math.radians(angle)
    obj.location=target+Vector((dist*math.sin(rad)*math.cos(el),-dist*math.cos(rad)*math.cos(el),dist*math.sin(el)))
    obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    towards=(obj.location-target).normalized()
    for region, lights in regions.items():
        # Fail closed on drift from the canonical atlas transform.
        ref=next(frame for frame in reference if frame['angle']==angle)['regions'][region]
        actual=project(Vector(data['regional'][region]['center']))
        assert all(abs(a-round(b*100000))<=1 for a,b in zip(actual,ref['center'])), (angle,region,actual,ref['center'])
        groups=[[] for _ in range(5)]
        for style, (a,b) in lights:
            a,b=transform(region,a),transform(region,b)
            # Split at building/ground occlusion; no strips shining through stone.
            for start,end in ((0,.5),(.5,1)):
                mid=a.lerp(b,(start+end)/2)
                if scene.ray_cast(dg,mid+towards*.28,towards,distance=900)[0]:
                    continue
                groups[style].extend(project(a.lerp(b,start))+project(a.lerp(b,end)))
        result[region].append(groups)
output.mkdir(parents=True,exist_ok=True)
for region, poses in result.items():
    path=output/(region+'.json')
    path.write_text(json.dumps(poses,separators=(',',':'))+'\n')
print('PROJECTED',sum(len(row) for row in result.values()))
