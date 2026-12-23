# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "numpy"]
# ///
"""Download CC0 assets from Poly Haven into .assets/ then write web-sized textures.
Models are optimised afterwards by tools/optimize_models.sh"""
import sys, json, urllib.request, pathlib, io
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW, TEX = ROOT / ".assets", ROOT / "public/tex"
MODELS = """wooden_lantern_01 vintage_grandfather_clock_01 vintage_suitcase cardboard_box_01 tree_stump_01
wooden_ladder garden_gnome barrel_stove standing_chalkboard_01 wooden_barrels_01 vintage_crutches_01
ArmChair_01 moon_rock_02 wooden_crate_02 pipe_wrench WetFloorSign_01 SchoolDesk_01 drill_press_01 metal_toolbox
hanging_industrial_lamp wooden_display_shelves_01 alarm_clock_01 rubber_duck_toy Megaphone_01""".split()
TEXTURES = {"snow_02": 1024, "pine_bark": 512, "weathered_brown_planks": 512,
            "velour_velvet": 512, "knitted_fleece": 512, "curly_teddy_natural": 512}

def get(url):
    r = urllib.request.Request(url, headers={"User-Agent": "asset-fetcher/1.0"})
    return urllib.request.urlopen(r, timeout=60).read()

def save(p, url):
    """Resume-friendly: skip what is already on disk, never leave half a file."""
    if p.exists() and p.stat().st_size: return
    p.parent.mkdir(parents=True, exist_ok=True)
    t = p.with_name(p.name + ".part"); t.write_bytes(get(url)); t.rename(p)

def files(a): return json.loads(get(f"https://api.polyhaven.com/files/{a}"))

def model(a):
    g = files(a)["gltf"]["1k"]["gltf"]; d = RAW / a; d.mkdir(parents=True, exist_ok=True)
    save(d / f"{a}.gltf", g["url"])
    for rel, inf in g["include"].items():
        p = (d / rel).resolve(); assert d.resolve() in p.parents
        save(p, inf["url"])
    return a

def texture(a):
    f = files(a); TEX.mkdir(parents=True, exist_ok=True)
    for key, short in (("Diffuse", "col"), ("nor_gl", "nor"), ("Rough", "rgh")):
        if key not in f: print("  missing", a, key); continue
        out = TEX / f"{a}_{short}.webp"
        if out.exists(): continue
        im = Image.open(io.BytesIO(get(f[key]["1k"]["jpg"]["url"]))).convert("RGB")
        im.resize((TEXTURES[a],) * 2, Image.LANCZOS).save(out, quality=82)
    return a

def hdri(a):
    f = files(a)["hdri"]["1k"]["hdr"]["url"]; (ROOT / "public/tex").mkdir(parents=True, exist_ok=True)
    save(ROOT / "public/tex/night.hdr", f); return a

with ThreadPoolExecutor(6) as ex:
    js = []
    if "models" in sys.argv: js += [ex.submit(model, m) for m in MODELS]
    if "textures" in sys.argv: js += [ex.submit(hdri, "rogland_moonlit_night")] + [ex.submit(texture, t) for t in TEXTURES]
    for j in js:
        try: print("ok", j.result(), flush=True)
        except Exception as e: print("FAIL", repr(e))
