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


def bake_liben(root):
    """Sample the two tram tracks beside Pod Plynojemem every five metres."""
    from scipy.interpolate import PchipInterpolator

    segments = []
    for i in [71, 72]:
        for j in [67, 68, 69, 70]:
            tile = json.load(open(root / f"public/data/praha_now/tiles/{i}_{j}.json"))
            segments.extend(e["pts"] for e in tile["rails"] if e["kind"] == "tram")
    tracks = [
        line for line in sh.line_merge(sh.MultiLineString(segments)).geoms
        if line.distance(sh.Point(690, 4091)) < 25
    ]
    assert len(tracks) == 2
    # Northing and deck level from the joints of IPR Mosty 1000521.
    levels = np.array([
        [3988, 228.7], [3994, 229], [4034, 229.4], [4072, 229.3],
        [4113, 228.3], [4153, 227.3], [4192, 224.6], [4230, 222.7],
        [4265, 219.8], [4297, 218], [4328, 214.9], [4360, 212.7],
        [4395, 210.8], [4424, 208.5], [4431, 207.7], [4438, 207.25],
    ])
    y = np.arange(4438, 3987, -1)
    x = np.array([
        [line.intersection(sh.LineString([(480, n), (750, n)])).x for n in y]
        for line in tracks
    ])
    mid = x.mean(axis=0)
    distance = np.r_[0, np.cumsum(np.hypot(np.diff(mid), 1))]
    half = abs(x[1] - x[0]) / (2 * np.hypot(np.gradient(mid), 1))
    h = PchipInterpolator(*levels.T)(y)
    samples = np.linspace(0, distance[-1], round(distance[-1] / 5) + 1)
    profile = np.array([np.interp(samples, distance, a) for a in (mid, h, -y, half)]).T
    assert np.all((profile[:, 3] > 1.35) & (profile[:, 3] < 2))
    Path("liben.json").write_text(json.dumps(profile.round(3).tolist()) + "\n")
    return sh.LineString(np.c_[mid, y]).buffer(4, cap_style="flat")


def markings(tile, origin):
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
        # Tile cuts are on the centreline. Extend the tangent before
        # offsetting so both rail heads reach the clipping plane.
        points = np.array(e["pts"], dtype=float)
        for end, near in ((0, 1), (-1, -2)):
            edge = np.abs(np.abs(points[end] - origin - 125) - 125)
            if edge.min() < 0.03:
                delta = points[end] - points[near]
                run = abs(delta[edge.argmin()])
                if run > 0.001:
                    points[end] += delta * min(1 / run, 4 / np.linalg.norm(delta))
        line = sh.LineString(points)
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


def wilsonova_trams():
    # The mapped rails stop at either side of the flyover. Match the end
    # tangents with cubic curves from Bolzanova towards the railway subway.
    t = np.linspace(0, 1, 41)
    basis = np.stack([(1-t)**3, 3*t*(1-t)**2, 3*t*t*(1-t), t**3], axis=1)
    return [
        sh.LineString(basis @ controls)
        for controls in [
            [[-2091.43, 2891.67], [-2069, 2886.7], [-2048, 2890.6], [-2029.06, 2908.03]],
            [[-2088.35, 2894.53], [-2067, 2891.17], [-2050, 2892.7], [-2029.07, 2912.19]],
        ]
    ]


# East, north, lower route direction and rail level at the three crossings.
VYSEHRAD = json.loads(Path(__file__).with_name("vysehrad-sites.json").read_text())


def vysehrad_crossings(grid, base, paving=False):
    """Keep the Botič bed and the tram street on independent levels."""
    for name, (x, y, a, b, _) in VYSEHRAD.items():
        u, v = np.rint(([x, y] - np.asarray(base)) * 62 / 250).astype(int)
        j, i = np.mgrid[v-14:v+15, u-14:u+15]
        dx = base[0] + i * 250 / 62 - x
        dy = base[1] + j * 250 / 62 - y
        s, t = a * dx + b * dy, a * dy - b * dx
        if name == "stream":
            # The mapped road, stripes and both pairs of tram rails must
            # follow the same grade all the way across IPR span 1000368.
            deck = (s > 10) & (s < 38) & (abs(t) < 17)
            grade = 194.72 - .006 * t
            grid[j[deck], i[deck]] = grade[deck]
            if paving:
                continue
            mask = (s > -11) & (s < 40) & (abs(t + 1.8) < 8.5)
            level = 189.93
        elif name == "stairs":
            if paving:
                continue
            mask = (s > -18) & (s < 17) & (abs(t) < 6.4)
            level = np.interp(s, [-18, -10, 9, 17], [194.9, 191.8, 191.8, 194.3])
        else:
            if paving:
                continue
            mask = (s > -17) & (s < 14) & (abs(t) < 9.4)
            level = np.interp(s, [-17, -11, 9, 14], [192.65, 192.25, 192.29, 193.55])
        grid[j[mask], i[mask]] = np.minimum(grid[j, i], level)[mask]


def passage_outline(name, low, high, width):
    x, y, a, b, _ = VYSEHRAD[name]
    return sh.Polygon([(x + s*a - t*b, y + s*b + t*a)
                       for s, t in [(low, -width), (high, -width),
                                    (high, width), (low, width)]])


def sekaninova(items, origin):
    # The source road polygons end on skew bridge seams. Connect both
    # kerb lines through the junction and clip the pavement to their edges.
    x, y, a, b, _ = VYSEHRAD["stream"]
    if np.linalg.norm(origin + 125 - [x, y]) > 195:
        return items
    def point(s, t):
        return x + a*s - b*t, y + b*s + a*t

    patch = passage_outline("stream", 13, 35, 10)
    sections = [(-10, 18.9, 33.8), (-8, 18.6, 32.6), (-6, 18.3, 31.5),
                (-4, 18.0, 30.4), (-2, 17.7, 29.5), (0, 17.4, 28.7),
                (2, 17.2, 28.0), (4, 16.9, 27.4), (6, 16.7, 26.9),
                (8, 16.6, 26.5), (10, 16.4, 26.2)]
    asphalt = sh.Polygon([point(left, t) for t, left, _ in sections] +
                         [point(right, t) for t, _, right in reversed(sections)])
    return [(style, shape.difference(patch) if style in (1, 2, 3) else shape)
            for style, shape in items] + [(3, asphalt), (1, patch.difference(asphalt))]


def zvahov_underpass(grid, base):
    """Keep the Nad Zlíchovem access road below both tracks at km 15.23."""
    x, y = np.rint(([-4615.19, -1627.82] - np.asarray(base)) * 62 / 250).astype(int)
    j, i = np.mgrid[y - 9:y + 10, x - 9:x + 10]
    east = base[0] + i * 250 / 62 + 4615.19
    north = base[1] + j * 250 / 62 + 1627.82
    along = east * .91 - north * .415
    across = abs(east * .415 + north * .91)
    # Allow for the corners of the four-metre terrain triangles. Recover
    # the grade from the street on either side of the railway embankment.
    floor = np.interp(along, [-24, -16, -6, 0, 12, 21], [241.8, 241.9, 241.35, 241, 239.7, 239.2])
    mask = (along > -25) & (along < 18) & (across < 9)
    ceiling = floor + np.maximum(0, across - 6.5) * .54
    grid[j[mask], i[mask]] = np.minimum(grid[j[mask], i[mask]], ceiling[mask])


def wilsonova_underpass(grid, base):
    # Recover the street grade across the discontinuity in the height field.
    x, y = np.rint(([-2060, 2900] - np.array(base)) * 62 / 250).astype(int)
    j, i = np.mgrid[y - 10:y + 11, x - 13:x + 14]
    east = base[0] + i * 250 / 62
    north = base[1] + j * 250 / 62
    mask = sh.contains_xy(sh.union_all(wilsonova_trams()).buffer(7), east, north)
    level = np.interp(east, [-2095, -2060, -2026], [199.25, 198.1, 198.45])
    grid[j[mask], i[mask]] = level[mask]


def build(root):
    bake_tram(root)
    tram_decks = sh.union_all([
        bake_liben(root),
        sh.LineString([(-3642.15, -1042.47), (-3980.52, -1043.95)]).buffer(4, cap_style="flat"),
        sh.LineString([(-1876.21, 677.91), (-1883.3, 691.03)]).buffer(4, cap_style="flat"),
    ])
    world = json.load(gzip.open("public/world.bin"))
    base = np.array(world["base"])
    heights = (
        np.frombuffer(gzip.open("public/land.bin").read(), "<u2").reshape(
            world["h"], world["w"]
        )
        / 100
    )
    vysehrad_crossings(heights, base, paving=True)
    passages = sh.union_all([passage_outline("stairs", -16, 17, 2.45),
                             passage_outline("cycle", -17, 12, 5.3)])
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
        # Keep the crossing tramway and remove ground-level copies of
        # the two ramps on either side of Wilsonova.
        (sh.LineString([(-2058, 2875), (-2033, 2925)]).buffer(5.5), 203.8),
        (sh.LineString([(-2095, 2873), (-2074, 2913)]).buffer(4.5), 203.5),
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
    # The road polygons omit parts of the bus/tram reservation and the
    # short links between the elevated ramps and the crossroads.
    links = [
        sh.LineString(points).buffer(width, cap_style="flat")
        for points, width in [
            ([(-3644, -1042.5), (-3610, -1042), (-3597, -1044), (-3581, -1048)], 3.8),
            ([(-3979, -1044), (-3990, -1044), (-4005, -1045)], 3.8),
            ([(-1997, 3020), (-1998, 3014), (-1996, 3006), (-1992, 2998)], 3.9),
            ([(-1997, 3019), (-2001, 3010), (-2008, 3003), (-2016, 2998)], 3.2),
            ([(-2027, 3028), (-2033, 3016), (-2041, 2985)], 4.7),
        ]
    ]
    # Station coordinates match wilsonova.js. The underground passage and
    # its platform stairs must not be draped across the tracks as asphalt.
    def station(s, d):
        return (-2121.4 + (s - 2793.4) * .5 + d * 2 / np.sqrt(5),
                s - d / np.sqrt(5))

    # A service road drops under both carriageways. Exclude its old
    # terrain copy and the upper road markings from the cutting.
    access = json.loads(Path(__file__).with_name("wilsonova-access.json").read_text())
    def ribbon(key, width):
        return sh.LineString(np.asarray(access[key])[:, :2]).buffer(width, cap_style="flat")
    underpass = sh.union_all([ribbon("service", 4.1), ribbon("west", 5.95),
                              ribbon("east", 5.95)])
    station_mask = sh.union_all([
        sh.Polygon([station(s, d) for s, d in outline])
        for outline in [
            [(2744, 25), (2766, 25), (2766, 55), (2744, 55)],
            [(2828, 45), (2872, 45), (2872, 182), (2828, 182)],
            [(2650, -16), (2700, -18), (2755, -22), (2872, -22),
             (2872, 30), (2740, 30), (2700, 19), (2650, 18)],
        ]
    ])
    output = bytearray()
    counts = np.zeros(8, int)
    for i, j in np.ndindex((world["w"] - 1) // 62, (world["h"] - 1) // 62):
        origin = base + np.array([i, j]) * 250
        # Include the far bank of Barrandov and the north end of
        # Wilsonova even when the railway curves out of tile range.
        if tree.query(origin + 125)[0] > 480 and (i+35, j+37) not in {
            (61, 66), (61, 67), (52, 42), (52, 41), (53, 48), (54, 48)
        }:
            continue
        t = json.load(
            open(root / f"public/data/praha_now/tiles/{i + 35}_{j + 37}.json")
        )
        items = sekaninova(list(markings(t, origin)), origin)
        nearby = [link for link in links if link.distance(sh.Point(origin + 125)) < 180]
        if nearby:
            roads = sh.union_all([shape for style, shape in items if style == 3])
            extra = sh.union_all(nearby).difference(roads)
            items.extend((3, part) for part in sh.get_parts(extra) if part.area > 0.01)
        if passages.distance(sh.Point(origin + 125)) < 180:
            items = [(style, shape.difference(passages)) for style, shape in items]
        if underpass.distance(sh.Point(origin + 125)) < 180:
            items = [(style, shape.difference(underpass)) for style, shape in items]
        if station_mask.distance(sh.Point(origin + 125)) < 180:
            items = [(style, shape if style in (4, 6, 7) else shape.difference(station_mask))
                     for style, shape in items]
        if (i + 35, j + 37) in [(60, 63), (61, 63)]:
            # Drape the missing section with the same offsets as the adjoining rails.
            for line in wilsonova_trams():
                items.append((4, line.buffer(1.7, cap_style="flat")))
                for sign in (-1, 1):
                    rail = sh.offset_curve(line, sign * 0.755)
                    for style, width in [(6, 0.153), (7, 0.061)]:
                        items.append((style, rail.buffer(width, cap_style="flat")))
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
        # Do not draw a second pair of tram tracks on the railway below.
        if tram_decks.distance(sh.Point(origin + 125)) < 180:
            x, y, _ = xyz.mean(1).T
            tram = np.isin(types[::3], [4, 6, 7])
            ok &= ~(tram & sh.contains_xy(tram_decks, x, y))
        for footprint, ceiling in overhead:
            if footprint.distance(sh.Point(origin + 125)) < 180:
                x, y, z = xyz.mean(1).T
                ok &= ~((z < ceiling) & sh.contains_xy(footprint, x, y) & ~np.isin(types[::3], [4, 6, 7]))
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
