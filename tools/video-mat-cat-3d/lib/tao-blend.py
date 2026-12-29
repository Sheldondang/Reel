# Chạy trong Blender, do lib/tao-blend.mjs gọi. Mở phim.blend của tập mối để lấy đèn, máy quay, trời và khói, bỏ mọi vật khác,
# rồi dựng lại từng vật của scene.js. Muốn có chất liệu mới thì thêm một nhánh trong make().
import json
import math
import sys

import bpy

data_file, out = sys.argv[sys.argv.index("--") + 1 :][:2]
with open(data_file, encoding="utf-8") as f:
    data = json.load(f)
scene = bpy.context.scene
for o in list(bpy.data.objects):
    if o.type not in ("LIGHT", "CAMERA") and o.get("pool") != "puffs":
        bpy.data.objects.remove(o)
for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves):
    for item in list(block):
        if not item.users:
            block.remove(item)


def linear(hex_colour, k=1.0):
    v = [int(hex_colour[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[min(1, k * (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)) for c in v], 1)


class Nodes:
    """Short names for the few shader nodes used below."""

    def __init__(self, material):
        self.t = material.node_tree
        self.bsdf = next(n for n in self.t.nodes if n.type == "BSDF_PRINCIPLED")

    def new(self, kind, **values):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in values.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.t.links.new(a, b)

    def set(self, **values):
        for k, v in values.items():
            self.bsdf.inputs[k.replace("_", " ")].default_value = v

    def noise(self, scale, detail=4.0, stretch=None, world=False):
        coord = self.new("NewGeometry").outputs["Position"] if world else self.new("TexCoord").outputs["Object"]
        n = self.new("TexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, detail
        if stretch:
            m = self.new("Mapping")
            m.inputs["Scale"].default_value = stretch
            self.link(coord, m.inputs[0])
            coord = m.outputs[0]
        self.link(coord, n.inputs["Vector"])
        return n.outputs["Factor"] if "Factor" in n.outputs else n.outputs[0]

    def ramp(self, factor, *stops):
        r = self.new("ValToRGB")
        while len(r.color_ramp.elements) < len(stops):
            r.color_ramp.elements.new(0.5)
        for e, (at, colour) in zip(r.color_ramp.elements, stops, strict=True):
            e.position, e.color = at, colour
        self.link(factor, r.inputs[0])
        return r.outputs[0]

    def bump(self, height, strength, distance=0.01):
        b = self.new("Bump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = strength, distance
        self.link(height, b.inputs["Height"])
        self.link(b.outputs[0], self.bsdf.inputs["Normal"])

    def colour(self, socket):
        self.link(socket, self.bsdf.inputs["Base Color"])


def tiles(n, size, light, dark, rough):
    """Floor tiles by world position, with a groove between them."""
    pos = n.new("SeparateXYZ")
    n.link(n.new("NewGeometry").outputs["Position"], pos.inputs[0])

    def math_(op, a, b=None):
        m = n.new("Math", operation=op)
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                n.link(v, m.inputs[i])
        return m.outputs[0]

    cells, edges = [], []
    for axis in "XY":
        v = math_("DIVIDE", math_("ADD", pos.outputs[axis], 40.0), size)
        cells.append(math_("FLOOR", v))
        f = math_("FRACT", v)
        edges.append(math_("MINIMUM", f, math_("SUBTRACT", 1.0, f)))
    odd = math_("MODULO", math_("ADD", *cells), 2.0)
    groove = math_("LESS_THAN", math_("MINIMUM", *edges), 0.022)
    mix = n.new("Mix", data_type="RGBA")
    n.link(odd, mix.inputs["Factor"])
    mix.inputs[6].default_value, mix.inputs[7].default_value = light, dark
    stain = n.new("Mix", data_type="RGBA", blend_type="MULTIPLY")
    stain.inputs["Factor"].default_value = 0.35
    n.link(mix.outputs[2], stain.inputs[6])
    n.link(n.ramp(n.noise(5, 6, world=True), (0.3, (0.55, 0.5, 0.45, 1)), (0.7, (1, 1, 1, 1))), stain.inputs[7])
    line = n.new("Mix", data_type="RGBA")
    n.link(groove, line.inputs["Factor"])
    n.link(stain.outputs[2], line.inputs[6])
    line.inputs[7].default_value = (0.09, 0.08, 0.07, 1)
    n.colour(line.outputs[2])
    n.bump(math_("SUBTRACT", 1.0, groove), 0.6, 0.012)
    n.set(Roughness=rough)


made = {}
# tank water, a puddle, pond water, the water's surface, tank glass, a net, a plastic bag: how much each one covers
CLEAR = {"nuocho": 0.05, "nuocho2": 0.5, "nuocao": 0.2, "matnuoc": 0.3, "kinhho": 0.015, "luoi": 0.4, "baoni": 0.1}
UNNAMED = {"#ffcfa8": ("da_nguoi", "#f0b48a"), "#ffffff": ("vai", "#f7f4ee")}  # the engine's skin and cuffs


def make(name, colour):
    if (name, colour) in made:
        return made[name, colour]
    m = bpy.data.materials.new(name if name == "bongden" else f"{name}{colour}")
    m.use_nodes = True
    n = Nodes(m)
    c = linear(colour)
    n.set(Base_Color=c, Roughness=0.5)
    if name in ("gian", "gianCon"):
        paint = n.new("VertexColor", layer_name="Col")
        tint = n.new("Mix", data_type="RGBA", blend_type="MULTIPLY")
        tint.inputs["Factor"].default_value = 1
        n.link(paint.outputs[0], tint.inputs[6])
        n.link(n.new("ObjectInfo").outputs["Color"], tint.inputs[7])
        veins = n.new("Mix", data_type="RGBA", blend_type="MULTIPLY")
        veins.inputs["Factor"].default_value = 0.45
        n.link(tint.outputs[2], veins.inputs[6])
        grain = n.noise(16, 3, (0.35, 5, 5))
        n.link(n.ramp(grain, (0.35, (0.45, 0.36, 0.3, 1)), (0.65, (1, 1, 1, 1))), veins.inputs[7])
        n.colour(veins.outputs[2])
        n.bump(grain, 0.25, 0.02)
        n.set(Roughness=0.3, Coat_Weight=0.55, Coat_Roughness=0.18, Subsurface_Weight=0.08)
    elif name == "trung":  # eggs, larvae, crumbs: painted by their vertices, soft and a little see-through
        paint = n.new("VertexColor", layer_name="Col")
        n.colour(paint.outputs[0])
        n.bump(n.noise(4, 3), 0.12, 0.03)
        n.set(Roughness=0.35, Coat_Weight=0.25, Subsurface_Weight=0.25, Subsurface_Radius=(0.3, 0.2, 0.1))
    elif name == "ca":  # wet fish skin: painted by its vertices, tinted per fish, tiny scales
        paint = n.new("VertexColor", layer_name="Col")
        tint = n.new("Mix", data_type="RGBA", blend_type="MULTIPLY")
        tint.inputs["Factor"].default_value = 1
        n.link(paint.outputs[0], tint.inputs[6])
        n.link(n.new("ObjectInfo").outputs["Color"], tint.inputs[7])
        n.colour(tint.outputs[2])
        n.bump(n.noise(75, 2), 0.22, 0.006)
        n.set(Roughness=0.32, Coat_Weight=0.45, Coat_Roughness=0.15, Subsurface_Weight=0.05)
    elif name in CLEAR:  # thin and without a highlight, or the sun on the front sheet hides the fish behind it
        shiny = name in ("matnuoc", "baoni")
        n.set(Alpha=CLEAR[name], Roughness=0.12 if shiny else 0.6)
        if not shiny:
            n.bsdf.inputs["Specular IOR Level"].default_value = 0.1
        m.surface_render_method = "BLENDED"
    elif name == "giotnuoc":  # drops and bubbles
        n.set(Roughness=0.05, Coat_Weight=0.6, Alpha=0.75)
        m.surface_render_method = "BLENDED"
    elif name in ("dat", "hang", "vien"):  # soil: the cut face and its lids share one pattern, by world position
        world = name != "vien"
        n.colour(
            n.ramp(n.noise(4.5, 9, world=world), (0.3, linear(colour, 0.55)), (0.52, linear(colour)), (0.75, linear(colour, 1.35)))
        )
        n.bump(n.noise(16, 8, world=world), 0.55, 0.03)
        n.set(Roughness=0.95)
    elif name in ("co", "la"):
        n.colour(n.ramp(n.noise(9, 7), (0.3, linear(colour, 0.6)), (0.7, linear(colour, 1.15))))
        n.bump(n.noise(38, 6), 0.7 if name == "co" else 0.25, 0.02)
        n.set(Roughness=0.8 if name == "co" else 0.5, Subsurface_Weight=0.1)
    elif name == "kien":
        n.colour(n.ramp(n.noise(14, 4), (0.3, linear(colour, 0.7)), (0.7, linear(colour, 1.2))))
        n.set(Roughness=0.28, Coat_Weight=0.6, Coat_Roughness=0.15)
    elif name == "chan":  # thin legs: no shine, or the sun turns them white
        n.set(Roughness=0.9)
        n.bsdf.inputs["Specular IOR Level"].default_value = 0.08
    elif name == "vocay":  # bark and roots
        n.colour(n.ramp(n.noise(7, 9, (1, 1, 0.3)), (0.3, linear(colour, 0.5)), (0.7, linear(colour, 1.2))))
        n.bump(n.noise(16, 8, (1, 1, 0.25)), 0.8, 0.03)
        n.set(Roughness=0.9)
    elif name == "bun":  # wet mud, smoothed by hand
        n.colour(n.ramp(n.noise(6, 5), (0.3, linear(colour, 0.75)), (0.7, linear(colour, 1.15))))
        n.bump(n.noise(14, 4), 0.25, 0.02)
        n.set(Roughness=0.3, Coat_Weight=0.35, Coat_Roughness=0.3)
    elif name == "xac":  # an empty skin: thin, amber, light shows through
        paint = n.new("VertexColor", layer_name="Col")
        n.colour(paint.outputs[0])
        n.bump(n.noise(12, 4), 0.2, 0.02)
        n.set(Roughness=0.3, Coat_Weight=0.4, Alpha=0.78, Subsurface_Weight=0.2, Subsurface_Radius=(0.3, 0.15, 0.05))
        m.surface_render_method = "DITHERED"
    elif name in ("canh", "canhtrong"):
        n.set(Roughness=0.15, Coat_Weight=0.5, Alpha=0.55 if name == "canh" else 0.2)
        m.surface_render_method = "BLENDED"
    elif name == "go":
        grain = n.noise(3.2, 8, (1.0, 9, 9))
        n.colour(n.ramp(grain, (0.28, linear(colour, 0.42)), (0.5, linear(colour, 0.85)), (0.75, linear(colour, 1.2))))
        n.bump(n.noise(14, 6, (0.8, 14, 14)), 0.28, 0.006)
        n.set(Roughness=0.52)
    elif name == "gach":
        tiles(n, 0.5, linear("#efe3d0"), linear("#7faea2"), 0.22)
    elif name == "gachtam":
        tiles(n, 0.26, linear("#eef4f6"), linear("#8fb9cd"), 0.18)
    elif name in ("men", "su"):
        n.set(Roughness=0.12, Coat_Weight=0.5)
        n.bump(n.noise(3, 2), 0.12, 0.01)
    elif name == "kimloai":
        n.set(Metallic=1.0, Roughness=0.24)
        n.bump(n.noise(30, 3, (1, 12, 1)), 0.06, 0.003)
    elif name in ("ly", "nuoc", "guong", "kinh"):
        n.set(Roughness=0.05, Coat_Weight=0.6)
        if name in ("ly", "nuoc"):
            n.set(Alpha=0.42 if name == "ly" else 0.8)
            m.surface_render_method = "BLENDED"
        if name == "guong":
            n.set(Metallic=0.9)
        if name == "kinh":
            n.set(Emission_Color=c, Emission_Strength=0.35)
    elif name in ("bongden", "trang"):
        n.set(Emission_Color=c, Emission_Strength=3.0)
    elif name == "mui":
        n.set(Emission_Color=c, Emission_Strength=0.9, Alpha=0.75)
        m.surface_render_method = "BLENDED"
    elif name in ("tuong", "betong", "da"):
        dark = linear(colour, 0.8 if name != "betong" else 0.62)
        n.colour(n.ramp(n.noise(2.2 if name == "tuong" else 11, 8), (0.3, dark), (0.7, linear(colour, 1.05))))
        n.bump(n.noise(45, 5), {"tuong": 0.16, "betong": 0.5, "da": 0.04}[name], 0.008)
        n.set(Roughness={"tuong": 0.85, "betong": 0.9, "da": 0.25}[name])
    elif name in ("carton", "giay", "bangkeo"):
        n.colour(n.ramp(n.noise(26, 5, (1, 1, 14)), (0.3, linear(colour, 0.82)), (0.7, linear(colour, 1.05))))
        n.bump(n.noise(30, 2, (9, 1, 1)), 0.2, 0.005)
        n.set(Roughness=0.88 if name != "bangkeo" else 0.2)
    elif name in ("vai", "tay_ao"):
        n.bump(n.noise(60, 3), 0.5, 0.008)
        n.set(Roughness=0.95)
    elif name == "da_nguoi":
        n.set(Roughness=0.55, Subsurface_Weight=0.15, Subsurface_Radius=(0.1, 0.03, 0.015))
        n.bump(n.noise(40, 4), 0.06, 0.004)
    elif name == "ba":
        n.set(Roughness=0.12, Coat_Weight=0.7, Subsurface_Weight=0.25)
    elif name == "boctrung":
        n.set(Roughness=0.32, Coat_Weight=0.4)
    elif name == "phan":
        n.set(Roughness=0.7)
    elif name in ("nhua", "caosu", "keodinh", "bich", "keo"):
        n.set(Roughness={"nhua": 0.32, "caosu": 0.65, "keodinh": 0.08, "bich": 0.25, "keo": 0.4}[name])
        n.bump(n.noise(7 if name == "bich" else 50, 4), 0.7 if name == "bich" else 0.08, 0.03 if name == "bich" else 0.004)
    else:  # sơn, vụn và mọi thứ chưa có tên riêng
        n.colour(n.ramp(n.noise(5, 6), (0.3, linear(colour, 0.88)), (0.7, linear(colour, 1.04))))
        n.bump(n.noise(36, 4), 0.1, 0.005)
        n.set(Roughness=0.42)
    made[name, colour] = m
    return m


def mesh(name, g):
    p = g["p"]
    # three.js is Y up, Blender is Z up; equal corners become one vertex, so the surface shades smoothly
    seen, verts, where, colours = {}, [], [], []
    for i in range(0, len(p), 3):
        key = (round(p[i], 4), round(p[i + 1], 4), round(p[i + 2], 4), tuple(g["c"][i : i + 3]) if g["c"] else 0)
        if key not in seen:
            seen[key] = len(verts)
            verts.append((p[i], -p[i + 2], p[i + 1]))
            if g["c"]:
                colours.append(g["c"][i : i + 3])
        where.append(seen[key])
    index = g["i"] or range(len(p) // 3)
    faces = [tuple(where[k] for k in index[j : j + 3]) for j in range(0, len(index), 3)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], [f for f in faces if len(set(f)) == 3])
    if colours:
        layer = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        for i, c in enumerate(colours):
            layer.data[i].color = (*c, 1)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(38))
    kind = g["mat"], g["col"]
    if not kind[0]:  # drawn by lib/engine.js: the table comes first, then hands
        kind = ("go", "#c9955f") if name == "vat000" else UNNAMED.get(g["col"], ("tay_ao", g["col"]))
    me.materials.append(make(*kind))
    me.validate()
    return me


for k, g in enumerate(data["meshes"]):
    o = bpy.data.objects.new(f"vat{k:03d}_{g['mat'] or 'tay'}", mesh(f"vat{k:03d}", g))
    o["me"] = k
    scene.collection.objects.link(o)
for k, g in enumerate(data["pools"]):
    o = bpy.data.objects.new(f"dan{k}_0", mesh(f"dan{k}", g))
    o["pool"], o["k"] = f"dan{k}", 0
    scene.collection.objects.link(o)
scene.render.filepath = "//"
bpy.data.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=out, compress=True, relative_remap=False)
