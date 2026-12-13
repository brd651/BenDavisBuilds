"""Blender headless quadric simplification for crowds and architectonic details."""

import bpy
from mathutils.kdtree import KDTree
from form import Model
from guardian import actor


def simplify(source, ratio, combine=False):
    output = Model()
    output.bones = source.bones
    output.clips = source.clips
    for material, pieces in source.parts.items():
        xyz = []
        faces = []
        uv = []
        skin = []
        col = []
        for points, indices, tex, weights, colors in pieces:
            base = len(xyz)
            faces.extend(tuple(i + base for i in tri) for tri in indices)
            xyz.extend(points)
            uv.extend(tex)
            skin.extend(weights)
            col.extend(colors)
        mesh = bpy.data.meshes.new(material)
        mesh.from_pydata(xyz, [], faces)
        mesh.update()
        node = bpy.data.objects.new(material, mesh)
        bpy.context.collection.objects.link(node)
        l = node.modifiers.new("Reduced detail", "DECIMATE")
        l.ratio = ratio
        l.use_collapse_triangulate = True
        result = node.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
        tree = KDTree(len(xyz))
        for j, v in enumerate(xyz):
            tree.insert(v, j)
        tree.balance()
        v = [tuple(pt.co) for pt in result.vertices]
        tri = [tuple(f.vertices) for f in result.polygons]

        def nearest(values):
            return [values[tree.find(p)[1]] for p in v]

        dest = "enamel" if combine else material
        if tri:
            output.parts.setdefault(dest, []).append(
                (v, tri, nearest(uv), nearest(skin), nearest(col))
            )
        bpy.data.objects.remove(node, do_unlink=True)
        bpy.data.meshes.remove(mesh)
    return output


if __name__ == "__main__":
    for i in range(4):
        simplify(actor(i), 0.24, True).save("resident" + str(i))

    import sets, machines

    original = Model.save

    def emit(self, name):
        ratios = {
            "fins": 0.6,
            "bank": 0.29,
            "bay": 0.42,
            "cell": 0.63,
            "lock": 0.41,
            "socket": 0.57,
            "citadel": 0.54,
            "express": 0.6,
            "porter": 0.52,
            "patrol": 0.59,
            "freight": 0.5,
        }
        if name in ratios:
            original(simplify(self, ratios[name]), name)

    Model.save = emit
    for f in [
        sets.citadel,
        sets.bank,
        sets.chamber,
        sets.socket,
        sets.processor,
        sets.cell,
        sets.terminal,
        machines.porter,
        machines.carriage,
        machines.transit,
    ]:
        f()
