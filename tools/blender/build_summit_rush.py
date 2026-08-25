import bpy, math, os
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def mat(name,color,rough=.55,metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True; m.roughness=rough; m.metallic=metal
    m.use_backface_culling=False; shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1); shader.inputs['Roughness'].default_value=rough; shader.inputs['Metallic'].default_value=metal; return m
snow=mat('Clean_Snow',(.64,.78,.86),.82); navy=mat('Jacket_Navy',(.025,.10,.24)); pants=mat('Pants_Charcoal',(.018,.025,.04),.7)
red=mat('Board_Red',(.78,.025,.018),.3); black=mat('Boot_Binding',(.008,.012,.018),.62)
orange=mat('Helmet_Orange',(.95,.16,.02),.35); amber=mat('Goggle_Amber',(.9,.34,.025),.18,.3)
shadow_mat=mat('Rider_Shadow_Material',(.018,.028,.045),.98)
def pivot(name,loc,parent):
    o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o); o.location=loc; o.parent=parent; return o
def cube(name,loc,scale,material,parent,bevel=.03):
    bpy.ops.mesh.primitive_cube_add(location=(0,0,0)); o=bpy.context.object; o.name=name; o.location=loc; o.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(material); o.parent=parent
    if bevel: mod=o.modifiers.new('Rounded','BEVEL'); mod.width=bevel; mod.segments=2
    return o
def limb(name,delta,radius,material,parent):
    vector=Vector(delta); bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=radius,depth=vector.length,location=(0,0,0))
    o=bpy.context.object; o.name=name; o.location=vector*.5; o.rotation_mode='QUATERNION'
    o.rotation_quaternion=Vector((0,0,1)).rotation_difference(vector.normalized()); o.data.materials.append(material); o.parent=parent; return o
def height(x,z): return 118-z*.085-abs(x)*.004
verts=[]; faces=[]; nx,nz=25,91
for j in range(nz):
    for i in range(nx): x=-96+i*8; z=j*10; verts.append((x,z,height(x,z)))
for j in range(nz-1):
    for i in range(nx-1): a=j*nx+i; faces.append((a,a+1,a+1+nx,a+nx))
mesh=bpy.data.meshes.new('Clean_Slope_Mesh'); mesh.from_pydata(verts,[],faces); mesh.materials.append(snow)
terrain=bpy.data.objects.new('Clean_Slope',mesh); bpy.context.collection.objects.link(terrain)
shadow_pivot=pivot('Rider_Shadow',(0,0,height(0,0)+.12),None)
bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.52,depth=.018,location=(0,0,0))
shadow=bpy.context.object; shadow.name='Rider_Shadow_Ellipse'; shadow.scale=(1.8,.8,1)
shadow.rotation_euler[0]=math.atan(.085); shadow.data.materials.append(shadow_mat); shadow.parent=shadow_pivot
rider=pivot('Summit_Rider',(0,0,height(0,0)+1.05),None)
board=cube('Snowboard',(0,0,-1.05),(.80,.14,.025),red,rider,.10)
cube('Board_Top',(0,0,.032),(.48,.142,.006),navy,board,.015)
for side,angle in ((-1,15),(1,-9)):
    binding=cube(f'Binding_{side}',(side*.48,0,.065),(.055,.14,.022),black,board,.022); binding.rotation_euler[2]=math.radians(angle)
# Torso hierarchy, independent from contact-anchored legs.
pelvis=pivot('Rider_Pelvis_Pivot',(0,0,-.27),rider)
cube('Rider_Pelvis_Mesh',(0,0,0),(.23,.14,.12),pants,pelvis,.07)
torso=pivot('Rider_Torso_Pivot',(0,0,.38),pelvis)
lower=cube('Rider_Jacket_Lower',(0,0,0),(.28,.16,.22),navy,torso,.10); lower.rotation_euler=(.18,0,-.18)
upper=cube('Rider_Jacket_Upper',(0,0,.26),(.35,.19,.18),navy,torso,.12); upper.rotation_euler=(.18,0,-.18)
neck=pivot('Rider_Neck_Pivot',(0,0,.50),torso)
bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.075,depth=.16); bal=bpy.context.object; bal.name='Rider_Balaclava'; bal.location=(0,0,0); bal.data.materials.append(black); bal.parent=neck
bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.145); helmet=bpy.context.object; helmet.name='Rider_Helmet'; helmet.location=(0,0,.14); helmet.scale=(1,.92,1.08); helmet.data.materials.append(orange); helmet.parent=neck
goggles=cube('Rider_Goggles',(-.035,-.13,.16),(.12,.025,.045),amber,neck,.025); goggles.rotation_euler[2]=-.28
# Legs are root children so torso COM can shift without moving boot contact.
for label,side in (('L',-1),('R',1)):
    hip=(side*.19,0,-.25); knee_delta=(side*.19,-.16,-.30); ankle_delta=(side*.10,.16,-.27)
    hip_p=pivot(f'Rider_Hip_{label}_Pivot',hip,rider); limb(f'Rider_Thigh_{label}',knee_delta,.105,pants,hip_p)
    knee_p=pivot(f'Rider_Knee_{label}_Pivot',knee_delta,hip_p); limb(f'Rider_Shin_{label}',ankle_delta,.09,pants,knee_p)
    ankle_p=pivot(f'Rider_Ankle_{label}_Pivot',ankle_delta,knee_p)
    boot=cube(f'Boot_{label}',(0,0,-.08),(.075,.145,.075),black,ankle_p,.045); boot.rotation_euler[2]=math.radians(15 if side<0 else -9)
# Arms descend from torso via shoulder/elbow pivots.
for label,side in (('L',-1),('R',1)):
    shoulder=(side*.31,0,.13); elbow_delta=(side*.17,-.10,-.16); hand_delta=(side*.10,-.06,-.16)
    shoulder_p=pivot(f'Rider_Shoulder_{label}_Pivot',shoulder,torso); limb(f'Rider_UpperArm_{label}',elbow_delta,.075,navy,shoulder_p)
    elbow_p=pivot(f'Rider_Elbow_{label}_Pivot',elbow_delta,shoulder_p); limb(f'Rider_Forearm_{label}',hand_delta,.065,navy,elbow_p)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.08); glove=bpy.context.object; glove.name=f'Rider_Glove_{label}'; glove.location=hand_delta; glove.data.materials.append(black); glove.parent=elbow_p
for data in bpy.data.meshes:
    if not data.uv_layers: data.uv_layers.new(name='UVMap')
out=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','assets','workbench','summit_rush.glb'))
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_apply=True,export_materials='EXPORT',export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
print(out)
