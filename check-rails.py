"""Check the exact triangular terrain used by Three.js against both rail heads."""

import gzip, json
import numpy as np
from yard import samples

world = json.load(gzip.open("public/world.bin"))
world["route"] = world["north"] + world["route"]
terrain = (
    np.frombuffer(gzip.open("public/land.bin").read(), "<u2")
    .astype(float)
    .reshape(world["h"], world["w"])
    / 100
)


def height(points):
    cell = (points - world["base"]) * 62 / 250
    i, j = np.floor(cell).astype(int).T
    u, v = (cell - np.floor(cell)).T
    a, b, c, d = (
        terrain[j, i],
        terrain[j, i + 1],
        terrain[j + 1, i],
        terrain[j + 1, i + 1],
    )
    return np.where(
        u + v <= 1,
        a * (1 - u - v) + b * u + c * v,
        d * (u + v - 1) + b * (1 - v) + c * (1 - u),
    )


worst = []
for i, path in enumerate([world["route"]] + world["rails"]):
    p = np.asarray(path)[:, [0, 2, 1]] * [1, -1, 1]
    delta = np.gradient(p[:, :2], axis=0)
    normal = (
        delta[:, ::-1]
        * [1, -1]
        / np.maximum(0.001, np.linalg.norm(delta, axis=1)[:, None])
    )
    for offset in [-0.755, 0.755]:
        rail = p.copy()
        rail[:, :2] += normal * offset
        check = samples(rail, 0.25)
        gap = check[:, 2] + 0.396 - height(check[:, :2])
        worst.append((round(float(gap.min()), 3), i, check[gap.argmin()].round(1)))
print(
    "Checked",
    len(worst) // 2,
    "track lines. Minimum clearances (m):",
    sorted(worst, key=lambda e: e[0])[:5],
)
assert min(e[0] for e in worst) > 0.12

# Compare the rendered topology with the original survey before clipping.
import sys
from collections import Counter
from pathlib import Path
from scipy.spatial import cKDTree
from pyproj import Transformer
from yard import axes, node

tracks = [np.asarray(t)[:, [0, 2, 1]] * [1, -1, 1] for t in world["rails"]]
route = np.asarray(world["route"])[:, [0, 2, 1]] * [1, -1, 1]
ends = np.vstack([t[[0, -1]] for t in tracks])
degree = Counter(map(node, ends))
assert len(set(map(tuple, ends))) == len(degree), "unequal heights at a shared node"
distance, _ = cKDTree(np.vstack([samples(t, 0.1) for t in tracks])).query(route)
print(
    "Junctions",
    sum(d >= 3 for d in degree.values()),
    "maximum train path offset (m)",
    distance.max(),
)
assert distance.max() < 0.15
if len(sys.argv) > 1:
    tf = Transformer.from_crs(
        4326, "+proj=tmerc +lat_0=50.05965 +lon_0=14.4656 +ellps=WGS84", always_xy=True
    )
    survey = axes(Path(sys.argv[1]), tf)
    original = Counter(node(p) for t in survey for p in t[[0, -1]])
    corridor = cKDTree(route[:, :2])
    terminals = [p for p, d in degree.items() if d == 1 and corridor.query(p)[0] < 630]
    extra = [p for p in terminals if original[p] != 1]
    print("Interior track ends", len(terminals), "unmatched", len(extra))
    assert not extra, extra[:5]

# The separate street mesh must sit above the crown of the running bore.
cover = np.asarray(world["cover"])
assert (
    np.min(
        cover[:, :, 1]
        - route[len(world["north"]) + 240 : len(world["north"]) + 817 : 2, 2, None]
    )
    > 8.5
)

# The central strip of the Vítkov roof spans both tunnel crowns.
vitkov = np.asarray(world["vitkov"])
assert np.min(vitkov[:, 13:30, 1] - route[1896:2571:2, 2, None]) > 8.5

# Buffer beams are centred 1.6 m back from each siding end, spanning
# one metre either side. Keep them outside the train's swept width.
path = cKDTree(samples(route, 0.2))
buffers = []
for track in tracks:
    for t in (track, track[::-1]):
        if degree[node(t[0])] != 1:
            continue
        direction = t[1] - t[0]
        buffers.append(t[0] + 1.6 * direction / np.linalg.norm(direction))
clearance = path.query(buffers)[0].min()
print("Nearest buffer centre to train path (m)", round(float(clearance), 2))
assert clearance > 3, "Buffer stop intrudes into running line"
