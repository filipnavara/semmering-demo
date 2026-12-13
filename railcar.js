import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function plate(text, width, height, background, foreground) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = foreground;
  ctx.font = "bold 80px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 69, 485);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshLambertMaterial({ map }),
  );
}

function glazing(litLength) {
  const mat = new T.MeshPhongMaterial({
    color: 0x152931,
    shininess: 85,
    specular: 0x92bcd6,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 panePos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n panePos=position;",
      );
    shader.fragmentShader =
      "varying vec3 panePos;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
 vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float skyline=.09+.043*sin(R.x*23.)+.027*sin(R.z*51.);
 float sky=smoothstep(skyline-.055,skyline+.055,R.y);
 float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 vec3 tint=mix(vec3(.016,.039,.037),vec3(.11,.205,.29),sky);
 outgoingLight+=tint*(.48+edge)*daylight;
 float lit=1.-smoothstep(litLength,litLength+2.15,abs(panePos.z));
 float shade=smoothstep(2.07,2.88,panePos.y);
 if(litLength>9.)shade=.61+.34*shade;
 outgoingLight+=(1.-daylight)*lit*vec3(1.,.615,.26)*(.27+.67*shade);
 #include <opaque_fragment>`,
      );
    shader.fragmentShader =
      "uniform float litLength,daylight;\n" + shader.fragmentShader;
    shader.uniforms.litLength = { value: litLength };
    shader.uniforms.daylight = mat.userData.light;
  };
  mat.userData.light = { value: 1 };
  return mat;
}

// Merge painted parts and reflective windows separately for each car.
export function coach(scene, mesh, litLength = 4.2) {
  const glass = 0x143346;
  const root = new T.Group(),
    parts = [],
    panes = [];
  function add(g, x, y, z, color) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    if (color === glass) {
      panes.push(g);
      return;
    }
    const c = new T.Color(color),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function box(x, y, z, w, h, d, color, round = false) {
    const g =
      round === true
        ? new T.CylinderGeometry(0.5, 0.5, 1, 24)
            .rotateX(Math.PI / 2)
            .scale(w, h, d)
        : round
          ? new RoundedBoxGeometry(w, h, d, 2, round)
          : new T.BoxGeometry(w, h, d);
    add(g, x, y, z, color);
  }
  function finish() {
    const enamel = new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 31,
      specular: 0x363633,
    });
    mesh(mergeGeometries(parts), enamel, root);
    const windowMaterial = glazing(litLength);
    if (panes.length) mesh(mergeGeometries(panes), windowMaterial, root, false);
    root.userData.light = windowMaterial.userData.light;
    scene.add(root);
    return root;
  }

  return { root, add, box, glass, finish };
}
export function railcar(scene, mesh, lead, parked = false) {
  const { root, add, box, glass, finish } = coach(scene, mesh);
  const red = parked ? 0x164f86 : 0xba211e,
    cream = parked ? 0xd9e1e4 : 0xffe6b2,
    trim = 0x242c2f;
  box(0, 0.68, 0, 2.52, 0.46, 12.4, trim, 0.08);
  box(0, 1.34, 0, 2.96, 1.08, 13.3, red, 0.12);
  box(0, 2.58, 0, 2.94, 1.5, 13.3, cream, 0.105);
  box(0, 3.34, 0, 2.99, 0.18, 13.38, red, 0.08);
  box(0, 3.45, 0, 2.96, 0.52, 13.31, 0x787c77, 0.245);
  box(0, 3.68, 0, 2.39, 0.16, 13.08, 0x969892, 0.078);
  for (const z of [-4.25, 4.25]) {
    add(
      new T.CylinderGeometry(0.105, 0.105, 2.54, 16).rotateZ(Math.PI / 2),
      0,
      0.41,
      z,
      0x343434,
    );
    for (const f of [-1, 1]) {
      for (const [x, r, w, col] of [
        [0.755, 0.408, 0.145, 0x737270],
        [0.837, 0.365, 0.039, 0x2d3031],
        [1.27, 0.138, 0.14, 0x645c54],
      ]) {
        add(
          new T.CylinderGeometry(r, r, w, 32).rotateZ(Math.PI / 2),
          f * x,
          0.41,
          z,
          col,
        );
      }
      for (const delta of [-0.51, 0.51])
        for (let i = 0; i < 5; i++)
          add(
            new T.CylinderGeometry(0.107, 0.107, 0.035, 10),
            f * 1.23,
            0.33 + i * 0.065,
            z + delta,
            0x544d46,
          );
    }
  }
  for (const f of [-1, 1]) {
    const number = plate(
      parked ? "ČD" : lead ? "810 327-1" : "809 140-2",
      0.8,
      0.19,
      "#791d14",
      "#ffe8c9",
    );
    number.position.set(0, 1.62, 6.735 * f);
    number.rotation.y = f > 0 ? 0 : Math.PI;
    root.add(number);
    const label = plate(
      parked ? "PRAHA" : "S65   JINONICE",
      1.14,
      0.245,
      "#18211e",
      "#ffdd8f",
    );
    label.position.set(1.525 * f, 1.56, 0);
    label.rotation.y = (f * Math.PI) / 2;
    root.add(label);
    for (const z of [5, -5]) {
      for (const offset of [-0.56, 0.56]) {
        box(f * 1.56, 1.82, z + offset, 0.046, 1.37, 0.043, 0xd2cbb7);
        box(f * 1.518, 2.05, z + offset, 0.03, 2.32, 0.044, trim);
      }
      box(f * 1.537, 1.96, z, 0.035, 2.2, 0.027, trim);
    }
    for (const x of [-0.68, 0.68]) {
      add(
        new T.BoxGeometry(0.029, 0.84, 0.034).rotateZ(0.69),
        x,
        2.47,
        f * 6.79,
        0x141819,
      );
      box(x, 0.73, f * 7.038, 0.495, 0.345, 0.115, 0x1d2121, 0.055);
      const light = parked
        ? 0x403936
        : lead && f > 0
          ? 0xfff4bf
          : !lead && f < 0
            ? 0xff3214
            : 0x403936;
      const lens = mesh(
        new T.CircleGeometry(0.122, 20),
        new T.MeshBasicMaterial({ color: light }),
        root,
        false,
      );
      lens.rotation.y = f > 0 ? 0 : Math.PI;
      lens.position.set(x * 1.39, 1.51, f * 6.862);
    }
    for (let i = 0; i < 10; i++)
      box(f * 1.49, 1.42 + i * 0.038, 2.65, 0.032, 0.02, 1.04, 0x721a17);
    for (const z of [-2, 1.35])
      box(f * 1.07, 0.38, z, 0.48, 0.42, 1.78, 0x40403b, 0.065);
    box(f * 1.48, 3.29, 0, 0.085, 0.064, 13.23, 0x5c4c42);
  }
  for (const z of [-4, 0, 4]) {
    box(0, 3.8, z, 1.07, 0.13, 0.8, 0x5d6363);
    for (let i = -3; i <= 3; i++)
      box(0, 3.88, z + i * 0.096, 0.91, 0.036, 0.051, 0x333b3d);
  }
  for (const z of [-5.8, -3.3, -1.6, 1.6, 3.3, 5.8])
    box(0, 3.763, z, 2.26, 0.012, 0.024, 0x737875);
  for (const f of [-1, 1]) {
    box(0, 0.69, f * 6.96, 0.29, 0.26, 0.7, 0x212327);
    box(0, 0.59, f * 6.63, 2.45, 0.13, 0.22, 0x46443d);
    for (const x of [-0.68, 0.68]) {
      box(x, 2.94, f * 6.76, 1.05, 0.14, 0.024, 0x436173);
      box(x, 2.21, f * 6.78, 0.78, 0.036, 0.035, 0x0d1319);
    }
    for (const z of [-4.25, 4.25]) {
      box(f * 1.14, 0.42, z, 0.21, 0.55, 1.5, 0x161b1f);
      box(f * 1.25, 0.4, z, 0.15, 0.22, 1.04, 0x4c4943);
    }
    for (let i = -3; i <= 3; i++)
      box(
        f * 1.542,
        2.95,
        i * 1.23,
        0.024,
        0.18,
        0.99,
        i % 3 === 0 ? 0x516975 : 0x425c67,
      );
    box(f * 1.49, 1.84, 0, 0.033, 0.052, 13.2, 0xd3cdb3);
    for (const z of [-5, 5]) {
      box(f * 1.55, 1.86, z + 0.34, 0.06, 0.24, 0.05, 0xbfc6bf);
      box(f * 1.5, 0.93, z, 0.11, 0.08, 1.08, 0x353639);
    }
  }
  for (const f of [-1, 1]) {
    box(f * 1.49, 1.19, 0, 0.03, 0.13, 13.3, cream);
    for (let i = -3; i <= 3; i++) {
      const z = i * 1.23;
      box(f * 1.48, 2.57, z, 0.06, 1.08, 1.12, trim, 0.03);
      box(f * 1.52, 2.57, z, 0.03, 0.98, 1.03, glass);
      box(f * 1.54, 2.82, z, 0.03, 0.042, 1.04, 0xaab8b8);
    }
    for (const z of [-5, 5]) {
      box(f * 1.5, 2.04, z, 0.06, 2.46, 1.05, red);
      box(f * 1.54, 2.59, z, 0.05, 1, 0.75, glass);
      box(f * 1.49, 0.73, z, 0.32, 0.11, 1.19, trim);
    }
    for (const z of [-6.09, 6.09])
      box(f * 1.48, 2.56, z, 0.045, 1, 0.82, glass);
    for (const x of [-0.68, 0.68]) {
      box(x, 2.56, f * 6.67, 1.22, 1.11, 0.1, trim);
      box(x, 2.56, f * 6.73, 1.11, 0.99, 0.04, glass);
      box(x, 0.73, f * 6.86, 0.46, 0.29, 0.45, trim);
      box(x * 1.39, 1.51, f * 6.71, 0.42, 0.42, 0.17, trim, true);
      box(
        x * 1.39,
        1.51,
        f * 6.81,
        0.3,
        0.3,
        0.09,
        f === 1 ? 0xfff8b8 : 0xff3926,
        true,
      );
    }
    box(0, 1.19, f * 6.67, 2.98, 0.14, 0.08, cream);
    box(0, 1.62, f * 6.69, 0.67, 0.22, 0.07, 0x581512);
    box(0, 3.42, f * 6.69, 0.38, 0.38, 0.15, 0xfff6d1, true);
  }

  return finish();
}
