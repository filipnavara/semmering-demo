"""Drape mapped surfaces and markings onto the same triangles as the WebGL terrain."""

from pathlib import Path
import gzip, json, sys, struct
import shapely as sh
import numpy as np
from scipy.spatial import cKDTree


# Two tracks from the loop exit to the far side of the Barrandov climb.
TRAM_TILES = {(51, 44), (51, 43), (51, 42), (50, 42), (49, 42), (49, 41)}


def elevated(tile, e):
    return (tile["i"], tile["j"]) in TRAM_TILES and max(
        y for x, y in e["pts"]
    ) <= -1927.42


def bake_tram(root):
    from scipy.interpolate import CubicSpline, PchipInterpolator

    tracks = []
    for i, j in sorted(TRAM_TILES):
        t = json.load(open(root / f"public/data/praha_now/tiles/{i}_{j}.json"))
        tracks.extend(
            e["pts"] for e in t["rails"] if e["kind"] == "tram" and elevated(t, e)
        )
    # Both alignments run monotonically west, with opposite digitisation directions.
    paths = []
    for sign in (1, -1):
        pts = np.unique(
            [pt for l in tracks if np.sign(l[0][0] - l[-1][0]) == sign for pt in l],
            axis=0,
        )[::-1]
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        assert 1065 < d[-1] < 1075
        paths.append(CubicSpline(d / d[-1], pts)(np.linspace(0, 1, 1071)))
    axis = np.mean(paths, axis=0)
    # Metres from the junction / deck altitude from IPR Mosty 1000198 and
    # 1000174. Blend into the terrain at the stops and the short saddle.
    profile = PchipInterpolator(
        [0, 20, 50, 80, 145, 298, 450, 545, 608, 650, 706, 848, 998, 1034, 1055, 1070],
        [
            194.95,
            195.46,
            196.08,
            197.35,
            200.6,
            209.8,
            218.9,
            224.7,
            228.45,
            231.48,
            234.45,
            243.2,
            252.3,
            255.18,
            256.8,
            257.14,
        ],
    )
    s = np.arange(0, 1071, 5)
    data = np.c_[
        axis[s, 0],
        profile(s),
        -axis[s, 1],
        np.linalg.norm(paths[1][s] - paths[0][s], axis=1) / 2,
    ]
    assert np.all((data[:, 3] > 1.35) & (data[:, 3] < 2))
    Path("barrandov.json").write_text(json.dumps(data.round(3).tolist()) + "\n")


def markings(tile):
    # Palette indices correspond to the render layers in streets.js.
    for key, style in [
        ("pavement", 1),
        ("pavement_asphalt", 1),
        ("sett", 2),
        ("road", 3),
        ("trambed", 4),
    ]:
        for rings in tile["roads"].get(key, []):
            if len(rings[0]) < 3:
                continue
            p = sh.Polygon(rings[0], rings[1:])
            if not p.is_valid:
                p = p.buffer(0)
            yield style, p
    seen = set()
    for e in tile["drive"]:
        if (
            e.get("bridge")
            or e.get("tunnel")
            or e["hw"]
            not in (
                "primary",
                "secondary",
                "trunk",
                "tertiary",
                "motorway",
                "primary_link",
                "secondary_link",
                "trunk_link",
            )
        ):
            continue
        pts = e["pts"]
        key = tuple(sorted((tuple(pts[0]), tuple(pts[-1]))))
        if key in seen:
            continue
        seen.add(key)
        line = sh.LineString(pts)
        if line.length < 10:
            continue
        lanes = int(e.get("lanes") or (1 if e.get("oneway") else 2))
        w = min(e.get("width") or lanes * 3.1, lanes * 3.55)
        if w < lanes * 2.35:
            continue
        for i in range(1, lanes):
            shift = w * (i / lanes - 0.5)
            path = sh.offset_curve(line, shift)
            if path.is_empty:
                continue
            s = np.arange(3, path.length - 3, 6)
            if not len(s):
                continue
            b = sh.line_interpolate_point(path, s)
            c = sh.line_interpolate_point(path, s + 2.7)
            seg = sh.linestrings(
                np.stack([sh.get_coordinates(b), sh.get_coordinates(c)], axis=1)
            )
            for stripe in sh.buffer(seg, 0.085, cap_style="flat"):
                yield 5, stripe
    for pts in tile["crossings"]:
        line = sh.LineString(pts)
        for k in np.arange(0.5, line.length - 0.15, 0.97):
            a, b = (
                np.array(line.interpolate(k - 0.25).coords[0]),
                np.array(line.interpolate(k + 0.25).coords[0]),
            )
            r = (b - a)[::-1] * [2.8, -2.8]
            yield 5, sh.Polygon([a - r, a + r, b + r, b - r])
    for e in tile["rails"]:
        if e["kind"] != "tram" or elevated(tile, e):
            continue
        line = sh.LineString(e["pts"])
        for sign in (-1, 1):
            rail = sh.offset_curve(line, sign * 0.755)
            yield 6, sh.buffer(rail, 0.153, cap_style="flat")
            yield 7, sh.buffer(rail, 0.061, cap_style="flat")


def triangles(grid):
    a, b, c, d = grid[:-1, :-1], grid[1:, :-1], grid[:-1, 1:], grid[1:, 1:]
    return np.stack([a, b, c, b, c, d], axis=2).reshape(-1, 3, 3)


def drape(faces, items):
    # Intersect in plan, then recover altitude from each original face plane.
    polys = sh.polygons(faces[:, :, :2])
    style, shapes = zip(*items)
    left, right = sh.STRtree(polys).query(shapes, predicate="intersects")
    parts = sh.intersection(np.array(shapes)[left], polys[right])
    keep = sh.area(parts) > 0.001
    tri, source = sh.get_parts(
        sh.constrained_delaunay_triangles(parts[keep]), return_index=True
    )
    if not len(tri):
        return np.empty((0, 3)), np.empty(0)
    xy = sh.get_coordinates(tri).reshape(-1, 4, 2)[:, :3]
    face = faces[right[keep][source]]
    n = np.cross(face[:, 1] - face[:, 0], face[:, 2] - face[:, 0])
    z = (
        face[:, 0, 2, None]
        - np.sum((xy - face[:, 0:1, :2]) * n[:, None, :2], axis=2) / n[:, 2, None]
    )
    return np.dstack([xy, z]).reshape(-1, 3), np.repeat(
        np.array(style)[left[keep][source]], 3
    )


def nusle_underpass(grid, base):
    """Keep the tram street and stream below the three railway decks."""
    # Local axes along the straight tram approach and across the road.
    x, y = np.rint(([-2256, 631] - np.array(base)) * 62 / 250).astype(int)
    j, i = np.mgrid[y - 15:y + 16, x - 15:x + 16]
    dx = base[0] + i * 250 / 62 + 2256
    dz = 631 - base[1] - j * 250 / 62
    across = -0.502 * dx + 0.865 * dz
    along = 0.865 * dx + 0.502 * dz + 0.32 * across
    # Carry the cut past the skew abutments by one terrain cell. The
    # gridded banks then meet the backs of the masonry without poking out.
    mask = (along > -41) & (along < 4) & (across > -24) & (across < 16)
    floor = np.where(across < -11, 192.0, 194.65)
    grid[j[mask], i[mask]] = np.minimum(grid[j[mask], i[mask]], floor[mask])


def build(root):
    bake_tram(root)
    world = json.load(gzip.open("public/world.bin"))
    base = np.array(world["base"])
    heights = (
        np.frombuffer(gzip.open("public/land.bin").read(), "<u2").reshape(
            world["h"], world["w"]
        )
        / 100
    )
    tree = cKDTree(np.array(world["route"] + world["north"])[:, [0, 2]] * [1, -1])
    roof = np.vstack(
        [
            triangles(np.array(world[key])[:, :, [0, 2, 1]] * [1, -1, 1])
            for key in ("cover", "vitkov")
        ]
    )
    north_start = len(world["route"])
    rail_level = np.array(world["route"] + world["north"])[:, 1]
    # These elevated roads are included in the otherwise ground-level
    # paving polygons. Drop their paint and asphalt below the bridge decks.
    overhead = [
        (
            sh.LineString(
                [
                    (-4201, -339),
                    (-4195, -405),
                    (-4185, -461),
                    (-4172, -519),
                    (-4159, -572),
                    (-4150, -630),
                    (-4144, -683),
                ]
            ).buffer(14),
            201.4,
        ),
        (sh.LineString([(-4792, -418), (-4803, -446)]).buffer(6), 275.8),
        (sh.LineString([(-4027, -1084), (-4065, -1129)]).buffer(9), 201.0),
    ]
    output = bytearray()
    counts = np.zeros(8, int)
    for i, j in np.ndindex((world["w"] - 1) // 62, (world["h"] - 1) // 62):
        origin = base + np.array([i, j]) * 250
        if tree.query(origin + 125)[0] > 480:
            continue
        t = json.load(
            open(root / f"public/data/praha_now/tiles/{i + 35}_{j + 37}.json")
        )
        items = list(markings(t))
        if not items:
            continue
        y, x = np.indices((63, 63)) * 250 / 62
        faces = triangles(
            np.dstack(
                [
                    x + origin[0],
                    y + origin[1],
                    heights[j * 62 : j * 62 + 63, i * 62 : i * 62 + 63],
                ]
            )
        )
        mask = (abs(roof[:, :, :2].mean(1) - origin - 125) < 132).all(1)
        if mask.any():
            faces = np.vstack([faces, roof[mask]])
        pts, types = drape(faces, items)
        if not len(pts):
            continue
        # Reject steep cuttings and any baked street level beneath the tunnel roof.
        xyz = pts.reshape(-1, 3, 3)
        normal = np.cross(xyz[:, 1] - xyz[:, 0], xyz[:, 2] - xyz[:, 0])
        ok = abs(normal[:, 2]) > 0.92 * np.linalg.norm(normal, axis=1)
        if mask.any():
            r, k = tree.query(xyz[:, :, :2].mean(1))
            ok &= ~((k >= 236) & (k < 816) & (r < 14) & (xyz[:, :, 2].mean(1) < 218))
            inside_vitkov = (k >= north_start + 1896) & (k <= north_start + 2570)
            ok &= ~(
                inside_vitkov & (r < 22) & (xyz[:, :, 2].mean(1) < rail_level[k] + 8)
            )
        for footprint, ceiling in overhead:
            if footprint.distance(sh.Point(origin + 125)) < 180:
                x, y, z = xyz.mean(1).T
                ok &= ~((z < ceiling) & sh.contains_xy(footprint, x, y))
        use = np.repeat(ok, 3)
        pts, types = pts[use], types[use]
        counts += np.bincount(types, minlength=8)
        packed = np.round((pts - [*origin, 180]) * 100)
        assert np.max(abs(packed), initial=0) < 32767
        output.extend(struct.pack("<ffI", *origin, len(pts)))
        output.extend(packed.astype("<i2").tobytes())
        output.extend(types.astype("u1").tobytes())
    print("street vertices by layer", counts)
    gzip.open("public/streets.bin", "wb", compresslevel=6).write(output)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
