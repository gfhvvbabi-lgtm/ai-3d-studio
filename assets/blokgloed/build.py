"""Generate the studio GLB and mobile sprites: blender -b -t 4 -P assets/blokgloed/build.py."""
from pathlib import Path
import bpy

OUT = Path(__file__).resolve().parent
COLORS = [
    ("Amethist", "a777ed"), ("Robijn", "f75f82"), ("IJsblauw", "5ee0f6"),
    ("Amber", "ffc16a"), ("Smaragd", "63dfa7"), ("Saffier", "7596f8"),
]

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 160
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.world.color = (.28,.28,.28)

def linear(channel):
    channel = int(channel,16)/255
    return channel/12.92 if channel<=.04045 else ((channel+.055)/1.055)**2.4

def material(name,color,roughness,metallic,coat):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color,1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color,1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Coat Weight"].default_value = coat
    return result

def box(name,dimensions,z,bevel,finish,parent):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,z))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.data.materials.append(finish)
    edge = obj.modifiers.new("Afgeschuinde randen","BEVEL")
    edge.width, edge.segments = bevel, 4
    obj.modifiers.new("Vlaknormalen","WEIGHTED_NORMAL")
    obj.parent = parent
    return obj

def aim(obj):
    obj.rotation_euler = (-obj.location).to_track_quat("-Z","Y").to_euler()

def area(name,xyz,energy,size,color):
    light = bpy.data.lights.new(name,"AREA")
    light.energy, light.shape, light.size, light.color = energy,"DISK",size,color
    obj = bpy.data.objects.new(name,light)
    scene.collection.objects.link(obj)
    obj.location = xyz
    aim(obj)

area("Hoofdlicht",(-2,3,4),340,2.4,(.92,.96,1))
area("Invullicht",(2,-2.5,2),145,2,(1,.82,.72))
area("Randlicht",(3,2,1.3),220,1.5,(.63,.8,1))
bpy.ops.object.camera_add(location=(.13,-1.55,5))
scene.camera = bpy.context.object
aim(scene.camera)
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 1.15

sprites = OUT/"sprites"
sprites.mkdir(exist_ok=True)
tiles = []
for number,(name,code) in enumerate(COLORS,1):
    rgb = tuple(linear(code[i:i+2]) for i in (0,2,4))
    base = material(f"{name} · donkere flank",tuple(v*.24 for v in rgb),.33,.24,.34)
    trim = material(f"{name} · lichte rand",tuple(min(1,v*1.14) for v in rgb),.23,.29,.45)
    face = material(f"{name} · gepolijst vlak",rgb,.27,.12,.48)
    tile = bpy.data.objects.new(name,None)
    scene.collection.objects.link(tile)
    box("Onderzijde",(.98,.98,.20),-.085,.076,base,tile)
    box("Lichtrand",(.957,.957,.12),.026,.058,trim,tile)
    box("Bovenvlak",(.875,.875,.16),.082,.064,face,tile)
    scene.render.filepath = str(sprites/f"{number}.png")
    bpy.ops.render.render(write_still=True)
    tile.location = (((number-1)%3-1)*1.25,((number-1)//3-.5)*1.25,0)
    for mesh in tile.children:
        mesh.hide_render = True
    tiles.append(tile)

bpy.ops.object.select_all(action="DESELECT")
for tile in tiles:
    tile.select_set(True)
    for mesh in tile.children:
        mesh.hide_render = False
        mesh.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT/"blokgloed.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
)
