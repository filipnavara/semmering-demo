"""Prague DI surveyed railway axes, in the same local frame as the city."""

import re
import zipfile
import numpy as np
from pyproj import Transformer
from scipy.interpolate import CubicHermiteSpline
from scipy.spatial import cKDTree


def axes(root, tf):
    sj = Transformer.from_crs(5514, 4326, always_xy=True)
    lines = {}
    for f in sorted((root / "pipeline/.cache/dtm/DI").glob("*.zip")):
        with zipfile.ZipFile(f) as archive:
            xml = archive.read(
                next(n for n in archive.namelist() if n.endswith(".xml"))
            )
            body = xml.partition(b"<objtyp:OsaKolejeZeleznicniTrate>")[2].partition(
                b"</objtyp:OsaKolejeZeleznicniTrate>"
            )[0]
            for raw in re.findall(b"<gml:posList>([^<]+)<", body):
                x, y, h = np.fromstring(raw, sep=" ").reshape(-1, 3).T
                a, b = tf.transform(*sj.transform(x, y))
                if np.any((a > -7500) & (a < 3350) & (b > -3000) & (b < 6750)):
                    points = np.c_[a, b, h]
                    lines[points.round(2).tobytes()] = points
    if not lines:
        raise ValueError("Missing IPR Praha DTM DI survey archives")
    return list(lines.values())


def node(point):
    return tuple(np.round(point[:2], 3))


def nearest(lines, position):
    """Select a surveyed section by its start, independent of file order."""
    d = np.linalg.norm(np.array([line[0, :2] for line in lines]) - position, axis=1)
    if d.min() > 0.6:
        raise ValueError(f"No surveyed axis at {position}")
    return int(d.argmin())


def prepare(lines):
    # Correct a 16 m elevation discontinuity at a shared node below Hlubočepy.
    for line in lines:
        valley = (
            (line[:, 0] < -5431)
            & (line[:, 0] > -5481)
            & (line[:, 1] < -2055)
            & (line[:, 1] > -2071)
        )
        line[valley, 2] = np.interp(-line[valley, 0], [5431, 5481], [218.88, 219.05])

    # Two bad height readings on the Libeň siding would split this
    # 40 m section in half. Its endpoints agree to within 16 cm.
    siding = lines[nearest(lines, [1428.441, 4737.995])]
    siding[:, 2] = np.linspace(siding[0, 2], siding[-1, 2], len(siding))
    # The survey has no through connection from the passenger platform to
    # the outbound Semmering. Keep the demo's inferred link, but split the
    # platform track at its toe and rejoin the existing outbound switch.
    platform = nearest(lines, [-4141.355, 348.958])
    rail = lines[platform]
    i = np.argmin(abs(rail[:, 1] + 38.05))
    lines[platform] = rail[: i + 1]
    lines.append(rail[i:])
    start = rail[i]
    # Join the surveyed approach before the two switches. Joining at the
    # later fork would draw a second centreline over its common stem.
    end = lines[nearest(lines, [-4157.072, -442.796])][0]

    def link(a, b, grad):
        s = np.linspace(-a[1], -b[1], int(abs(b[1] - a[1]) / 2) + 1)
        x = CubicHermiteSpline([-a[1], -b[1]], [a[0], b[0]], grad)(s)
        lines.append(np.c_[x, -s, np.interp(s, [-a[1], -b[1]], [a[2], b[2]])])

    link(start, end, [0.076, 0.076])

    # Two opposed partial switches in the south yard end on the same
    # diagonal. Only connect this pair, not nearby parallel dead-end sidings.
    a = lines[nearest(lines, [-4135.9, -184])][-1]
    b = lines[nearest(lines, [-4147.6, -297.2])][0]
    link(a, b, [-0.09, -0.17])

    # Some DI switches contain just the first few metres of a diverging
    # arm. After connecting the known pairs, discard only orphan arms
    # sharing a stem with a continuing track and ending inside its clearance.
    from collections import defaultdict

    arms = defaultdict(list)
    for i, line in enumerate(lines):
        for oriented in (line, line[::-1]):
            arms[node(oriented[0])].append((i, oriented))
    fragments = set()
    for group in arms.values():
        if len(group) != 3:
            continue
        for i, branch in group:
            if len(branch) != 3 or len(arms[node(branch[-1])]) != 1:
                continue
            for j, through in group:
                if i == j or len(through) != 3 or len(arms[node(through[-1])]) < 2:
                    continue
                if (
                    node(branch[1]) == node(through[1])
                    and np.linalg.norm(branch[-1] - through[-1]) < 2.5
                ):
                    fragments.add(i)
    lines[:] = [line for i, line in enumerate(lines) if i not in fragments]


def itinerary(lines):
    """Follow complete DI sections, allowing only forward moves at points."""
    from collections import defaultdict
    from heapq import heappop, heappush

    outgoing = defaultdict(list)
    for i, line in enumerate(lines):
        outgoing[node(line[0])].append((i, 1))
        outgoing[node(line[-1])].append((i, -1))
    lengths = [np.linalg.norm(np.diff(l[:, :2], axis=0), axis=1).sum() for l in lines]

    def path(source, target):
        queue = [(0, source, [])]
        visited = set()
        while queue:
            cost, edge, chain = heappop(queue)
            if edge in visited:
                continue
            visited.add(edge)
            if edge == target:
                return chain
            l = lines[edge[0]][:: edge[1]]
            v = l[-1, :2] - l[-2, :2]
            for j, sign in outgoing[node(l[-1])]:
                t = lines[j][::sign]
                u = t[1, :2] - t[0, :2]
                if v @ u > 0.94 * np.linalg.norm(u) * np.linalg.norm(v):
                    heappush(queue, (cost + lengths[j], (j, sign), chain + [(j, sign)]))
        raise ValueError(f"No through track from {source} to {target}")

    via = [
        (-2185, 2470),
        (-2331.82, 2169.43),
        (-2724.27, 547.94),
        (-3625.07, 843.07),
        (-4141.36, 348.96),
        (-4151.57, -537.33),
        (-5054.83, -1773.30),
        (-6046.66, -512.74),
        (-6541.11, -486.03),
    ]
    steps = [(nearest(lines, via[0]), -1)]
    for pos in via[1:]:
        steps.extend(path(steps[-1], (nearest(lines, pos), 1)))
    start = nearest(lines, [1983.785, 5845.187])
    north = [(start, -1)] + path((start, -1), steps[0])
    # Vysočany has a second set of disconnected survey fragments drawn
    # directly above the connected running lines. Keep the through network.
    component = set()
    todo = [start]
    while todo:
        i = todo.pop()
        if i in component:
            continue
        component.add(i)
        for p in lines[i][[0, -1]]:
            todo.extend(j for j, _ in outgoing[node(p)])
    return steps, north, component


def follow(lines, steps, reference):
    # Retain the chainages used for stations, portals and viaducts. Interpolate
    # between projections onto the continuous path, never across adjacent tracks.
    path = np.vstack(
        [lines[i][::sign][:-1] for i, sign in steps] + [lines[steps[-1][0]][-1:]]
    )
    road = samples(path, 0.25)
    anchor = np.unique(np.r_[np.arange(0, len(reference), 75), len(reference) - 1])
    _, where = cKDTree(road[:, :2]).query(reference[anchor])
    assert np.all(np.diff(where) > 0)
    d = np.interp(np.arange(len(reference)), anchor, where)
    return np.stack(
        [np.interp(d, np.arange(len(road)), c) for c in road[:, :2].T], axis=1
    )


def samples(line, spacing):
    dist = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line[:, :2], axis=0), axis=1))]
    steps = np.linspace(0, dist[-1], max(2, 1 + int(np.ceil(dist[-1] / spacing))))
    return np.stack([np.interp(steps, dist, v) for v in line.T], axis=1)


def runs(mask):
    return np.flatnonzero(np.diff(np.r_[False, mask, False])).reshape(-1, 2)


def smooth_axes(lines):
    # Interpolate survey vertices without rounding off switch endpoints.
    for i, line in enumerate(lines):
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line[:, :2], axis=0), axis=1))]
        if len(line) < 3 or np.min(np.diff(s)) < 0.001:
            continue
        slope = np.gradient(line[:, :2], s, axis=0)
        t = np.linspace(0, s[-1], 1 + int(np.ceil(s[-1] / 2)))
        lines[i] = np.c_[
            CubicHermiteSpline(s, line[:, :2], slope)(t), np.interp(t, s, line[:, 2])
        ]


def level(tracks, tree, z):
    # Solve all heights together. The same unknown is used on every arm
    # of a switch. Down-weight local elevation spikes, then penalize steep
    # changes along connected sections (never across grade separations).
    from scipy.sparse import coo_matrix, diags
    from scipy.sparse.linalg import spsolve

    data = np.vstack(tracks)
    _, ids = np.unique(data[:, :2].round(3), axis=0, return_inverse=True)
    ids = ids.ravel()
    begin = np.cumsum([len(l) for l in tracks])
    rows = np.delete(np.arange(len(data)), begin - 1)
    n = len(rows)
    length = np.linalg.norm(data[rows + 1, :2] - data[rows, :2], axis=1)
    gradient = coo_matrix(
        (
            np.tile([-1.0, 1.0], n),
            (
                np.repeat(np.arange(n), 2),
                np.column_stack([ids[rows], ids[rows + 1]]).ravel(),
            ),
        ),
        shape=(n, ids.max() + 1),
    ).tocsr()
    r, k = tree.query(data[:, :2])
    fixed = (r < 2.1) & (k > 0) & (k < len(z) - 1) & (np.abs(data[:, 2] - z[k]) < 3)
    values = data[:, 2].copy()
    values[fixed] = z[k[fixed]]
    fit = np.bincount(ids, weights=values) / np.bincount(ids)
    for it in range(7):
        weights = 1 / (1 + ((fit[ids] - values) / 0.23) ** 2)
        weights[fixed] = 150
        slope = np.abs(gradient @ fit) / np.maximum(0.05, length)
        penalty = 24 + min(1e6, 10**it) * np.clip((slope - 0.029) * 100, 0, 1)
        system = (
            diags(np.bincount(ids, weights=weights))
            + gradient.T @ diags(penalty) @ gradient
        )
        fit = spsolve(system, np.bincount(ids, weights=values * weights))
    # Limit isolated steep transitions, including where the sampled route
    # stops and the rest of the surveyed track continues into the distance.
    for _ in range(120):
        delta = gradient @ fit
        bad = np.flatnonzero(abs(delta) > 0.039 * length)
        if not len(bad):
            break
        correction = 0.45 * (delta[bad] - np.sign(delta[bad]) * 0.036 * length[bad])
        np.add.at(fit, ids[rows[bad]], correction)
        np.add.at(fit, ids[rows[bad] + 1], -correction)
    for line, heights in zip(tracks, np.split(fit[ids], begin[:-1])):
        line[:, 2] = heights


def network(lines, route, z, station):
    prepare(lines)
    steps, north, component = itinerary(lines)
    smooth_axes(lines)
    route[:] = follow(lines, steps, route)
    path = np.vstack([lines[i][::sign][:-1] for i, sign in north])
    chain = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path[:, :2], axis=0), axis=1))]
    from shapely.geometry import LineString, Point
    from scipy.ndimage import gaussian_filter1d

    axis = LineString(path[:, :2])
    start = axis.project(Point(station))
    finish = axis.project(Point(route[0]))
    distance = round((finish - start) / 2) * 2
    assert 6050 < distance < 6200
    u = np.linspace(start, finish, distance // 2, endpoint=False)
    extension = np.column_stack([np.interp(u, chain, c) for c in path.T])
    extension[:, 2] = gaussian_filter1d(extension[:, 2], 5)
    extension[-60:, 2] = np.linspace(extension[-60, 2], z[0], 60)
    route = np.vstack([extension[:, :2], route])
    z = np.r_[extension[:, 2], z]
    tree = cKDTree(route)
    tracks = []
    through = {i for i, _ in steps + north}

    for i, line in enumerate(lines):
        if i not in component and line[0, 1] > 5300 and line[0, 0] > 1300:
            continue
        p = samples(line, 2)
        r, k = tree.query(p[:, :2])
        # Only crop at the outside of the scene. The survey already includes
        # both tracks through the tunnel, the river crossing and the yards.
        keep = (r < 640) & (p[:, 2] > 170)
        same_level = (np.abs(p[:, 2] - z[k]) < 3) | (i in through and r.max() < 100)
        blend = np.clip((8 - r) / 5, 0, 1) * same_level
        p[:, 2] += blend * (z[k] - p[:, 2])
        for a, b in runs(keep):
            if b - a < 2:
                continue
            t = p[a:b].copy()
            tracks.append(t)
    level(tracks, tree, z)
    print("DI tracks:", len(tracks), "through sections:", len(steps))
    return tracks, extension


def grade(grid, base, tracks, route, z):
    # Every corner of a terrain triangle touched by a rail must stay below
    # the sleepers. A 4.03 m cell has a 5.71 m diagonal.
    step = 250 / 62
    all_tracks = tracks + [np.c_[route, z]]
    for track in all_tracks:
        p = samples(track, 1)
        cell = (p[:, :2] - base) / step
        near = np.round(cell).astype(int)
        for i in range(-2, 3):
            for j in range(-2, 3):
                x, y = (near + [i, j]).T
                inside = ((cell[:, 0] - x) ** 2 + (cell[:, 1] - y) ** 2) < (
                    7.25 / step
                ) ** 2
                np.minimum.at(grid, (y[inside], x[inside]), p[inside, 2] + 0.025)


def under_flyover(grid, base):
    """Remove remnants of the elevated Dobříšská surface in the yard below."""
    rows, cols = np.indices(grid.shape, sparse=True)
    x = base[0] + cols * (250 / 62)
    south = -base[1] - rows * (250 / 62)
    axis = np.interp(south, [510, 572, 630, 680], [-4174, -4159, -4150, -4144])
    distance = np.maximum(0, abs(x - axis) - 11)
    end = np.maximum(0, np.maximum(535 - south, south - 645))
    limit = 196.2 + np.clip(south - 510, 0, 180) * 0.005 + distance * 1.6 + end * 0.46
    np.minimum(grid, limit, out=grid)
