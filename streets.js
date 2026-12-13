import * as T from "three";

// Vertices are clipped against the city's terrain triangles at bake time.
// Small layer offsets keep the grooves, steel rail heads and paint distinct.
export async function streets(
  buffer,
  start,
  mesh,
  grit,
  occlusion,
  base,
  extent,
  yieldTask,
) {
  const data = new DataView(buffer);
  const colors = [
    0, 0xbeb9ad, 0x89857e, 0x68696a, 0x817c73, 0xeee9d9, 0x242527, 0xc0c3bf,
  ].map((c) => new T.Color(c));
  const layers = [0, 0.052, 0.025, 0.032, 0.04, 0.067, 0.077, 0.092];
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grit = { value: grit };
    shader.uniforms.shade = { value: occlusion };
    shader.uniforms.extent = { value: extent };
    shader.uniforms.base = { value: new T.Vector2(...base) };
    shader.vertexShader =
      "varying vec2 world;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nworld=position.xz*vec2(1.,-1.);",
      );
    shader.fragmentShader =
      "varying vec2 world;uniform vec2 base,extent; uniform sampler2D grit,shade;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
     float n=texture2D(grit,world*.32).r+texture2D(grit,world*.045).r;
     diffuseColor.rgb*=(.61+.39*n)*(1.-texture2D(shade,(world-base)/extent).r);
   `,
      );
  };
  let slice = performance.now();
  while (start < buffer.byteLength) {
    if (performance.now() - slice > 8) {
      await yieldTask();
      slice = performance.now();
    }
    const x = data.getFloat32(start, true),
      y = data.getFloat32(start + 4, true),
      count = data.getUint32(start + 8, true);
    start += 12;
    const xyz = new Float32Array(count * 3),
      rgb = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const j = start + i * 6,
        style = data.getUint8(start + count * 6 + i);
      xyz[i * 3] = x + data.getInt16(j, true) / 100;
      xyz[i * 3 + 1] = 180 + data.getInt16(j + 4, true) / 100 + layers[style];
      xyz[i * 3 + 2] = -y - data.getInt16(j + 2, true) / 100;
      colors[style].toArray(rgb, i * 3);
    }
    start += count * 7;
    if (!count) continue;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.computeVertexNormals();
    mesh(g, material, undefined, false);
  }
}
