# Chạy trong Blender, do lib/blender.mjs gọi:
#   blender -b phim.blend --python phim.py -- chuyen-dong.json chuyen-dong.bin <thư mục ảnh>
# Dùng chung cho mọi tập có phim.blend. Đặt từng vật của phim.blend theo chuyển động lấy từ scene.js rồi vẽ mỗi khung ra một ảnh; khung đã có thì bỏ qua.
# Thuộc tính của vật trong phim.blend: "me" = số thứ tự trong blender.json, "pool" + "k" = con thứ k của một đàn,
# "off" = lệch thêm, "tint" / "grey" = đổi màu theo cảnh.
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

info_file, data_file, out = sys.argv[sys.argv.index("--") + 1 :][:3]
with open(info_file, encoding="utf-8") as f:
    info = json.load(f)
frames, fps, count, most = info["frames"], info["fps"], info["count"], info["most"]
rows = np.memmap(data_file, np.float32, "r").reshape(frames, -1)

# The parts of a row, in the order lib/chuyen-dong.js writes them.
parts, at = {}, 0
layout = [("m", (count, 16)), ("c", (count, 3)), ("cam", (16,)), ("sc", (4,)), ("puffs", (info["puffs"], 8))]
for name in info["pools"]:
    layout += [(name, (most[name], 16)), (name + "_c", (most[name], 3))]
for name, shape in layout:
    size = int(np.prod(shape))
    parts[name] = (at, at + size, shape)
    at += size
assert at == rows.shape[1], (at, rows.shape)

scene, objects = bpy.context.scene, bpy.data.objects
UP = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])  # three.js is Y up, Blender is Z up
AWAY = Matrix.Translation((0, 0, -60)) @ Matrix.Scale(0.001, 4)
first_colour = np.array(info["c0"]).reshape(-1, 3)
singles = [(o, int(o["me"])) for o in objects if "me" in o]
offsets = {o.name: Matrix(np.array(o["off"]).reshape(4, 4).tolist()) for o, _ in singles if "off" in o}
pools = {}
for name in (*info["pools"], "puffs"):
    pools[name] = sorted((o for o in objects if o.get("pool") == name), key=lambda o: o["k"])
    for _ in range(len(pools[name]), info["puffs"] if name == "puffs" else most[name]):  # another voice may need a few more of a swarm
        more = pools[name][-1].copy()
        more["k"] = len(pools[name])
        scene.collection.objects.link(more)
        pools[name].append(more)


bulbs = [o for o in objects if "me" in o and o.name.endswith("_bongden")]


def hide(o):
    o.matrix_world = AWAY


def place(o, e, offset=None):
    if abs(e[15]) < 0.5 or np.abs(e[:12]).sum() < 1e-6:
        hide(o)
        return False
    m = Matrix((UP @ e.astype(float).reshape(4, 4).T @ UP.T).tolist())
    o.matrix_world = m @ offset if offset is not None else m
    return True


def pose(i):
    d = {name: rows[i, a:b].reshape(shape) for name, (a, b, shape) in parts.items()}
    t = info["at"][i] if "at" in info else i / fps
    for o, k in singles:
        place(o, d["m"][k], offsets.get(o.name))
        colour = d["c"][k]
        if "tint" in o:
            ratio = colour / np.maximum(first_colour[k], 1e-3)
            if o.name.startswith("tube") and ratio[2] > 2:  # the dried mud tube
                ratio = (1.25, 1.55, 2.1)
            o.color = (*[float(min(v, 3)) for v in ratio], 1)
        if "grey" in o:  # the dead queen
            g = min(max((float(colour[2]) - 0.0595) / 0.52, 0), 1)
            o.color = (g, g, g, 1)
    for name in info["pools"]:
        for j, o in enumerate(pools[name]):
            if j >= most[name]:
                hide(o)
            elif place(o, d[name][j]):
                o.color = (*[float(v) for v in d[name + "_c"][j]], 1)
    camera = scene.camera
    camera.matrix_world = Matrix((UP @ d["cam"].astype(float).reshape(4, 4).T).tolist())
    fov, hemi, _, lamp = [float(v) for v in d["sc"]]
    camera.data.angle = math.radians(fov)
    facing = camera.matrix_world.to_3x3().to_4x4()
    for j, o in enumerate(pools["puffs"][: info["puffs"]]):
        x, y, z, size, opacity, *colour = [float(v) for v in d["puffs"][j]]
        if opacity > 0.01:
            turn = Matrix.Rotation(j * 1.7, 4, "Z") @ Matrix.Scale(size * 1.25, 4)
            o.matrix_world = Matrix.Translation((x, -z, y)) @ facing @ turn
            o.color = (*colour, opacity)
        else:
            hide(o)
    lamp_at = bulbs[0].matrix_world.translation + Vector((0, 0, -0.12)) if bulbs else None
    night = min(max((2.05 - hemi) / 1.43, 0), 1)
    day = 1 - night
    sun = objects["MatTroi"].data
    sun.energy = 3.9 * day**1.3 + 0.55 * night
    sun.color = (1 - 0.45 * night, 0.86 - 0.18 * night, 0.68 + 0.32 * night)
    sky = scene.world.node_tree.nodes
    sky["Moi"].inputs[1].default_value = 0.42 * day + 0.13 * night
    sky["Moi"].inputs[0].default_value = (0.80 - 0.45 * night, 0.86 - 0.36 * night, 0.95, 1)
    sky["Nen"].inputs[1].default_value = 1 - 0.86 * night
    objects["DenBu"].data.energy = 60 * day + 8 * night
    room = objects["DenPhong"]
    room.data.energy = 22 * lamp / 3.4
    if lamp_at is not None:
        room.location = lamp_at
    for name in ("BongDen", "bongden"):
        if name in bpy.data.materials:
            bulb = next(n for n in bpy.data.materials[name].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            bulb.inputs["Emission Strength"].default_value = 1.2 + 9 * lamp
    alive = 1 if t < info["dead"] else 0
    for name, speed in (("Moi_tho", 2 * math.pi * 3.2), ("Moi_linh", 2 * math.pi * 3.2), ("Bung_chua", 4.2), ("Bung_chua2", 4.2)):
        if name not in bpy.data.meshes:  # only the termite's swarms and queens move by shape keys
            continue
        keys = bpy.data.meshes[name].shape_keys.key_blocks
        keys[1].value = math.sin(t * speed) * alive
        keys[2].value = (1 - math.cos(t * speed)) / 2 * alive


render = scene.render
render.resolution_x, render.resolution_y, render.resolution_percentage = 1080, 1920, info["scale"]
render.image_settings.media_type = "IMAGE"
render.image_settings.file_format = "JPEG"
render.image_settings.quality = 96
render.use_overwrite = True
scene.eevee.taa_render_samples = info["samples"]
try:
    import gpu

    gpu.init()
    print("card do hoa:", gpu.platform.renderer_get(), flush=True)
except Exception as err:  # only a line for the log
    print("card do hoa: khong ro", type(err).__name__, flush=True)

only = info.get("only") or range(frames)
names = info.get("names")  # by content; the same picture twice in a film is drawn once
for k, i in enumerate(only):
    name = os.path.join(out, names[i] if names else f"{i + 1:06d}")
    if not os.path.exists(name + ".jpg"):
        scene.frame_set(i + 1)
        pose(i)
        render.filepath = name + ".part.jpg"
        bpy.ops.render.render(write_still=True)
        os.replace(name + ".part.jpg", name + ".jpg")
    print(f"hinh {k + 1}/{len(only)}", flush=True)
