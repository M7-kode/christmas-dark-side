"""uv pip install --python /usr/bin/python3 --target .blendpy numpy; PYTHONPATH=.blendpy blender -b --python-use-system-env --python tools/optimize_models.py
Scans -> light GLB (decimated, 512px WebP)."""
import bpy, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/models"; OUT.mkdir(parents=True, exist_ok=True)
BUDGET = {"garden_gnome": 6000, "tree_stump_01": 5000, "wooden_barrels_01": 6000, "vintage_grandfather_clock_01": 7000,
          "cardboard_box_01": 3500, "vintage_suitcase": 5000, "barrel_stove": 6000, "vintage_crutches_01": 2500, "moon_rock_02": 1500, "pipe_wrench": 2500, "WetFloorSign_01": 1200, "SchoolDesk_01": 4000, "metal_toolbox": 3500,
          "hanging_industrial_lamp": 2500, "wooden_display_shelves_01": 3000, "alarm_clock_01": 3000, "rubber_duck_toy": 1800, "Megaphone_01": 3000}
for d in sorted((ROOT / ".assets").iterdir()):
    src, dst = d / f"{d.name}.gltf", OUT / f"{d.name}.glb"
    if not src.exists() or dst.exists(): continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    ms = [o for o in bpy.data.objects if o.type == "MESH"]
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in ms)
    r = min(1, BUDGET.get(d.name, 6000) / tris)
    for o in ms:
        if r < 1:
            m = o.modifiers.new("d", "DECIMATE"); m.ratio = r
    for im in bpy.data.images:
        if im.size[0] > 512: im.scale(512, 512)
    bpy.ops.export_scene.gltf(filepath=str(dst), export_format="GLB", export_image_format="WEBP", export_image_quality=78, export_apply=True, export_animations=False, export_tangents=False)
    pts = [o.matrix_world @ __import__("mathutils").Vector(c) for o in ms for c in o.bound_box]
    size = [round(max(p[i] for p in pts) - min(p[i] for p in pts), 2) for i in range(3)]
    print("GLB", d.name, tris, "->", int(tris * r), "size(xyz, z up)", size, dst.stat().st_size // 1024, "KB", len(ms), "meshes", flush=True)
