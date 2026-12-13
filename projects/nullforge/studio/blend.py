"""Assemble the editable Blender scene from deterministic runtime sources."""

import bpy
from pathlib import Path
import sys

directory = Path(__file__).resolve().parents[1] / "meshes"


def assembly(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for i, source in enumerate(sorted(directory.glob("*.glb"))):
        collection = bpy.data.collections.new(source.stem)
        bpy.context.scene.collection.children.link(collection)
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(source), import_pack_images=False)
        objects = set(bpy.data.objects) - before
        for o in objects:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            collection.objects.link(o)
            if not o.parent:
                o.location.x += (i % 5) * 16
                o.location.y += (i // 5) * 18
            if o.type == "MESH":
                assert len(o.data.polygons) > 0 and len(o.data.uv_layers) > 0
                o.data.validate(verbose=True)
    print(
        "Workshop meshes",
        len(bpy.data.meshes),
        "skeletons",
        len(bpy.data.armatures),
        "actions",
        len(bpy.data.actions),
    )
    assert len(bpy.data.armatures) >= 2 and len(bpy.data.actions) >= 3
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(path).resolve()), compress=True)


if __name__ == "__main__":
    assembly(sys.argv[-1])
