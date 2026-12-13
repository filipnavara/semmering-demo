import access from "./wilsonova-access.json" with { type: "json" };
import * as T from "three";

// [east, north, deck height] in metres. The splice points follow mapped
// road axes. Use the surveyed joint heights and blend into the baked banks.
export function corridorBridges(deck, beam) {
  function viaduct(points, width, lanes, supports, options = {}) {
    deck(points, width, lanes, {
      piers: supports.map((i) => [i, 0]),
      bottom: -19,
      ...options,
    });
  }
  // Many short crossings fall between adjacent vertices of the 4 m terrain
  // grid. Extend the pavement into both banks but keep the abutments back.
  function span(a, b, width, lanes = 2, depth = 0.68, options = {}) {
    const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const end = (p, q) => [
      p[0] + ((p[0] - q[0]) * 3) / len,
      p[1] + ((p[1] - q[1]) * 3) / len,
      p[2] - 0.16,
    ];
    deck([end(a, b), a, b, end(b, a)], width, lanes, { depth, ...options });
  }
  // Rokytka. Podvinný mlýn and Nad Kolčavkou.
  span([1490.36, 5565.66, 192.05], [1492.05, 5549, 192.4], 4.6);
  span([1199, 5468.65, 189.92], [1196.87, 5455.2, 189.95], 3.05, 1, 0.43);
  // Libeň outer approach (1000602).
  viaduct(
    [
      [801, 5769, 199.55],
      [804, 5740, 200.8],
      [816, 5707, 202],
      [825, 5691, 201.7],
      [840, 5673, 201.1],
      [867, 5649, 199.9],
      [882, 5635, 198.16],
      [904, 5616, 195.5],
      [928, 5596, 192.74],
    ],
    3,
    1,
    [1, 2, 4, 5, 7],
  );
  // Čuprova and Spojovací (1000567), one continuous paired carriageway.
  viaduct(
    [
      [1137, 5201, 201.6],
      [1136, 5195, 202],
      [1132, 5163, 203.4],
      [1128.5, 5131, 204],
      [1126.5, 5100, 204.7],
      [1127.4, 5068, 205.6],
      [1132, 5035, 206.1],
      [1140, 5002, 206.2],
      [1151, 4970, 206.2],
      [1166, 4940, 206.1],
      [1172, 4930, 205.2],
    ],
    9.4,
    4,
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
  viaduct(
    [
      [278, 3616, 245.8],
      [256, 3612, 246.9],
      [239, 3605.5, 247.8],
      [227.6, 3598.3, 248],
      [213, 3586, 248.5],
      [202, 3574, 248.4],
      [195, 3562, 247.7],
    ],
    5.2,
    2,
    [1, 3, 5],
  );

  // Wilsonova (1000509). The two lower ramps climb independently to
  // meet the widened main deck over the Masarykovo nádraží tracks.
  viaduct(
    [
      [-1997.64, 3019.26, 200.38],
      [-1991.45, 3048, 202.1],
      [-1987, 3081.5, 204],
      [-1983, 3118, 203.8],
      [-1981.16, 3134, 203.76],
      [-1979.93, 3150.21, 203.72],
      [-1979.3, 3170, 203.35],
      [-1979.8, 3183, 203],
    ],
    4.55,
    2,
    [1, 2, 3, 5, 6],
    { elevatedEnd: true, squareEnd: true },
  );
  viaduct(
    [
      [-2029.4, 3025, 199.3],
      [-2022.32, 3044.13, 201.12],
      [-2017, 3074, 202.6],
      [-2015.9, 3084, 203.2],
      [-2013, 3117, 203.7],
      [-2010.47, 3152.18, 203.72],
      [-2008.9, 3183, 203],
    ],
    5.45,
    3,
    [1, 3, 4, 5, 6],
    { elevatedEnd: true, squareEnd: true },
  );
  // Level 1 of the Wilsonova road profile over the station service loop.
  deck(access.west, 6.12, 3, { depth: 0.61, ends: [2, 5] });
  deck(access.east, 6.12, 3, { depth: 0.61, ends: [3, 9] });
  // Curved station access alongside the Opera.
  viaduct(
    [
      [-2280.81, 2414.97, 209.8],
      [-2284.69, 2419.81, 209.86],
      [-2289.59, 2422.59, 209.9],
      [-2293, 2423, 209.87],
      [-2297.93, 2422.64, 209.8],
    ],
    3.2,
    1,
    [],
    { depth: 0.56, ends: [0, 4], piers: undefined },
  );

  // Botič crossings and Kongresová.
  span([-1876.21, 677.91, 197.15], [-1883.3, 691.03, 197.07], 7.6, 2, 0.75, {
    sharedTram: true,
  });
  span([-2117.9, 601.9, 196.27], [-2120.45, 583.3, 196.1], 4.55);
  span([-2277.75, 674.81, 195.78], [-2287.34, 660.24, 195.6], 4.1);
  span([-2453.4, 287.08, 240.54], [-2431.99, 287.62, 240.6], 5.35);
  // Smíchov. Pass through the gap between the two depot roofs.
  viaduct(
    [
      [-4284, 355, 205.18],
      [-4259, 385, 205.7],
      [-4202, 405, 206.72],
      [-4161.5, 407, 206.72],
      [-4111, 410, 206.72],
    ],
    1.7,
    0,
    [1, 2, 3, 4],
    { depth: 0.52 },
  );
  // Two flights and a level landing at the east end.
  const stair = (x, y, z) => new T.Vector3(-4111 + x, y, -410 + z);
  for (let j = 0; j < 2; j++) {
    const z = j * 11.9,
      y = 206.72 - j * 5.82;
    for (let i = 0; i < 33; i++) {
      const step = y - ((i + 1) * 5.82) / 33 - 0.15;
      beam(
        stair(-1.7, step, z + i * 0.3 + 0.15),
        stair(1.7, step, z + i * 0.3 + 0.15),
        0.32,
        0.3,
        0xbfb8ab,
      );
    }
    beam(
      stair(-1.7, y - 6.02, z + 10.9),
      stair(1.7, y - 6.02, z + 10.9),
      2,
      0.4,
      0xbfb8ab,
    );
    for (const x of [-1.57, 1.57]) {
      beam(
        stair(x, y - 0.45, z),
        stair(x, y - 6.27, z + 9.9),
        0.24,
        0.5,
        0x535b59,
      );
      beam(
        stair(x, y + 1, z),
        stair(x, y - 4.82, z + 9.9),
        0.09,
        0.09,
        0x424948,
      );
      beam(
        stair(x, y - 4.82, z + 9.9),
        stair(x, y - 4.82, z + 11.9),
        0.09,
        0.09,
        0x424948,
      );
      for (let k = 0; k <= 6; k++)
        beam(
          stair(x, y - k * 0.97 - 0.25, z + k * 1.65),
          stair(x, y - k * 0.97 + 1, z + k * 1.65),
          0.09,
          0.09,
          0x424948,
        );
    }
  }
  span([-3878.25, -903.47, 194.47], [-3869.2, -870, 194.76], 3.35, 1, 1);
  // Dvorecký most. The bus and tram axes coincide. Approximate the
  // vertical curve between the banks where the older survey has no deck.
  const river = [
    [-3642.15, -1042.47, 190.24],
    [-3675, -1042.62, 191.9],
    [-3712, -1042.78, 193.9],
    [-3756, -1042.97, 195.62],
    [-3814, -1043.21, 196.56],
    [-3870, -1043.46, 196.27],
    [-3916, -1043.66, 195.4],
    [-3935, -1043.75, 194.95],
    [-3954, -1043.84, 194.32],
    [-3980.52, -1043.95, 193.9],
  ];
  viaduct(river, 8.2, 2, [1, 2, 3, 4, 5, 6], {
    depth: 1.55,
    sharedTram: true,
    openEnds: 2,
  });

  // Strakonická over the stream and the approach link on the west bank.
  span([-4164.09, -1942.74, 195.42], [-4152.11, -1902.76, 195.93], 5.2, 2, 1);
  deck(
    [
      [-4209, -1901, 199.1],
      [-4214, -1910, 201.1],
      [-4216.97, -1915.44, 201.1],
      [-4224.89, -1930.65, 199.72],
      [-4226.28, -1933.31, 199.56],
    ],
    8.3,
    4,
    { depth: 0.68, ends: [2, 3] },
  );
  span([-4239, -1884, 194.37], [-4257.11, -1917.57, 194.45], 3.3, 1);
  // The flying ramps at Barrandov. Keep the lower railway clear where
  // the southbound ramp curls back towards the river.
  viaduct(
    [
      [-4380.8, -2212.66, 208.65],
      [-4365, -2194.8, 208.6],
      [-4343.7, -2170.5, 208.6],
      [-4314, -2139.4, 208.65],
      [-4290, -2113, 208.7],
      [-4266.36, -2086.38, 208.7],
      [-4252.69, -2069.03, 208.65],
      [-4241.8, -2050.96, 208.1],
      [-4226, -2024.83, 206.6],
      [-4210, -1986.27, 204.5],
      [-4199, -1955, 202.6],
      [-4187, -1922, 200.7],
      [-4177.47, -1894.34, 199.16],
    ],
    3.4,
    1,
    [1, 3, 4, 5, 7, 8, 9, 10, 11],
  );
  viaduct(
    [
      [-4302.36, -2061.22, 199],
      [-4306.92, -2077.91, 200.4],
      [-4313.44, -2097.18, 201.9],
      [-4324.29, -2121.59, 204],
      [-4335, -2140.67, 205.7],
      [-4348.75, -2160.27, 206.8],
      [-4361.25, -2177.31, 207.7],
      [-4375.45, -2194.85, 208.26],
    ],
    4.65,
    2,
    [1, 3, 4, 6],
  );
  viaduct(
    [
      [-4382, -2235, 208.8],
      [-4356.66, -2206, 207.95],
      [-4333, -2179, 205.54],
      [-4321.8, -2170, 204.7],
      [-4308.5, -2164.17, 203.78],
      [-4293, -2162.31, 202.87],
      [-4282.86, -2164.76, 202.45],
      [-4272.83, -2170, 202.18],
      [-4256, -2186, 201.54],
      [-4245, -2198, 201.53],
      [-4235, -2215, 201.65],
    ],
    4.55,
    2,
    [1, 2, 4, 6, 8],
    { openEnds: 1, elevatedEnd: true },
  );
  // Carry the interchange across the Vltava to the opposite bank.
  viaduct(
    [
      [-4252.5, -2126, 200.52],
      [-4250.5, -2145.8, 200.82],
      [-4247, -2174, 201.09],
      [-4231.5, -2209, 201.62],
      [-4216, -2245, 202.08],
      [-4191, -2290, 202.6],
      [-4167, -2338, 203.05],
      [-4143.5, -2381, 203.55],
      [-4124, -2435, 203.82],
      [-4113, -2488, 203.15],
      [-4111, -2509, 202.71],
      [-4111, -2536, 202.15],
    ],
    15.6,
    8,
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
    {
      dividedStart: true,
      depth: 2.05,
      abutments: [0, 11],
      opening: (i, f) => (i === 3 || i === 4) && f === 1,
    },
  );
  // Dalejský potok and the short culverts west of the valley.
  span([-4782.02, -2425.1, 201.85], [-4757.38, -2424.65, 201.61], 4.9);
  span([-5393.44, -2020.7, 214.26], [-5395.42, -2013.7, 214.18], 2.65, 1, 0.42);
  span(
    [-5186.67, -1970.79, 211.35],
    [-5188.57, -1965.66, 211.22],
    2.5,
    1,
    0.38,
  );
  span([-5081.83, -1925.19, 209.13], [-5076.71, -1928.47, 209], 2.45, 1, 0.38);
}

// Two overlapping buildings in the pre-bridge survey straddle the western
// Dvorecký approach. Discard only faces wholly within those shells.
const shells = [
  new T.Box3(
    new T.Vector3(-3927, 189, 1044.3),
    new T.Vector3(-3890, 200, 1131.4),
  ),
  new T.Box3(
    new T.Vector3(-3912, 189, 988.3),
    new T.Vector3(-3883, 197, 1040.6),
  ),
];
export function clearBridgeSites(g) {
  if (!shells.some((b) => b.intersectsBox(g.boundingBox))) return;
  const vertices = g.attributes.position,
    ids = g.index?.array,
    out = [],
    v = new T.Vector3();
  for (let i = 0; i < (ids?.length ?? vertices.count); i += 3) {
    const tri = [ids?.[i] ?? i, ids?.[i + 1] ?? i + 1, ids?.[i + 2] ?? i + 2];
    if (
      !shells.some((b) =>
        tri.every((k) => b.containsPoint(v.fromBufferAttribute(vertices, k))),
      )
    )
      out.push(...tri);
  }
  g.setIndex(out);
}
