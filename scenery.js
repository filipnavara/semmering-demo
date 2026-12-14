import { night } from "./night.js";
import * as T from "three";

// Neighbouring wall triangles share a projection and a single eaves line.
// The lowest point on the top boundary limits the last complete storey.
export function facadeCoordinates(position, ground) {
  const layout = new Float32Array(position.length);
  const groups = new Map(),
    edges = new Map();
  for (let i = 0; i < position.length; i += 9) {
    const a = new T.Vector3().fromArray(position, i),
      b = new T.Vector3().fromArray(position, i + 3),
      c = new T.Vector3().fromArray(position, i + 6);
    const n = new T.Triangle(a, b, c).getNormal(new T.Vector3());
    if (Math.abs(n.y) > 0.002 || n.lengthSq() < 0.5) continue;
    const points = [a, b, c];
    const keys = points.map((v) =>
      [v.x, v.y, v.z].map((t) => Math.round(t * 100)).join(),
    );
    const sides = keys.map((v, j) => [v, keys[(j + 1) % 3]].sort().join("/"));
    const links = sides
      .map((k) => edges.get(k))
      .filter((w) => w && Math.abs(w.n.dot(n)) > 0.99999);
    const group = links[0] || { n, faces: [], boundary: new Map() };
    groups.set(group, true);
    for (const other of links) {
      if (group === other || !groups.has(other)) continue;
      for (const face of other.faces) {
        group.faces.push(face);
        for (const k of face.sides)
          if (edges.get(k) === other) edges.set(k, group);
      }
      for (const [k, v] of other.boundary) group.boundary.set(k, v);
      groups.delete(other);
    }
    group.faces.push({ i, points, sides });
    sides.forEach((key, j) => {
      if (!group.boundary.delete(key))
        group.boundary.set(key, [
          points[j],
          points[(j + 1) % 3],
          points[(j + 2) % 3],
        ]);
      edges.set(key, group);
    });
  }
  for (const wall of groups.keys()) {
    const axis = new T.Vector3(wall.n.z, 0, -wall.n.x).normalize();
    if ((Math.abs(axis.x) > Math.abs(axis.z) ? axis.x : axis.z) < 0)
      axis.negate();
    let top = Infinity,
      bottom = -Infinity,
      lo = Infinity,
      hi = -Infinity;
    for (const [a, b, c] of wall.boundary.values()) {
      const x = a.dot(axis),
        dx = b.dot(axis) - x;
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
      if (Math.abs(dx) < 0.02) continue;
      const edgeHeight = a.y + ((b.y - a.y) * (c.dot(axis) - x)) / dx;
      if (c.y < edgeHeight) top = Math.min(top, a.y, b.y);
      else bottom = Math.max(bottom, a.y, b.y);
    }
    const width = hi - lo;
    if (width < 1.8 || !Number.isFinite(top - bottom)) continue;
    const mid = wall.faces[0].points[0].clone();
    mid.addScaledVector(axis, (lo + hi) / 2 - mid.dot(axis));
    bottom = Math.max(bottom, ground(mid) - 0.45);
    const height = top - bottom;
    if (height < 2.2) continue;
    const style =
      height < 8.5
        ? 3
        : height > 23
          ? 10
          : [0, 2, 6, 7, 8][Math.floor(top * 10) % 5];
    const cols = Math.max(1, Math.round(width / 2.95)),
      rows = Math.max(1, Math.round(height / 3.38));
    for (const { i, points } of wall.faces)
      points.forEach((p, j) => {
        const k = i + j * 3;
        layout[k] = ((p.dot(axis) - lo) * cols) / width;
        layout[k + 1] = ((top - p.y) * rows) / height;
        layout[k + 2] = style + 1;
      });
  }
  return layout;
}

export function cityMaterial(facade, plaster) {
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    flatShading: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.uniforms.facade = { value: facade };
    shader.uniforms.stucco = { value: plaster };
    const shared = "varying vec3 vBay; varying vec3 local;\n";
    shader.vertexShader =
      shared +
      "attribute vec3 bay;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocal=position;vBay=bay;",
      );
    shader.fragmentShader =
      shared +
      "uniform float night;uniform sampler2D facade,stucco;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
    vec3 n=normalize(cross(dFdx(local),dFdy(local)));
    vec3 windows=vec3(0.);
    if(vBay.z>.5 && vBay.y>=0. && abs(n.y)<.03){
      float sheet=floor(vBay.z+.5)-1.;
      float col=mod(floor(vBay.x)+2.*sheet,3.);
      vec2 scale=vec2(6.,24.);
      vec2 uv=(vec2(col,sheet*2.)+.025+.95*fract(vBay.xy))/scale;
      vec3 tile=textureGrad(facade,uv,dFdx(vBay.xy)/scale,dFdy(vBay.xy)/scale).rgb;
      vec3 tint=mix(vec3(1.),diffuseColor.rgb*1.72,.78);
      diffuseColor.rgb=tile*tint*1.14;
      float pane=1.-smoothstep(.035,.18,dot(tile,vec3(.3,.55,.15)));
      float room=fract(sin(dot(floor(vBay.xy),vec2(67.3,17.4))+sheet)*1345.13);
      float lit=smoothstep(.57,.61,room);
      windows=night*lit*pane*pane*mix(vec3(.32,.13,.033),vec3(.95,.63,.3),fract(room*132.));
      float sky=clamp(reflect(normalize(local-cameraPosition),n).y*1.8+.28,0.,1.);
      // Glass takes the sky's own brightness, not a flat tint.
      diffuseColor.rgb+=pane*(vec3(.2,.27,.38)*sky+vec3(.24,.116,.032)*smoothstep(.95,.99,room));
      float sill=fract(vBay.y);
      // Render the horizontal mouldings and a deeper cornice under the eaves.
      float moulding=exp(-abs(sill-.075)*75.)-.9*exp(-abs(sill-.123)*48.);
      diffuseColor.rgb*=1.-.17*exp(-sill*22.)+.28*moulding;
      diffuseColor.rgb*=mix(.48,1.,smoothstep(.0,.115,vBay.y));
      diffuseColor.rgb*=.79+.41*texture2D(stucco,vBay.xy*.64).r;
      diffuseColor.rgb*=mix(.67,1.,smoothstep(0.,.14,vBay.y));
    }else if(abs(n.y)>.15){
      vec2 slope=length(n.xz)>.01?normalize(n.xz)*sign(n.y):vec2(0.,1.);
      vec2 r=vec2(dot(local.xz,vec2(slope.y,-slope.x))*4.8,dot(local.xz,slope)*3.2);
      r.x+=.5*mod(floor(r.y),2.);
      float detail=1.-smoothstep(.2,1.3,length(fwidth(r)));
      diffuseColor.rgb*=1.+detail*(.15*cos(r.x*6.283)-.34*step(.84,fract(r.y))+.09*fract(r.y));
      diffuseColor.rgb*=.8+.35*texture2D(stucco,local.xz*.19).r;
    }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      "outgoingLight+=windows;\n#include <opaque_fragment>",
    );
  };
  return mat;
}

// Foliage lit as thin leaves. Normals are not flipped for the reverse side
// of a card, so a crown seen from any angle shades as one rounded mass.
// Light wraps around each blade, and what the sun sends through from behind
// shows as a yellow-green glow instead of a black card.
export function foliage(map) {
  const material = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.39,
    vertexColors: true,
  });
  // Multisampling then resolves the cut-out edges instead of staircases.
  material.alphaToCoverage = true;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        normal=normalize(vNormal);`,
      )
      .replace(
        "#include <lights_lambert_pars_fragment>",
        `#include <lights_lambert_pars_fragment>
        #undef RE_Direct
        void RE_Direct_Leaf(
          const in IncidentLight directLight, const in vec3 geometryPosition,
          const in vec3 geometryNormal, const in vec3 geometryViewDir,
          const in vec3 geometryClearcoatNormal, const in LambertMaterial material,
          inout ReflectedLight reflectedLight
        ) {
          float facing=dot(geometryNormal,directLight.direction);
          vec3 irradiance=(saturate(facing)*.78+.22)*directLight.color;
          reflectedLight.directDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor);
          reflectedLight.directDiffuse+=saturate(-facing)*directLight.color*BRDF_Lambert(material.diffuseColor*vec3(1.15,1.1,.35))*.85;
        }
        #define RE_Direct RE_Direct_Leaf`,
      );
  };
  return material;
}

// Radial foliage sprays. Normals follow the surface of the crown rather than
// each card, giving a lit crown and a shaded underside in place of a stack of
// flat cut-outs.
export function crown(random) {
  const pos = [],
    uv = [],
    normals = [],
    tints = [];
  function spray(angle, x, y, z, width, height, tilt, light) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 1],
      [1, 0],
      [1, 1],
    ]) {
      const a = (u - 0.5) * width,
        b = (v - 0.5) * height;
      const px = x + a * c + b * tilt * s,
        py = y + b,
        pz = z - a * s + b * tilt * c;
      pos.push(px, py, pz);
      // Ellipsoid normal: wider than it is tall, centred on the spray ring.
      const nx = px / 0.78,
        ny = (py - 0.12) / 0.66,
        nz = pz / 0.78;
      const length = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / length, ny / length, nz / length);
      uv.push((0.02 + 0.96 * u) / 3, 0.02 + 0.96 * v);
      const f = (0.84 + 0.16 * v) * light;
      tints.push(f, f, f);
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      r = i < 10 ? 0.52 : i < 15 ? 0.3 : 0;
    spray(
      a,
      Math.sin(a) * r,
      (i < 10 ? -0.22 : i < 15 ? 0.27 : 0.53) + random() * 0.17,
      Math.cos(a) * r,
      1.35 + random() * 0.35,
      1.37 + random() * 0.36,
      0.3 + random() * 0.4,
      0.88 + random() * 0.22,
    );
  }
  const g = new T.BufferGeometry();
  for (const [key, data, size] of [
    ["position", pos, 3],
    ["uv", uv, 2],
    ["normal", normals, 3],
    ["color", tints, 3],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, size));
  return g;
}

// Tileable turf seen from above: short blades over darker thatch, with soft
// clumps breaking up the evenness. The land-cover survey only gives the
// ground a colour; this gives it a surface wherever the camera comes close.
function turf() {
  const n = 512,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  let seed = 431;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wrap = (x, y, draw) => {
    for (const dx of x < 48 ? [0, n] : x > n - 48 ? [0, -n] : [0])
      for (const dy of y < 48 ? [0, n] : y > n - 48 ? [0, -n] : [0])
        draw(x + dx, y + dy);
  };
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 220; i++) {
    const x = random() * n,
      y = random() * n,
      r = 12 + random() * 30,
      tone = random() < 0.5 ? 74 : 186;
    wrap(x, y, (X, Y) => {
      const g = ctx.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, `rgba(${tone},${tone},${tone},.62)`);
      g.addColorStop(1, "rgba(128,128,128,0)");
      ctx.fillStyle = g;
      ctx.fillRect(X - r, Y - r, 2 * r, 2 * r);
    });
  }
  ctx.lineCap = "round";
  for (let i = 0; i < 7000; i++) {
    const x = random() * n,
      y = random() * n,
      angle = random() * 6.283,
      length = 3 + random() * 7,
      tone = 70 + ((random() * 125) | 0);
    ctx.strokeStyle = `rgb(${(tone * 0.84) | 0},${tone},${(tone * 0.56) | 0})`;
    ctx.lineWidth = 0.9 + random() * 1.1;
    wrap(x, y, (X, Y) => {
      ctx.beginPath();
      ctx.moveTo(X, Y);
      ctx.lineTo(X + Math.cos(angle) * length, Y + Math.sin(angle) * length);
      ctx.stroke();
    });
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  // Heavy anisotropy combs the blades into streaks on slopes seen edge-on.
  tex.anisotropy = 4;
  return tex;
}

// Tileable granules at several scales, like foam scatter on a painted base.
function scatter() {
  const n = 512,
    bytes = new Uint8Array(n * n);
  let seed = 127;
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = seed >>> 24;
  }
  const tex = new T.DataTexture(bytes, n, n, T.RedFormat);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function shadeTerrain(land, trees, base, plaster, occlusion, extent) {
  const c = document.createElement("canvas");
  c.width = extent.x / 2;
  c.height = extent.y / 2;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  const spot = document.createElement("canvas");
  spot.width = spot.height = 64;
  const dc = spot.getContext("2d"),
    g = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,.61)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  dc.fillStyle = g;
  dc.fillRect(0, 0, 64, 64);
  for (const [x, , z, h, r] of trees) {
    const radius = Math.min(0.48 * h, r) * 0.92;
    ctx.globalAlpha = 0.54;
    ctx.drawImage(
      spot,
      (x - base[0] + h * 0.82) / 2 - radius,
      (-z - base[1] + h * 0.54) / 2 - radius,
      radius * 2.15,
      radius * 2,
    );
    ctx.globalAlpha = 1;
    ctx.drawImage(
      spot,
      (x - base[0]) / 2 - radius,
      (-z - base[1]) / 2 - radius,
      radius * 2,
      radius * 2,
    );
  }
  const ao = new T.CanvasTexture(c);
  ao.flipY = false;
  const blades = turf();
  // The same tile doubles as a shallow relief under raking sunlight.
  blades.repeat.set(extent.x / 2.6, extent.y / 2.6);
  land.bumpMap = blades;
  land.bumpScale = 0.02;
  land.onBeforeCompile = (shader) => {
    shader.uniforms.scatter = { value: scatter() };
    shader.uniforms.turf = { value: blades };
    shader.uniforms.extent = { value: extent };
    // Preserve the distant hillside under Petřín and Hradčany.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <fog_fragment>",
      `
      float hill=1.-smoothstep(450.,920.,distance(cameraPosition.xz,vec2(-3730.,-800.)));
      float haze=vFogDepth*fogDensity*mix(1.,.56,hill);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,min(1.-.15*hill,1.-exp(-haze*haze)));
    `,
    );
    shader.uniforms.cityShadow = { value: occlusion };
    shader.uniforms.understory = { value: ao };
    shader.uniforms.grit = { value: plaster };
    shader.fragmentShader =
      "uniform vec2 extent;uniform sampler2D understory,grit,cityShadow,scatter,turf;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
    vec2 p=vMapUv*extent;
    float shade=texture2D(understory,vMapUv).r;
    float city=texture2D(cityShadow,vMapUv).r;
    shade*=1.-city*mix(.56,1.42,smoothstep(55.,136.,length(vViewPosition)));
    float green=smoothstep(.01,.08,diffuseColor.g-diffuseColor.r);
    float broad=texture2D(scatter,p/6700.).r;
    float moss=texture2D(scatter,p/1750.).r;
    float tufts=texture2D(scatter,p/340.).r;
    float flecks=texture2D(scatter,p/94.).r;
    float dry=smoothstep(.27,.75,broad*.46+moss*.28+tufts*.17+flecks*.09);
    vec3 field=mix(vec3(.48,.54,.42),vec3(1.28,.86,.61),dry);
    field*=.61+.28*tufts+.5*flecks;
    float noise=.55*texture2D(grit,p*.32).r+.45*texture2D(grit,p*.037).g+.6*flecks+.4*tufts;
    float water=smoothstep(.12,.22,diffuseColor.b-diffuseColor.r);
    diffuseColor.rgb*=mix(vec3(.94),field,green)*(.6+.42*noise)*shade;
    // Blade-level detail where the camera is close enough to see it. The
    // blades carry their own tint over grass and only grain over paving.
    float near=1.-smoothstep(35.,130.,length(vViewPosition));
    vec3 blade=texture2D(turf,p*.385).rgb*1.984-1.;
    vec3 clump=texture2D(turf,p*.071+vec2(.31,.67)).rgb*1.984-1.;
    vec3 blades=blade*.62+clump*.9;
    diffuseColor.rgb*=1.+blades*green*near+vec3(dot(blades,vec3(.333))*.45*(1.-green)*near);
    if(water>0.){
      float ripples=texture2D(grit,p*vec2(.13,.74)).r;
      float shine=pow(max(0.,sin(p.y*8.+ripples*33.)),10.);
      vec3 river=mix(vec3(.035,.138,.169),vec3(.21,.41,.54),ripples)+shine*.045;
      diffuseColor.rgb=mix(diffuseColor.rgb,river,water);
    }
   `,
      );
  };
}

// A clump of tapered blades, with dry seed heads and shaded bases.
export function grasses(random) {
  const pos = [],
    rgb = [];
  for (let i = 0; i < 32; i++) {
    const angle = i * 2.4,
      r = random() * 0.48,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const x = c * r,
      z = s * r,
      h = (0.4 + random() * 0.8) * (1 - r * 0.55),
      w = 0.028 + random() * 0.033;
    const tip = [x + c * 0.26, h, z + s * 0.26],
      m = [x + c * 0.064, h * 0.6, z + s * 0.064];
    const a = [x - w * s, -0.09, z + w * c],
      b = [x + w * s, -0.09, z - w * c],
      l = [m[0] - w * s * 0.6, m[1], m[2] + w * c * 0.6],
      q = [m[0] + w * s * 0.6, m[1], m[2] - w * c * 0.6];
    pos.push(...a, ...b, ...l, ...b, ...q, ...l, ...l, ...q, ...tip);
    for (const v of [0.27, 0.27, 0.87, 0.27, 0.87, 0.87, 0.87, 0.87, 1.35])
      rgb.push(v, v, v * 0.85);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  return g;
}

// Add small fittings only on broad pitched roof faces. One batch per
// survey tile keeps distant blocks cheap to cull as sections stream in.
const brick = new T.BoxGeometry();
const clay = new T.MeshLambertMaterial();
export function rooftops(scene, g, ground) {
  const vertices = g.attributes.position,
    indices = g.index;
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    centre = a.clone(),
    normal = a.clone();
  const used = new Set(),
    parts = [];
  const dummy = new T.Object3D();
  function piece(x, y, z, w, h, d, color) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    parts.push([dummy.matrix.clone(), new T.Color(color)]);
  }
  for (let i = 0; i < (indices?.count ?? vertices.count); i += 3) {
    const j = indices ? indices.getX(i) : i;
    a.fromBufferAttribute(vertices, j);
    b.fromBufferAttribute(vertices, j + 1);
    c.fromBufferAttribute(vertices, j + 2);
    centre
      .copy(a)
      .add(b)
      .add(c)
      .multiplyScalar(1 / 3);
    normal.crossVectors(b.sub(a), c.sub(a));
    const area = normal.length();
    if (area < 62) continue;
    normal.multiplyScalar(1 / area);
    if (
      Math.abs(normal.y) < 0.64 ||
      Math.abs(normal.y) > 0.96 ||
      centre.y < ground(centre) + 6
    )
      continue;
    if (normal.y < 0) normal.negate();
    const { x, y, z } = centre;
    const key = Math.floor(x / 11) * 65536 + Math.floor(z / 11);
    if (used.has(key)) continue;
    used.add(key);
    const angle = Math.atan2(normal.x, normal.z);
    dummy.rotation.set(0, angle, 0);
    if (key % 3 === 0) {
      dummy.rotateX(Math.acos(normal.y));
      piece(x, y + 0.075, z, 1.42, 0.14, 1.98, 0x514b44);
      piece(x, y + 0.165, z, 1.22, 0.082, 1.75, 0x344c57);
      piece(x, y + 0.225, z, 0.064, 0.06, 1.81, 0xa69b85);
    } else {
      const h = 1.36 + (key & 3) * 0.25;
      piece(
        x,
        y + h / 2 - 0.57,
        z,
        1.18,
        h + 1.14,
        0.67,
        key % 2 ? 0xc2a381 : 0xb26c51,
      );
      piece(x, y + h, z, 1.34, 0.19, 0.85, 0x756963);
      for (const f of [-0.32, 0.32])
        piece(
          x + Math.cos(angle) * f,
          y + h + 0.25,
          z - Math.sin(angle) * f,
          0.32,
          0.35,
          0.32,
          0x6a4838,
        );
    }
  }
  if (!parts.length) return;
  const batch = new T.InstancedMesh(brick, clay, parts.length);
  parts.forEach(([matrix, color], i) => {
    batch.setMatrixAt(i, matrix);
    batch.setColorAt(i, color);
  });
  batch.castShadow = batch.receiveShadow = true;
  scene.add(batch);
}

// Sooty tunnel lining. Each bore supplies a chainage attribute carrying the
// position across its arc and the distance along the line, so the grime
// thickens toward the crown and casting joints fall at regular intervals.
export function lining(color, plaster) {
  const material = new T.MeshLambertMaterial({ color, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grime = { value: plaster };
    shader.vertexShader =
      "attribute vec2 chainage;varying vec2 vLine;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLine=chainage;",
      );
    shader.fragmentShader =
      "uniform sampler2D grime;varying vec2 vLine;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      float crown=sin(vLine.x*3.14159);
      float dirt=texture2D(grime,vec2(vLine.x*61.,vLine.y*.19)).r;
      float streak=texture2D(grime,vec2(vLine.x*9.,vLine.y*.013)).g;
      // Soot gathers on the vault; damp runs down the walls in long streaks.
      diffuseColor.rgb*=(.84+.26*dirt)*(1.-crown*crown*(.46+.22*dirt));
      diffuseColor.rgb*=1.-(1.-crown)*(1.-streak)*.3;
      diffuseColor.rgb*=1.-.42*(1.-smoothstep(0.,.1,abs(fract(vLine.y/8.+.5)-.5)*8.));
      `,
      );
  };
  return material;
}
