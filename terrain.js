import * as T from "three";

// Terrain tiles share topology. For a regular grid each triangle's normal is
// the slope along its two perpendicular edges, weighted by the same area.
export function terrain(heights, w, h, base, step, add) {
  const indices = new Map();
  for (let j = 0; j < h - 1; j += 124)
    for (let i = 0; i < w - 1; i += 124) {
      const a = Math.min(w - 1 - i, 124),
        b = Math.min(h - 1 - j, 124),
        stride = a + 1;
      const key = a * 1000 + b;
      if (!indices.has(key)) {
        const index = new T.PlaneGeometry(a * step, b * step, a, b).index;
        index.array.reverse();
        indices.set(key, index);
      }
      const count = stride * (b + 1);
      const p = new Float32Array(count * 3),
        uv = new Float32Array(count * 2),
        normals = new Float32Array(count * 3);
      for (let y = 0; y <= b; y++)
        for (let x = 0; x <= a; x++) {
          const u = x + i,
            v = y + j,
            n = y * stride + x;
          p[n * 3] = base[0] + u * step;
          p[n * 3 + 1] = heights[u + w * v] / 100;
          p[n * 3 + 2] = -base[1] - v * step;
          uv[n * 2] = u / (w - 1);
          uv[n * 2 + 1] = v / (h - 1);
        }
      const idx = indices.get(key);
      for (let y = 0; y < b; y++)
        for (let x = 0; x < a; x++) {
          // Each cell is split along the north-west to south-east diagonal.
          const sw = (y * stride + x) * 3,
            se = sw + 3,
            nw = sw + 3 * stride,
            ne = nw + 3;
          const north = p[nw + 1] - p[ne + 1],
            south = p[sw + 1] - p[se + 1];
          const east = p[ne + 1] - p[se + 1],
            west = p[nw + 1] - p[sw + 1];
          accumulate(normals, ne, north, step, east);
          accumulate(normals, sw, south, step, west);
          accumulate(normals, nw, north + south, 2 * step, east + west);
          accumulate(normals, se, north + south, 2 * step, east + west);
        }
      const g = new T.BufferGeometry();
      g.setIndex(idx);
      g.setAttribute("position", new T.BufferAttribute(p, 3));
      g.setAttribute("normal", new T.BufferAttribute(normals, 3));
      g.setAttribute("uv", new T.BufferAttribute(uv, 2));
      g.normalizeNormals();
      add(g);
    }
}
function accumulate(array, i, x, y, z) {
  array[i] += x;
  array[i + 1] += y;
  array[i + 2] += z;
}

// Streets are clipped to these same two triangles per terrain cell.
// Bilinear sampling can miss the street by metres at a cutting.
export function roadLevel(heights, w, base, step) {
  return ({ x, z }) => {
    const u = (x - base[0]) / step,
      v = (-z - base[1]) / step;
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      k = i + j * w;
    const h =
      a + b <= 1
        ? (1 - a - b) * heights[k] + a * heights[k + 1] + b * heights[k + w]
        : (a + b - 1) * heights[k + w + 1] +
          (1 - a) * heights[k + w] +
          (1 - b) * heights[k + 1];
    return h / 100 + 0.032;
  };
}
