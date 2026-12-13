import streets
import yard, vitkov as hillside
import sys, json, gzip, zipfile, numpy as np
from pathlib import Path
from scipy.ndimage import map_coordinates, gaussian_filter1d
from scipy.spatial import cKDTree
from pyproj import Transformer
from PIL import Image, ImageDraw, ImageFilter

w = Path(sys.argv[1])
d = w / "public/data/praha_now"
index = json.load(open(d / "index.json"))
tf = Transformer.from_crs(
    4326, "+proj=tmerc +lat_0=50.05965 +lon_0=14.4656 +ellps=WGS84", always_xy=True
)
with zipfile.ZipFile(w / "pipeline/.cache/pid/PID_GTFS.zip") as f:
    a = np.array(
        [
            l.decode().split(",")[1:]
            for l in f.open("shapes.txt")
            if l.startswith(b"L1065V8,")
        ],
        float,
    )
xy = np.array(tf.transform(a[:, 1], a[:, 0])).T
ds = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]
stations = [
    ds[np.linalg.norm(xy - tf.transform(*p), axis=1).argmin()]
    for p in [(14.402428, 50.045673), (14.371966, 50.055588)]
]
print(stations, tf.transform(14.396665181, 50.038412219))
ss = np.arange(0, stations[-1] + 151, 2)
route = np.stack(
    [gaussian_filter1d(np.interp(ss, ds, v), 6, mode="nearest") for v in xy.T], 1
)
route[:20] = route[20] + np.arange(-20, 0)[:, None] * (route[21] - route[20])
tree = cKDTree(route)
I, J, W, H = 35, 37, 47, 43
base = np.array([I, J]) * 250 - index["origin"]
print(base, route.min(0), route.max(0))
grid = np.zeros((H * 62 + 1, W * 62 + 1))
tiles = []
for j in range(H):
    for i in range(W):
        k = d / "tiles" / f"{I + i}_{J + j}"
        grid[j * 62 : j * 62 + 63, i * 62 : i * 62 + 63] = (
            100
            + np.frombuffer(
                gzip.open(str(k) + ".height.bin.gz").read(), "<u2", 3969
            ).reshape(63, 63)
            * 0.1
        )
        tiles.append((k, base + [i * 250, j * 250]))


def ground(p):
    return map_coordinates(grid, ((p - base) * 62 / 250).T[::-1], order=1)


if len(sys.argv) > 2:
    for s, (x, y), z in zip(ss[::25], route[::25], ground(route)[::25]):
        print("%d %d %d %.1f" % (s, x, y, z))
    quit()
from scipy.interpolate import PchipInterpolator

knots = [
    0,
    400,
    700,
    900,
    1200,
    1800,
    2400,
    2800,
    3050,
    3300,
    3500,
    3700,
    4100,
    4600,
    4900,
    5300,
    5700,
    6200,
    6700,
    7000,
    7200,
    7700,
    8050,
]
z = PchipInterpolator(
    knots,
    [
        197,
        196.2,
        196.4,
        197.5,
        201.4,
        210,
        218.8,
        224.6,
        228,
        231.4,
        233.5,
        236.6,
        242.4,
        249.8,
        254,
        259.6,
        265.3,
        272.1,
        279,
        283.3,
        286,
        286.2,
        289.5,
    ],
)(ss)
survey = yard.axes(w, tf)

tree = cKDTree(route)
# Use the S7 path as far as the west bank, then join the surveyed
# platform track instead of continuing onto the S7 platform.
s7 = next(
    line for line in json.load(open(d / "trains.json"))["lines"] if line["ref"] == "S7"
)
approach = np.array(s7["path"])
approach = np.vstack(
    [
        approach[:50],
        [-4012, 732],
        [-4053, 705],
        [-4085, 675],
        [-4110, 639],
        [-4128, 600],
        [-4139, 558],
        [-4143, 510],
        [-4143, 458],
        [-4141.4, 349],
        [-4141.1, 313],
        [-4141, 266],
        [-4139.5, 245],
        route[0],
    ]
)
ad = np.r_[0, np.cumsum(np.linalg.norm(np.diff(approach, axis=0), axis=1))]
prefix = int(round(ad[-1] / 2) * 2)
print("Smichov", prefix, flush=True)
distances = np.arange(0, prefix, 2)
u = np.linspace(0, ad[-1], len(distances), endpoint=False)
pre = np.stack(
    [gaussian_filter1d(np.interp(u, ad, v), 6, mode="nearest") for v in approach.T], 1
)
pre[:24] = pre[24] + np.arange(-24, 0)[:, None] * (pre[25] - pre[24])
pre[-24:] = route[0] + np.arange(-24, 0)[:, None] * (route[1] - route[0])
prez = PchipInterpolator(
    [
        0,
        440,
        625,
        1200,
        1640,
        1800,
        2170,
        2440,
        2660,
        2920,
        3200,
        3420,
        3950,
        4210,
        4350,
        prefix,
    ],
    [
        209.65,
        209.6,
        209.55,
        207.95,
        206.45,
        206.25,
        201,
        197.55,
        196.1,
        195.88,
        196.9,
        197.18,
        198.24,
        199.03,
        198.96,
        z[0],
    ],
)(distances)
ss = np.r_[distances - prefix, ss]
route = np.vstack([pre, route])
z = np.r_[prez, z]
s3 = next(
    line for line in json.load(open(d / "trains.json"))["lines"] if line["ref"] == "S3"
)
tracks, north = yard.network(survey, route, z, s3["path"][-1])
print("Vysočany to main station", 2 * len(north), flush=True)
corridor = cKDTree(np.vstack([route, north[:, :2]]))
north_tree = cKDTree(north[:, :2])

tree = cKDTree(route)
pts = np.c_[route[:, 0], z, -route[:, 1]]
np.random.seed(42)
img = Image.new("RGB", (W * 250, H * 250), "#a6ad71")
draw = ImageDraw.Draw(img)
# Soft ground shadows outside the moving high-resolution shadow camera.
shade = Image.new("L", img.size, 0)
shadow = ImageDraw.Draw(shade)
colors = dict(
    park="#92ad64",
    meadow="#a9b866",
    dtm_garden="#96af66",
    verge="#98aa68",
    cover_grass="#9caf68",
    parking="#96958e",
    square_setts="#b1a99e",
    sett="#a29c92",
    field="#c9bb77",
    wood="#748d4b",
    garden="#91ab61",
    bare="#c8ad85",
    ballast="#988679",
    dtm_yard="#c8baaa",
    dtm_green="#acba72",
    ipr_grove="#819754",
    ipr_shrubs="#839c4a",
    ipr_lawn="#afba70",
    cover_asphalt="#afa79a",
    cover_dirt="#c9b188",
    cover_gravel="#c7b9a2",
    water="#589ca5",
    road="#898682",
    pavement="#c9bdab",
    path="#dabf93",
)
trees = []
rails = [np.c_[t[:, 0], t[:, 2], -t[:, 1]].round(3).tolist() for t in tracks]
chunks = []
blob = bytearray()
for k, b in tiles:
    dist = corridor.query(b + 125)[0]
    t = json.load(open(str(k) + ".json"))
    for name, co in colors.items():
        for poly in t["areas"].get(name, []) or t["roads"].get(name, []):
            draw.polygon([(x - base[0], y - base[1]) for x, y, *_ in poly[0]], co)
    if dist > (820 if b[1] > 450 else 1270):
        continue
    if t["trees"]:
        p = np.array([v[:5] for v in t["trees"]])
        r = corridor.query(p[:, :2])[0]
        p = p[
            (r > 5 + p[:, 4] * 0.65)
            & (p[:, 3] > 2)
            & (np.random.rand(len(p)) < np.minimum(1, 270 / (r + 1)))
        ]
        h = ground(p[:, :2])
        trees.extend(np.c_[p[:, 0], h, -p[:, 1], p[:, 3:5]].round(1).tolist())
    f = Path(str(k) + ".ipr.bin.gz")
    if not f.exists():
        continue
    raw = gzip.open(f).read()
    n = int.from_bytes(raw[:4], "little")
    xyz = np.frombuffer(raw, "<i2", n * 9, 8).reshape(-1, 3, 3)
    rgb = np.frombuffer(raw, "u1", n * 3, (11 + 18 * n) // 4 * 4).reshape(-1, 3)
    mask = np.ones(n, bool)
    if dist > (250 if b[1] > 450 else 450):
        q = xyz.astype(float) / 100
        mask = (
            np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1
        )
    # The city mesh still contains the former Vysočany building across the new islands.
    if np.linalg.norm(b + 125 - north[0, :2]) < 300:
        delta = b + xyz.mean(axis=1)[:, [0, 2]] / 100 - north[0, :2]
        mask &= ~(
            (abs(delta @ [-0.99928, -0.038]) < 107)
            & (abs(delta @ [-0.038, 0.99928]) < 28)
        )
    if dist < 220 and b[1] > 2500:
        sep, idx = north_tree.query(b + xyz.mean(axis=1)[:, [0, 2]] / 100)
        mask &= (sep > 6) | ((idx > 1900) & (idx < 2560))
    if dist < 200:
        sep, idx = tree.query(b + xyz.mean(axis=1)[:, [0, 2]] / 100)
        mask &= (sep > 5) | ((idx >= 248) & (idx < 805))
    if dist < 330 and b[1] > 300:
        xy = b + xyz.mean(axis=1)[:, [0, 2]] / 100
        sep, idx = tree.query(xy)
        mask &= ~(((idx < 248) | ((idx >= 805) & (idx < 820))) & (sep < 12))
        # Clear the station shed and historical building for the detailed models.
        axis = np.array([-0.422, -0.907])
        delta = xy - [-2169.009, 2617.414]
        mask &= ~((abs(delta @ axis) < 119) & (abs(delta @ [0.907, -0.422]) < 22))
        # The east wall of the original train shed lies 42.8–44.5 m
        # from the surveyed departure track. Clear it with the old roof,
        # without expanding the cut on the Fantova side.
        along = (xy - route[0]) @ axis
        across = (xy - route[0]) @ [0.907, -0.422]
        mask &= ~((abs(along) < 175) & (across > -43) & (across < 46))
    # Saints Cyril and Methodius, local Y points from the square to the choir.
    if np.linalg.norm(b + 125 - [-1254, 3522]) < 230:
        local = b + xyz.mean(axis=1)[:, [0, 2]] / 100 - [-1265.51, 3554.42]
        axis = np.radians(-161.1)
        u = local @ [np.cos(axis), np.sin(axis)]
        v = local @ [-np.sin(axis), np.cos(axis)]
        mask &= ~((abs(u) < 18.1) & (v > -7) & (v < 75))
    # Replace the survey shell with the detailed basilica at Vyšehrad.
    if np.linalg.norm(b + 125 - [-3418, 531]) < 225:
        local = b + xyz.mean(axis=1)[:, [0, 2]] / 100 - [-3440.04, 532.125]
        axis = np.array([15.69, -0.9]) / np.hypot(15.69, 0.9)
        u = local @ axis
        v = local @ np.array([-axis[1], axis[0]])
        mask &= ~(
            (u > -4.7)
            & (u < 50.1)
            & (v > -15.1)
            & (v < 17.3)
            & ((u < 43.6) | (abs(v) < 6.2))
        )
    # Project the building walls to street level along the sunlight.
    # Roof outlines provide contact darkening at the base.
    if dist < 750:
        q = xyz[mask].astype(float) / 100
        edges = q[:, 1:] - q[:, :1]
        normal = np.cross(edges[:, 0], edges[:, 1])
        q = q[np.linalg.norm(normal, axis=1) > 6]
        xy = q[:, :, [0, 2]] + b
        alt = ground(xy.mean(axis=1))
        rise = np.clip(q[:, :, 1] + 180 - alt[:, None], 0, 90)
        projected = xy - base + rise[:, :, None] * [137 / 114, 94 / 114]
        for poly in projected.astype(int):
            shadow.polygon(poly.ravel().tolist(), fill=83)
        for poly in (xy - base).astype(int):
            shadow.polygon(poly.ravel().tolist(), fill=135)
    chunks.append([*b, int(mask.sum())])
    blob.extend(xyz[mask].tobytes() + rgb[mask].tobytes())
print(len(trees), len(blob))
# Retain a second surface above the Vinohrady bores. The lower terrain
# still carries the track beds and is checked separately for rail clearance.
indices = np.arange(240, 817, 2)
delta = route[indices + 1] - route[indices - 1]
right = delta[:, ::-1] * [1, -1] / np.linalg.norm(delta, axis=1)[:, None]
left = np.interp(indices * 2, [480, 650, 1250, 1540, 1632], [-66, -130, -130, -70, -17])
lateral = np.linspace(left, 18, 49).T
xy = route[indices, None, :] + right[:, None, :] * lateral[:, :, None]
surface = ground(xy.reshape(-1, 2)).reshape(lateral.shape)
# Tie the street into the top of each portal at both ends.
end_distance = np.minimum(indices * 2 - 480, 1632 - indices * 2)
blend = np.clip(end_distance[:, None] / 14, 0, 1)
surface = (z[indices, None] + 10.02) * (1 - blend) + surface * blend
# Keep low street samples clear of the 8.22 m vault at the south exit.
surface = np.maximum(surface, z[indices, None] + 9.2)
cover = np.stack([xy[:, :, 0], surface, -xy[:, :, 1]], axis=2).round(3)
for j in range(len(grid)):
    p = base + np.c_[np.arange(grid.shape[1]), np.full(grid.shape[1], j)] * 250 / 62
    r, l = tree.query(p, distance_upper_bound=12)
    l = l.clip(0, len(z) - 1)
    blend = np.clip((10 - r) / 6, 0, 1)
    bridge = (
        ((ss[l] + prefix > 3390) & (ss[l] + prefix < 4050))
        | ((ss[l] + prefix > 4080) & (ss[l] + prefix < 4280))
        | ((ss[l] > 2848) & (ss[l] < 2990))
        | ((ss[l] > 3500) & (ss[l] < 3660))
        | ((ss[l] > 5350) & (ss[l] < 5460))
    )
    grid[j] += blend * (np.where(bridge, np.minimum(grid[j], z[l]), z[l]) - grid[j])
# Flatten the entire double-track bore footprint, including the grid
# cells immediately outside its sidewalls and the west-bank bridge deck.
# Use the track bed elevation for the station aprons. Street and bridge
# height samples in the underlying city grid can otherwise form pits.
for start, stop, width in [(0, 420, 48), (4540, 5330, 48)]:
    q = route[start // 2 : stop // 2]
    xp, yp = np.indices(grid.T.shape)
    patch = (abs(xp * 250 / 62 + base[0] - q[:, 0].mean()) < 350) & (
        abs(yp * 250 / 62 + base[1] - q[:, 1].mean()) < 500
    )
    x, y = np.nonzero(patch)
    xy = base + np.c_[x, y] * 250 / 62
    r, k = cKDTree(q).query(xy)
    target = z[start // 2 + k] - 0.14
    blend = np.clip((width - r) / 14, 0, 1)
    grid[y, x] += blend * (target - grid[y, x])
# Flatten between the track pairs as well, so slivers of the hill
# cannot protrude in front of the masonry between the openings.
mouth = route[240]
forward = delta[0] / np.linalg.norm(delta[0])
dx, dy = xp * 250 / 62 + base[0] - mouth[0], yp * 250 / 62 + base[1] - mouth[1]
along = dx * forward[0] + dy * forward[1]
across = dx * right[0, 0] + dy * right[0, 1]
apron = (along > -36) & (along < 12) & (across > -54) & (across < 10)
grid[apron.T] = z[240] - 0.14
# Right-hand street, measured in the frame of the north tunnel facade.
# Distance downhill, track-side asphalt edge, street elevation (metres).
street = np.array(
    [
        [-16, 13.8, 220.3],
        [-8, 12.7, 220.1],
        [0, 12, 219.72],
        [10, 12.1, 219.08],
        [20, 12.8, 218.48],
        [40, 14.4, 217.38],
        [60, 16.4, 216.28],
        [80, 18.5, 215.28],
        [100, 20.6, 214.32],
        [120, 22.8, 213.34],
        [140, 25.7, 212.38],
        [160, 29.7, 211.58],
        [180, 34.7, 210.98],
        [200, 40, 210.45],
        [220, 45.2, 210.05],
        [240, 47.2, 209.76],
    ]
)
# The four-metre grid cannot represent a near-vertical retaining wall.
# Keep the terrain below the detailed deck and clear its track-facing side.
ix, iy = np.nonzero((along <= 16) & (along >= -240) & (across > 1) & (across < 66))
dist = -along[ix, iy]
edge = np.interp(dist, street[:, 0], street[:, 1])
level = np.interp(dist, street[:, 0], street[:, 2])
offset = across[ix, iy] - edge
limit = np.where((offset < 2) & (dist > 0), z[240] - 0.14, level - 0.24)
limit += np.maximum(0, offset - 12) * 0.55
grid[iy, ix] = np.minimum(grid[iy, ix], limit)
# Preserve the Vítkov ridge as an independent surface over both bores.
indices = np.arange(1896, 2571, 2)
delta = north[indices + 1, :2] - north[indices - 1, :2]
normal = delta[:, ::-1] * [1, -1] / np.linalg.norm(delta, axis=1)[:, None]
xy = (
    north[indices, None, :2]
    + normal[:, None, :] * np.linspace(-36, 70, 54)[None, :, None]
)
surface = ground(xy.reshape(-1, 2)).reshape(xy.shape[:2])
edge = np.minimum(indices - indices[0], indices[-1] - indices)[:, None]
roof = (
    north[indices, 2, None]
    + 10
    + np.clip(edge / 8, 0, 1) * np.maximum(0, surface - north[indices, 2, None] - 10)
)
surface += (roof - surface) * np.clip(
    (39 - abs(np.linspace(-36, 70, 54) - 6)) / 22, 0, 1
)
vitkov = np.stack([xy[:, :, 0], surface, -xy[:, :, 1]], axis=2).round(3)
original = grid.copy()
yard.grade(grid, base, tracks, route, z)
yard.grade(grid, base, [], north[:, :2], north[:, 2])
# Leave space beyond the lining so the hillside cannot enter the bore
# between adjacent rails on a diagonal terrain triangle.
for lateral in (-8, 4, 10, 20):
    yard.grade(
        grid, base, [], north[indices, :2] + lateral * normal, north[indices, 2] - 0.16
    )

for a, b in [(430, 1690), (3380, 4040)]:
    q = route[a // 2 : b // 2]
    tangent = np.gradient(q, axis=0)
    offset = tangent[:, ::-1] * [1, -1] / np.linalg.norm(tangent, axis=1)[:, None]
    if a == 430:
        yard.grade(grid, base, [], q - 6 * offset, z[a // 2 : b // 2])
        yard.grade(grid, base, [], q + 3 * offset, z[a // 2 : b // 2])
    else:
        # Keep both shoulders below the deck, including the third
        # track on the east approach and the fork on the west bank.
        for lateral in (-8, 0, 9):
            yard.grade(grid, base, [], q + lateral * offset, z[a // 2 : b // 2] - 0.26)
# Keep the approach asphalt below the elevated Radlická deck on the
# edges of the cutting. The road falls eastward across the railway.
ix, iy = np.nonzero(
    (abs(xp * 250 / 62 + base[0] + 6647) < 45)
    & (abs(yp * 250 / 62 + base[1] + 475) < 40)
)
road_delta = base + np.c_[ix, iy] * 250 / 62 - [-6659.6, -480.89]
axis = np.array([0.832, 0.555])
along = road_delta @ axis
across = road_delta @ [0.555, -0.832]
mask = (along > -19) & (along < 44) & (abs(across) < 12)
grid[iy[mask], ix[mask]] = np.minimum(
    grid[iy[mask], ix[mask]], 298.39 - 0.066 * along[mask] - 0.55
)
yard.under_flyover(grid, base)
walks = hillside.paths(tiles, grid, base, north, original)
# Cluster low plants along the visible grass verges. Avoid tracks,
# street paving and the elevated structures.
rng = np.random.default_rng(128)
idx = rng.integers(0, len(route), 48000)
xy = route[idx] + rng.uniform(-22, 22, (len(idx), 2))
delta = xy - base
x, y = delta.astype(int).T
rgb = np.asarray(img)[y, x].astype(float)
k = idx * 2
valid = (
    (rgb[:, 1] - rgb[:, 0] > 8)
    & (rgb[:, 1] - rgb[:, 2] > 27)
    & (
        (k > 1690) & (k < 3360)
        | (k > 4070) & (k < 4520)
        | (k > 5380) & (k < 7470)
        | (k > 7680) & (k < 8110)
        | (k > 8340) & (k < 9900)
        | (k > 10130) & (k < 12360)
    )
)
xy = xy[valid]
dist, _ = cKDTree(np.vstack(tracks)[:, :2]).query(xy)
xy = xy[(dist > 3.1) & (dist < 19)]
# Match the triangle split used by the terrain mesh.
cell = (xy - base) * 62 / 250
i, j = np.floor(cell).astype(int).T
u, v = (cell - np.floor(cell)).T
alt = np.where(
    u + v <= 1,
    grid[j, i] * (1 - u - v) + grid[j, i + 1] * u + grid[j + 1, i] * v,
    grid[j + 1, i + 1] * (u + v - 1)
    + grid[j + 1, i] * (1 - u)
    + grid[j, i + 1] * (1 - v),
)
verge = np.c_[xy[:, 0], alt, -xy[:, 1]]
streets.nusle_underpass(grid, base)
streets.zvahov_underpass(grid, base)
streets.vysehrad_crossings(grid, base)
streets.wilsonova_underpass(grid, base)
for name, data in [
    ("city", blob),
    ("land", (grid * 100).astype("<u2").tobytes()),
    (
        "world",
        json.dumps(
            dict(
                prefix=prefix,
                north=(north[:, [0, 2, 1]] * [1, 1, -1]).round(3).tolist(),
                vitkov=vitkov.tolist(),
                walks=walks,
                base=base.tolist(),
                w=grid.shape[1],
                h=len(grid),
                route=pts.round(3).tolist(),
                trees=trees,
                rails=rails,
                cover=cover.tolist(),
                street=street.tolist(),
                verge=verge.round(2).tolist(),
                chunks=chunks,
            ),
            separators=(",", ":"),
        ).encode(),
    ),
]:
    gzip.open("public/" + name + ".bin", "wb", compresslevel=5).write(data)
shade = shade.filter(ImageFilter.GaussianBlur(radius=1.6))
shade.resize((8192, 7495)).save("public/occlusion.webp", quality=82)
img.resize((8192, 7495)).save("public/map.webp", quality=90)
img.resize((2048, 1874)).save("public/overview.webp", quality=85)
p = np.random.rand(round(685000 * W * H / (31 * 31)), 2) * [W * 250, H * 250]
a = np.array(img)[p[:, 1].astype(int), p[:, 0].astype(int)].astype(float)
p = p[(a[:, 1] - a[:, 0] > 16) & (a[:, 1] < 164) & (a[:, 2] < a[:, 1])] + base
r = corridor.query(p)[0]
p = p[(r > 8) & (r < 850) & (np.random.rand(len(r)) < 330 / (1 + r))]
# Extra canopy clusters on green slopes above the Vltava.
hill = rng.uniform([-3570, 425], [-3020, 740], (1650, 2))
i, j = (hill - base).astype(int).T
pixels = np.asarray(img)[j, i].astype(float)
hill = hill[
    (pixels[:, 1] - pixels[:, 0] > 11)
    & (ground(hill) > 201)
    & (np.asarray(shade)[j, i] < 52)
]
p = np.vstack([p, hill])
h = np.random.uniform(6, 17, len(p))
print(len(p))
gzip.open("public/grove.bin", "wb").write(
    np.c_[p[:, 0], ground(p), -p[:, 1], h, h * 0.32].astype("f").tobytes()
)

streets.build(w)
