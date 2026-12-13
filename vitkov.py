"""Pedestrian routes on Vítkov, in local east, north, elevation metres."""

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
import json

# Stairs between the upper railway, the two lower tracks and the foot
# of the hill. Preserve landings and a level floor below each railway.
crossing = [
    [187.4, 3760.7, 195.55],
    [190.8, 3753.9, 195.75],
    [194.2, 3748, 196.8],
    [197.1, 3742.8, 198.8],
    [200.3, 3737.6, 199.1],
    [209.3, 3723.3, 199.45],
    [213.6, 3721.4, 200.5],
    [218.7, 3723.9, 202.35],
    [230, 3730.3, 205.6],
    [252.1, 3736, 212.75],
    [257.8, 3733.7, 213.1],
    [265.9, 3721.9, 213.35],
    [273.3, 3710.2, 221.75],
    [274.6, 3708.7, 221.85],
    [284.1, 3698.6, 222.05],
    [292.3, 3686.9, 226.8],
]


def paths(tiles, grid, base, north, original):
    ridge = cKDTree(north[:, :2])
    lines = {}
    for path, b in tiles:
        if not (-1800 < b[0] < 650 and 2700 < b[1] < 4000):
            continue
        for e in json.load(open(str(path) + ".json"))["walk"]:
            if (
                e["hw"] not in ("path", "footway", "steps", "cycleway")
                or e.get("tunnel")
                or e.get("bridge")
            ):
                continue
            v = np.array(e["pts"])
            if len(v) < 2:
                continue
            dist, idx = ridge.query(v)
            if np.min(dist) > 135 or not 1500 < np.median(idx) < 2650:
                continue
            if (
                np.min(
                    np.linalg.norm(v[:, None] - np.array(crossing[1:-1])[:, :2], axis=2)
                )
                < 0.2
                and len(v) < 7
            ):
                continue
            lines[e["id"]] = e
    # Open the terrain below the two sets of tracks. The renderer adds
    # retaining walls, soffits and railway decks over these openings.
    route = np.array(crossing)
    for a, b in zip(route, route[1:]):
        p = np.linspace(a, b, 40)
        cell = (p[:, :2] - base) * 62 / 250
        for i in range(-2, 3):
            for j in range(-2, 3):
                xy = np.rint(cell).astype(int) + [i, j]
                near = np.linalg.norm(xy - cell, axis=1) < 4.4 * 62 / 250
                x, y = xy[near].T
                np.minimum.at(grid, (y, x), p[near, 2] - 0.16)
    result = []
    for e in lines.values():
        xy = np.array(e["pts"])
        chain = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
        if chain[-1] < 0.5:
            continue
        u = np.linspace(0, chain[-1], 1 + int(np.ceil(chain[-1] / 2)))
        v = np.column_stack([np.interp(u, chain, c) for c in xy.T])
        cell = ((v - base) * 62 / 250).T[::-1]
        z = map_coordinates(grid, cell, order=1)
        dist, k = ridge.query(v)
        roof = (k > 1902) & (k < 2564) & (dist < 64)
        z[roof] = map_coordinates(original, cell, order=1)[roof]
        ok = (roof | (dist > 9)) & (dist < 170)
        for seg in np.split(
            np.c_[v, z],
            np.flatnonzero((abs(np.diff(z)) > 2.2) | ~ok[1:] | ~ok[:-1]) + 1,
        ):
            if len(seg) > 1:
                result.append(
                    [
                        e["hw"] == "steps",
                        min(e.get("width") or 2, 3),
                        seg.round(2).tolist(),
                    ]
                )
    return dict(crossing=crossing, paths=result)
