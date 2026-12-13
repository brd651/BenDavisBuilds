"""Check the renderer contract, skin weights, local dependencies and clip structure."""

from pathlib import Path
import json
import struct


def check(path):
    src = path.read_bytes()
    magic, version, size, hdr, tag = struct.unpack_from("<4sIII4s", src)
    assert (magic, version, size, tag) == (b"glTF", 2, len(src), b"JSON")
    doc = json.loads(src[20 : 20 + hdr])
    binary = src[28 + hdr :]
    assert doc["buffers"] == [{"byteLength": len(binary)}] and "images" not in doc
    assert len(doc["meshes"]) == 1

    def data(i):
        a = doc["accessors"][i]
        view = doc["bufferViews"][a["bufferView"]]
        start = view["byteOffset"]
        assert start % 4 == 0 and start + view["byteLength"] <= len(binary)
        return binary[start : start + view["byteLength"]]

    for p in doc["meshes"][0]["primitives"]:
        attr = p["attributes"]
        count = doc["accessors"][attr["POSITION"]]["count"]
        assert count and len(data(attr["POSITION"])) == count * 12
        assert len(data(attr["NORMAL"])) == count * 12
        assert (
            len(data(attr["COLOR_0"])) == count * 4
            and len(data(attr["TEXCOORD_0"])) == count * 8
        )
        b = data(p["indices"])
        fmt = "<H" if doc["accessors"][p["indices"]]["componentType"] == 5123 else "<I"
        assert (
            len(b) % (3 * struct.calcsize(fmt)) == 0
            and max(x[0] for x in struct.iter_unpack(fmt, b)) < count
        )
        if "skins" in doc:
            assert max(data(attr["JOINTS_0"])) < len(doc["skins"][0]["joints"])
            weights = data(attr["WEIGHTS_0"])
            assert len(weights) == 4 * count and all(
                sum(v) == 255 for v in struct.iter_unpack("4B", weights)
            )
    if path.stem in ("rook", "vela", "kit", "sol") or path.stem.startswith("resident"):
        assert {a["name"] for a in doc["animations"]} == {"walk", "run", "sprint"}
        for clip in doc["animations"]:
            assert len(clip["channels"]) == 10
            for track in clip["samplers"]:
                for x, y, z, w in struct.iter_unpack("<4f", data(track["output"])):
                    assert y == 0 and z == 0 and abs(x * x + w * w - 1) < 0.0001


root = Path(__file__).resolve().parents[1]
paths = list((root / "meshes").glob("*.glb"))
assert paths
for path in paths:
    check(path)
print(len(paths), "self-contained GLBs passed")
