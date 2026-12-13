"""Y-up loft and sweep workshop. Output is a self-contained glTF 2 binary."""

from math import sin, cos, pi
from pathlib import Path
import json, struct
import numpy as np

OUT = Path(__file__).resolve().parents[1] / "meshes"
# metallic, roughness
finish = {
    "alloy": (0.82, 0.31),
    "enamel": (0.4, 0.38),
    "textile": (0, 0.8),
    "dermis": (0, 0.57),
    "lamp": (0, 0.24),
    "glass": (0.61, 0.16),
}
black = "101622"
silver = "c8d2d6"
brass = "db9d39"
white = "f1ece0"
slate = "394450"
ice = "82f7dd"
rust = "b95328"


class Model:
    def __init__(self):
        self.parts = {}
        self.bones = {}
        self.clips = {}
        self.j = "root"
        self.bone("root", None, (0, 0, 0))

    def bone(self, name, parent, point):
        self.bones[name] = (parent, np.array(point, dtype=float))

    def loft(self, colour, rings, finish="alloy", n=16, bone=None, power=1, warp=None):
        # Each cross section is y, lateral radius, depth, x, z, optional joint blend.
        v = []
        weights = []
        uv = []
        colors = []
        ix = []
        base = np.array(bytes_to_rgb(colour))
        for k, row in enumerate(rings):
            y, w, d, x, z = row[:5]
            joint = row[5] if len(row) > 5 else bone or self.j
            if isinstance(joint, str):
                joint = (joint, joint, 0.0)
            for a in range(n):
                theta = a * 2 * pi / n
                c, s = cos(theta), sin(theta)
                r = lambda t: np.sign(t) * abs(t) ** power
                pos = (x + w * r(s), y, z + d * r(c))
                if warp:
                    pos = warp(pos, theta, k)
                v.append(pos[:3])
                uv.append((a / n, k / (len(rings) - 1)))
                colors.append(base * (pos[3] if len(pos) > 3 else 1))
                weights.append(joint)
                if k:
                    b = (k - 1) * n + a
                    f = (k - 1) * n + (a + 1) % n
                    ix.extend(((b, f, b + n), (b + n, f, f + n)))
        self.parts.setdefault(finish, []).append((v, ix, uv, weights, colors))

    def oval(self, col, xyz, size, mat="alloy", bone=None, n=12, steps=7):
        x, y, z = xyz
        w, h, d = size
        self.loft(
            col,
            [
                (y + h * sin(a), w * cos(a), d * cos(a), x, z)
                for a in np.linspace(-1.565, 1.565, steps)
            ],
            mat,
            n,
            bone,
        )

    def panel(self, col, center, size, mat="alloy", bone=None, b=0.1, angle=0):
        x, y, z = center
        w, h, d = [a * 0.5 for a in size]
        lip = min(w, d, h) * b

        def turn(p, t, k):
            a, yy, c = p
            return (
                x + a * cos(angle) + c * sin(angle),
                yy,
                z + c * cos(angle) - a * sin(angle),
            )

        self.loft(
            col,
            [
                (y + dy, rw, rd, 0, 0)
                for dy, rw, rd in [
                    (-h, 0, 0),
                    (-h, w - lip, d - lip),
                    (-h + lip, w, d),
                    (h - lip, w, d),
                    (h, w - lip, d - lip),
                    (h, 0, 0),
                ]
            ],
            mat,
            12,
            bone,
            0.23,
            turn,
        )

    def sweep(self, col, rows, mat="alloy", bone=None, n=9):
        # Parallel-transport cross sections along an arbitrary 3D spline.
        frames = []
        up = None
        for i, row in enumerate(rows):
            axis = np.subtract(
                rows[min(i + 1, len(rows) - 1)][:3], rows[max(i - 1, 0)][:3]
            )
            axis = axis / np.linalg.norm(axis)
            if up is None:
                up = np.eye(3)[np.argmin(abs(axis))]
            side = np.cross(up, axis)
            side /= np.linalg.norm(side)
            up = np.cross(axis, side)
            frames.append((side, up))

        def bend(p, t, k):
            side, up = frames[k]
            return np.array(rows[k][:3]) + side * p[0] + up * p[2]

        self.loft(
            col,
            [(i, r[3], r[4] if len(r) > 4 else r[3], 0, 0) for i, r in enumerate(rows)],
            mat,
            n,
            bone,
            1,
            bend,
        )

    def save(self, name):
        data = bytearray()
        doc = {
            "asset": {"version": "2.0", "generator": "Nullforge Workshop"},
            "bufferViews": [],
            "accessors": [],
            "materials": [],
            "meshes": [{"name": name, "primitives": []}],
            "nodes": [],
            "scenes": [{"nodes": [0]}],
            "scene": 0,
        }

        def acc(values, dtype, typ, limits=False, normalized=False):
            a = np.asarray(values, dtype=dtype)
            data.extend(bytes((-len(data)) % 4))
            j = len(doc["accessors"])
            doc["bufferViews"].append(
                dict(buffer=0, byteOffset=len(data), byteLength=a.nbytes)
            )
            data.extend(a.tobytes())
            obj = dict(
                bufferView=j,
                count=len(a),
                componentType={"f": 5126, "B": 5121, "H": 5123, "I": 5125}[dtype],
                type=typ,
            )
            if limits:
                obj.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
            if normalized:
                obj["normalized"] = True
            doc["accessors"].append(obj)
            return j

        nodes = doc["nodes"]
        nodes.append({"mesh": 0, "name": name})
        keys = list(self.bones)
        skin = len(keys) > 1
        if skin:
            ib = []
            for label, (par, p) in self.bones.items():
                relative = p - self.bones[par][1] if par else p
                nodes.append(dict(name=label, translation=relative.tolist()))
                if par:
                    nodes[keys.index(par) + 1].setdefault("children", []).append(
                        len(nodes) - 1
                    )
                m = np.eye(4)
                m[3, :3] = -p
                ib.append(m.ravel())
            nodes[0]["skin"] = 0
            doc["scenes"][0]["nodes"].append(1)
            doc["skins"] = [
                dict(
                    joints=list(range(1, len(keys) + 1)),
                    inverseBindMatrices=acc(ib, "f", "MAT4"),
                    skeleton=1,
                )
            ]
        for material, parts in self.parts.items():
            metal, rough = finish[material]
            doc["materials"].append(
                dict(
                    name=material,
                    doubleSided=True,
                    pbrMetallicRoughness=dict(
                        metallicFactor=metal, roughnessFactor=rough
                    ),
                )
            )
            vertices = []
            indices = []
            colors = []
            uv = []
            joints = []
            weights = []
            for v, ix, tex, w, col in parts:
                indices.extend(np.asarray(ix) + len(vertices))
                vertices.extend(v)
                colors.extend(col)
                uv.extend(tex)
                if skin:
                    for a, b, t in w:
                        f = round(t * 255)
                        joints.append((keys.index(a), keys.index(b), 0, 0))
                        weights.append((255 - f, f, 0, 0))
            pos = np.array(vertices)
            tri = np.array(indices)
            a, b, c = pos[tri].transpose(1, 0, 2)
            normal = np.cross(b - a, c - a)
            norms = np.zeros_like(pos)
            for x in tri.T:
                np.add.at(norms, x, normal)
            lengths = np.linalg.norm(norms, axis=1)
            norms /= np.maximum(1e-12, lengths[:, None])
            norms[lengths < 1e-12] = (0, 1, 0)
            attr = dict(
                POSITION=acc(pos, "f", "VEC3", True),
                NORMAL=acc(norms, "f", "VEC3"),
                COLOR_0=acc(
                    np.column_stack((np.clip(colors, 0, 255), np.full(len(pos), 255))),
                    "B",
                    "VEC4",
                    normalized=True,
                ),
                TEXCOORD_0=acc(uv, "f", "VEC2"),
            )
            if skin:
                attr.update(
                    JOINTS_0=acc(joints, "B", "VEC4"),
                    WEIGHTS_0=acc(weights, "B", "VEC4", normalized=True),
                )
            doc["meshes"][0]["primitives"].append(
                dict(
                    attributes=attr,
                    material=len(doc["materials"]) - 1,
                    indices=acc(
                        tri.flatten(), "H" if len(pos) < 65536 else "I", "SCALAR"
                    ),
                )
            )
        for label, tracks in self.clips.items():
            clip = dict(name=label, samplers=[], channels=[])
            doc.setdefault("animations", []).append(clip)
            for joint, values in tracks.items():
                times = np.linspace(0, 1, len(values))[:, None]
                clip["channels"].append(
                    dict(
                        sampler=len(clip["samplers"]),
                        target=dict(node=keys.index(joint) + 1, path="rotation"),
                    )
                )
                clip["samplers"].append(
                    dict(
                        input=acc(times, "f", "SCALAR", True),
                        output=acc(values, "f", "VEC4"),
                    )
                )
        data.extend(bytes((-len(data)) % 4))
        doc["buffers"] = [dict(byteLength=len(data))]
        head = json.dumps(doc, separators=(",", ":")).encode()
        head += b" " * ((-len(head)) % 4)
        glb = (
            struct.pack(
                "<4sIII4s", b"glTF", 2, 28 + len(head) + len(data), len(head), b"JSON"
            )
            + head
            + struct.pack("<I4s", len(data), b"BIN\0")
            + data
        )
        (OUT / (name + ".glb")).write_bytes(glb)


def bytes_to_rgb(col):
    return tuple(bytes.fromhex(col))
