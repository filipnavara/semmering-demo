import { vysehradCrossings, byPassage } from "./vysehrad.js";
import { clearModern, modernLandmarks } from "./modern.js";
import * as zvahov from "./zvahov.js";
import { gradeWilsonova } from "./wilsonova.js";
import { clearBridgeSites } from "./corridor.js";
import gardens from "./courtyards.json";
import { station as buildSmichov } from "./smichov.js";
import { tower, castle } from "./skyline.js";
import { railAudio } from "./sound.js";
import { traffic, sidings } from "./traffic.js";
import { cityElefant, spacing } from "./cityelefant.js";
import { roadLevel, terrain } from "./terrain.js";
import {
  placeMuseum,
  clearMuseum,
  placeBasilica,
  clearBasilica,
} from "./landmarks.js";
import { placeMemorial, clearMemorial } from "./memorial.js";
import {
  flightPlanner,
  trackside,
  spans,
  ridgeTour,
  vinohradyTour,
  waltrovkaTour,
} from "./scenic.js";
import { hillside } from "./hillside.js";
import { northApproach } from "./north.js";
import { night, nightLighting } from "./night.js";
import { zlichov } from "./zlichov.js";
import { omitOperaShell, stateOpera } from "./opera.js";
import { miniature } from "./miniature.js";
import { tramBridges, tramClearance } from "./tram.js";
import { upperViaduct, roadBridges, nusleBridge } from "./crossings.js";
import { streets } from "./streets.js";
import { passengers } from "./passengers.js";
import { vltava, launches } from "./water.js";
import { equipment } from "./equipment.js";
import { buildApproach } from "./approach.js";
import {
  facadeCoordinates,
  cityMaterial,
  rooftops,
  crown,
  grasses,
  shadeTerrain,
} from "./scenery.js";
import { buildRailway, sleeperMaterial } from "./railway.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { railcar } from "./railcar.js";
const $ = (id) => document.getElementById(id),
  V = T.Vector3,
  up = new V(0, 1, 0);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(51, 1, 0.15, 4900);
const renderer = new T.WebGLRenderer({ canvas: $("view"), antialias: false });
const photograph = miniature(renderer, cam);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
function resize() {
  renderer.setPixelRatio(Math.min(1.6, devicePixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
resize();
window.onresize = resize;
scene.fog = new T.FogExp2(0xd9d3c7, 0.00115);
const sun = new T.DirectionalLight(0xffe6c6, 3.35);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -88,
  right: 88,
  top: 88,
  bottom: -88,
  near: 1,
  far: 420,
});
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.045;
sun.shadow.radius = 2.6;
sun.shadow.bias = -0.00015;
const ambient = new T.HemisphereLight(0xf6f1ee, 0xc8ad96, 1.62);
scene.add(sun, sun.target, ambient);
function mesh(geo, mat, parent = scene, shadow = true) {
  const m = new T.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const sky = mesh(
  new T.SphereGeometry(4700, 40, 30),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { night },
    vertexShader:
      "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float night; varying vec3 dir;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){vec3 v=normalize(dir);float h=max(v.y,0.);
 vec3 col=mix(vec3(.78,.745,.68),vec3(.22,.41,.58),smoothstep(0.,.39,pow(h,.70)));
 float sun=max(dot(v,normalize(vec3(-137.,114.,94.))),0.);
 col+=vec3(.66,.4,.21)*pow(sun,12.)+vec3(1.,.91,.73)*(pow(sun,280.)*.84+pow(sun,12000.)*3.);
 vec2 p=v.xz*1.72/(.07+h);
 p+=.28*vec2(noise(p*3.),noise(p*2.3));
 float bank=noise(p)*.47+noise(p*2.15)*.24+noise(p*4.6)*.14+noise(p*9.8)*.08+noise(p*20.)*.045+noise(p*40.)*.025;
 col=mix(col,mix(vec3(.59,.66,.74),vec3(1.,.98,.94),smoothstep(.5,.71,bank)),smoothstep(.49,.65,bank)*.85*smoothstep(.01,.13,h));
 if(night>.5){
   vec3 dusk=mix(vec3(.085,.112,.206),vec3(.004,.012,.048),smoothstep(0.,.52,h));
   vec2 st=v.xz/(1.+h)*365.;
   float stars=step(.994,hash(floor(st)))*(1.-smoothstep(.04,.44,length(fract(st)-.5)));
   float moon=length(v-normalize(vec3(-.69,.34,.64)));
   col=dusk+vec3(.016,.021,.036)*smoothstep(.47,.65,bank)
        +vec3(.75,.85,1.)*(stars*smoothstep(.03,.24,h)+.14*exp(-moon*13.)+.9*(1.-smoothstep(.022,.023,moon)));
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  }),
  scene,
  false,
);
// The single-file build creates a blob only for the current request.
async function asset(name, load) {
  if (!window.embedded) return load("./" + name);
  const url = window.embedded(name);
  try {
    return await load(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
function data(key) {
  return asset(key + ".bin", async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw Error(key + " failed to load: " + r.status);
    return new Response(
      r.body.pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
  });
}
const texture = (name) =>
  asset(name + ".webp", (url) => new T.TextureLoader().loadAsync(url));
const model = (name) =>
  asset(name + ".glb", (url) => new GLTFLoader().loadAsync(url));
const yieldTask = () =>
  globalThis.scheduler?.yield?.() ??
  new Promise((resolve) => setTimeout(resolve, 0));
const initial = [
  data("ride-world"),
  data("ride-heights"),
  data("ride-opening"),
  data("grove"),
  texture("overview"),
  model("semmering-viaduct"),
  ...["facades", "street-trees", "bark", "street-plaster"].map(texture),
  model("figures"),
  texture("occlusion"),
];
let completed = 0;
const [
  world,
  height,
  opening,
  grove,
  map,
  bridge,
  facade,
  leaves,
  bark,
  plaster,
  figures,
  occlusion,
] = await Promise.all(
  initial.map(async (task) => {
    const result = await task;
    $("progressLoad").value = ++completed / initial.length;
    return result;
  }),
).catch((error) => {
  $("load").textContent = "Couldn’t load the railway. Reload to try again.";
  throw error;
});
$("loadingStage").textContent = "Building the railway…";
await yieldTask();
const {
  prefix,
  w,
  h,
  base,
  trees,
  rails,
  sections,
  route,
  north,
  vitkov,
  walks,
  cover,
  street,
  verge,
} = JSON.parse(new TextDecoder().decode(world));
// Keep the original chainage relative to Smíchov for the scenery.
const points = north.concat(route).map((p) => new V(...p)),
  central = north.length * 2,
  smichov = central + prefix,
  end = smichov + 7916;
const stops = [0, central, smichov, smichov + 4570, end];
$("seek").max = end;

function at(s) {
  s += smichov;
  const i = Math.max(0, Math.min(points.length - 2, Math.floor(s / 2)));
  return points[i].clone().lerp(points[i + 1], s / 2 - i);
}
const dir = (s) =>
    at(s + 3)
      .sub(at(s - 3))
      .normalize(),
  side = (s) => new V().crossVectors(dir(s), up).normalize();
function pos(s, x = 0, y = 0) {
  return at(s).addScaledVector(side(s), x).addScaledVector(up, y);
}
const stone = bridge.scene;
stone.position.set(-4938.395, 200, 2360);
stone.rotation.y = 0.029;
stone.traverse((o) => {
  if (!o.isMesh) return;
  // The GLB winds the narrow piers' end faces toward the inside of
  // the masonry. Draw both sides so the arch openings have solid jambs.
  o.material.side = T.DoubleSide;
  o.castShadow = o.receiveShadow = true;
});
scene.add(stone);
const station = new T.Group();
async function addLandmark(name, x, y, z, angle) {
  const { scene: building } = await model(name);
  building.position.set(x, y, z);
  building.rotation.y = angle;
  building.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  scene.add(building);
}
map.flipY = false;
map.colorSpace = T.SRGBColorSpace;
map.anisotropy = 8;
const heights = new Uint16Array(height),
  step = 250 / 62;
for (let i = w + 1; i < heights.length; i++)
  heights[i] += heights[i - 1] + heights[i - w] - heights[i - w - 1];
gradeWilsonova(heights, w, base, step);
let planner = flightPlanner(heights, w, step, base);
const land = new T.MeshLambertMaterial({ map, side: T.DoubleSide });
terrain(heights, w, h, base, step, (g) => mesh(g, land, scene, false));
// Keep the ground above both tunnel systems intact.
for (const roof of [cover, vitkov]) {
  const cols = roof[0].length;
  const g = new T.PlaneGeometry(1, 1, cols - 1, roof.length - 1);
  roof.forEach((row, j) =>
    row.forEach(([x, y, z], i) => {
      const n = j * cols + i;
      g.attributes.position.setXYZ(n, x, y, z);
      g.attributes.uv.setXY(
        n,
        (x - base[0]) / step / (w - 1),
        (-z - base[1]) / step / (h - 1),
      );
    }),
  );
  g.index.array.reverse();
  g.computeVertexNormals();
  mesh(g, land, scene, false);
}
facade.flipY = false;
for (const tex of [facade, bark, leaves]) tex.colorSpace = T.SRGBColorSpace;
plaster.wrapS = plaster.wrapT = T.RepeatWrapping;
const water = vltava(scene, plaster);
const buildings = cityMaterial(facade, plaster);
occlusion.flipY = false;
const extent = new T.Vector2((w - 1) * step, (h - 1) * step);
async function addSection(id, city) {
  let offset = 0,
    start = performance.now();
  for (const [x, y, n] of sections[id]) {
    if (performance.now() - start > 8) {
      await yieldTask();
      start = performance.now();
    }
    const p = new Int16Array(city.slice(offset, offset + n * 18)),
      c = new Uint8Array(city, offset + n * 18, n * 3);
    offset += 21 * n;
    const xyz = new Float32Array(9 * n),
      rgb = new Float32Array(9 * n),
      col = new T.Color();
    for (let i = 0; i < n * 3; i++) {
      const a = i * 3;
      xyz[a] = x + p[a] / 100;
      xyz[a + 1] = 180 + p[a + 1] / 100;
      xyz[a + 2] = -y - p[a + 2] / 100;
      if (i % 3 === 0)
        col.setRGB(
          c[i] / 255,
          c[i + 1] / 255,
          c[i + 2] / 255,
          T.SRGBColorSpace,
        );
      col.toArray(rgb, a);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.BufferAttribute(rgb, 3));
    g.setAttribute(
      "bay",
      new T.BufferAttribute(facadeCoordinates(xyz, elevation), 3),
    );
    planner.buildings(xyz);
    omitOperaShell(g);
    clearMemorial(g);
    clearMuseum(g);
    clearBasilica(g);
    clearBridgeSites(g);
    clearModern(g);
    rooftops(scene, g, elevation);
    mesh(g, buildings);
  }
  await streets(
    city,
    offset,
    mesh,
    plaster,
    occlusion,
    base,
    extent,
    yieldTask,
  );
}
await addSection("opening", opening);
$("loadingStage").textContent = "Preparing the train…";
await yieldTask();
stateOpera(scene);
modernLandmarks(scene);
let seed = 881;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const cube = new T.BoxGeometry(),
  dummy = new T.Object3D();
function batch(geometry, items, material) {
  const m = new T.InstancedMesh(geometry, material, items.length);
  items.forEach(([p, size, color, q], i) => {
    dummy.position.copy(p);
    dummy.scale.set(...size);
    dummy.quaternion.copy(q || new T.Quaternion());
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    m.setColorAt(i, new T.Color(color));
  });
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
}
const groups = new Map();
const identity = new T.Quaternion();
function put(g, p, size, c, q = identity) {
  const key = [g, Math.floor(p.x / 240), Math.floor(p.z / 240)].join();
  if (!groups.has(key)) groups.set(key, [g, []]);
  groups.get(key)[1].push([p, size, c, q]);
}
const extra = new Float32Array(grove);
for (let i = 0; i < extra.length; i += 5) trees.push(extra.subarray(i, i + 5));
// Protect the clearances of all sidings, including the line below each bridge.
const lamps = [];
const bridgeClearance = roadBridges(
  beam,
  mesh,
  lamps,
  roadLevel(heights, w, base, step),
).concat(zlichov(beam, mesh), vysehradCrossings(beam, lamps));
// Keep trees off the exposed tram curve between Wilsonova and the
// railway subway, including the low approach beneath the slip road.
const bolzanova = new T.CatmullRomCurve3(
  [
    [-2090, 199, -2893],
    [-2067, 198, -2891],
    [-2047, 198, -2897],
    [-2029, 198.5, -2910],
    [-2006, 199, -2931],
    [-1987, 199, -2946],
  ].map((p) => new V(...p)),
);
bridgeClearance.push(...bolzanova.getSpacedPoints(40).map((p) => p.toArray()));
const railCells = new Map();
const cellKey = (x, z) => Math.floor(x / 12) * 10000 + Math.floor(z / 12);
for (const line of [...rails, ...tramClearance, bridgeClearance])
  for (const p of line) {
    const key = cellKey(p[0], p[2]);
    if (!railCells.has(key)) railCells.set(key, []);
    railCells.get(key).push(p);
  }
// Keep foliage back from both tracks inside the tunnel lining.
for (let d = 430; d < 1670; d += 2) {
  const p = pos(d - prefix, -3);
  const key = cellKey(p.x, p.z);
  if (!railCells.has(key)) railCells.set(key, []);
  railCells.get(key).push([p.x, p.y, p.z]);
}
for (let d = 3776; d < 5160; d += 3)
  for (const offset of [-6, -2, 2, 10, 14, 18]) {
    const p = pos(d - smichov, offset);
    const key = cellKey(p.x, p.z);
    if (!railCells.has(key)) railCells.set(key, []);
    railCells.get(key).push([p.x, p.y, p.z]);
  }
function onTrack(x, y, z, r) {
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const points = railCells.get(cellKey(x + i * 12, z + j * 12));
      if (
        points?.some(
          ([a, h, b]) =>
            Math.abs(h - y) < 7 &&
            (a - x) ** 2 + (b - z) ** 2 < (2.55 + r) ** 2,
        )
      )
        return true;
    }
  return false;
}
for (const p of hillside(walks, beam, lamps, onTrack)) {
  const key = cellKey(p[0], p[2]);
  if (!railCells.has(key)) railCells.set(key, []);
  railCells.get(key).push(p);
}
for (let i = trees.length - 1; i >= 0; i--) {
  const [x, y, z, H, R] = trees[i];
  if (
    onTrack(
      x,
      Math.min(y, elevation({ x, z })),
      z,
      Math.min(H * 0.4, R) + 1.4,
    ) ||
    onTrack(x, y + H * 0.7, z, R)
  )
    trees.splice(i, 1);
}

shadeTerrain(land, trees, base, plaster, occlusion, extent);
const palette = [
  0x67733c, 0x7d8848, 0x526540, 0x88924e, 0x485635, 0x788345, 0x969650,
];
for (const [x, y, z, H, R] of trees) {
  const r = Math.min(H * 0.46, R);
  const low = Math.min(y, elevation({ x, z }));
  planner.mark(x - r, z - r, x + r, z + r, low + H);
  put(
    "trunk",
    new V(x, low + H * 0.29 - 1, z),
    [r * 0.069, H * 0.58 + 2, r * 0.069],
    0xb0a595,
  );
  put(
    "leaf",
    new V(x, low + H * 0.596, z),
    [r, H * 0.36, r],
    palette[Math.floor(rand() * palette.length)],
    new T.Quaternion().setFromAxisAngle(up, rand() * 6.28),
  );
}
// Raised beds, a linden and paving in the enclosed Prague courtyards.
for (const [x, z, r] of gardens) {
  const y = elevation({ x, z });
  if (!Number.isFinite(y) || onTrack(x, y, z, r)) continue;
  const point = (h) => new V(x, y + h, z);
  put("box", point(-0.19), [1.33 * r, 0.58, 1.33 * r], 0xb8a893);
  put("box", point(0.2), [0.84 * r, 0.34, 0.84 * r], 0x8c7c61);
  put("box", point(0.38), [0.77 * r, 0.08, 0.77 * r], 0x697144);
  put("trunk", point(0.45 * r), [0.17, r, 0.17], 0x89765a);
  put("leaf", point(r), [0.58 * r, 0.65 * r, 0.58 * r], 0x83924d);
  planner.mark(x - r, z - r, x + r, z + r, y + 1.65 * r);
}
function beam(a, b, width, height, color, kind = "box") {
  const v = b.clone().sub(a);
  const q = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().lookAt(b, a, up),
  );
  put(
    kind,
    a.clone().lerp(b, 0.5),
    [width, height, v.length() + 0.018],
    color,
    q,
  );
}
function strip(s, t, x, y, width, height, color) {
  beam(pos(s, x, y), pos(t, x, y), width, height, color);
}
await yieldTask();
const trackLines = rails.map((line) => line.map((p) => new V(...p)));
nusleBridge(beam, trackLines, lamps);
const { headlight } = buildApproach({
  lamps,
  scene,
  station,
  street,
  rails: trackLines,
  prefix,
  at,
  pos,
  beam,
  strip,
  sign,
  mesh,
});
northApproach({
  pos,
  smichov,
  central,
  beam,
  mesh,
  lamps,
  sign,
  onTrack,
  tracks: trackLines,
});
buildRailway(scene, trackLines, beam, rand, points);
zvahov.zvahovBridge(pos, beam, mesh);
for (let s = -120; s < 8040; s += 4) {
  if (s >= zvahov.start && s < zvahov.end) continue;
  const viaduct =
    (s >= 2824 && s < 3008) ||
    (s >= 3512 && s < 3620) ||
    (s >= 5340 && s < 5460);
  if (viaduct) {
    strip(s, s + 4, 0, -0.55, 6.6, 1.12, 0x998777);
    for (const x of [-3.1, 3.1]) {
      strip(s, s + 4, x, 0.12, 0.43, 0.48, 0xbca58a);
      for (const y of [0.64, 1.1]) strip(s, s + 4, x, y, 0.07, 0.08, 0x354748);
      for (const a of [s, s + 2])
        beam(pos(a, x), pos(a, x, 1.1), 0.1, 0.1, 0x39464a);
      if (s >= 5340 && s % 24 === 0)
        beam(pos(s, x * 0.58, -12), pos(s, x * 0.58, -1), 1.2, 1.4, 0xa39883);
    }
  } else {
    strip(s, s + 4, 0, -0.61, 4.8, 1, 0x887863);
    if (s % 80 === 0)
      beam(pos(s, 2.7, -1), pos(s, 2.7, 1), 0.29, 0.28, 0xfff4db);
  }
}
upperViaduct(pos, mesh);
tramBridges(beam, mesh, elevation);
function sign(label, s, x) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 144;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#063c86";
  ctx.fillRect(0, 0, 1024, 144);
  ctx.fillStyle = "white";
  ctx.font = "bold 92px Arial";
  ctx.textAlign = "center";
  ctx.fillText(label, 512, 106);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const board = mesh(
    new T.BoxGeometry(0.14, 0.81, 5.75),
    new T.MeshBasicMaterial({ map: tex }),
  );
  board.position.copy(pos(s, x, 3.54));
  board.lookAt(pos(s + 1, x, 3.54));
  for (const t of [s - 2, s + 2])
    beam(pos(t, x, 0.6), pos(t, x, 3.45), 0.09, 0.09, 0x293d53);
}
for (let d = -98; d <= 110; d += 13)
  for (const x of [-13, 7.15, 25.9])
    lamps.push([pos(d - prefix, x, 8.29), pos(d - prefix, x, 0.96), 9]);
for (const [stop, name] of [
  [0, "Praha-Smíchov"],
  [4570, "Praha-Žvahov"],
  [7916, "Praha-Jinonice"],
]) {
  for (const f of stop === 0 ? [-1] : [1]) {
    const len = stop === 0 ? 112 : 40;
    for (let s = stop - len; s < stop + len; s += 4) {
      strip(s, s + 4, 4 * f, 0.26, 4.4, 1.22, 0xcac0ad);
      strip(s, s + 4, 2.25 * f, 0.88, 0.17, 0.025, 0xffcf48);
      if (s % 20 === 0 || s === stop - len) {
        lamps.push([pos(s, 4 * f, 5.49), pos(s, 4 * f, 0.93), 5]);
        beam(pos(s, 5 * f, 0.8), pos(s, 5 * f, 5.7), 0.18, 0.18, 0x43555a);
        beam(pos(s, 5 * f, 5.64), pos(s, 3 * f, 5.64), 0.25, 0.17, 0xe8e5ce);
      }
    }
    for (const s of [stop - 23, stop + 17]) sign(name, s, 4.6 * f);
  }
}
const lightStation = buildSmichov(scene, pos, beam, lamps);
equipment({ prefix, pos, beam, mesh, onTrack, elevation });
// Island platforms between the widely spaced pairs at the station.
for (const x of [-7.15, -26.35]) {
  for (let s = -68; s < 112; s += 4) {
    strip(s, s + 4, x, 0.23, 10.48, 1.26, 0xb6b0a7);
    strip(s, s + 4, x - 4.81, 0.875, 0.16, 0.03, 0xffcf48);
    if (x < -10) strip(s, s + 4, x + 4.81, 0.875, 0.16, 0.03, 0xffcf48);
  }
}
for (let s = -68; s < 100; s += 12) {
  const x = -26.35;
  lamps.push([pos(s, x + 2, 4.96), pos(s, x + 2, 0.92), 6]);
  beam(pos(s, x, 0.8), pos(s, x, 5.25), 0.26, 0.24, 0x40525c);
  beam(pos(s, x - 4, 5.13), pos(s, x + 4, 5.13), 0.19, 0.25, 0x40525c);
  strip(s, s + 12, x, 5.4, 8.4, 0.28, 0x858f90);
  for (const edge of [x - 4.2, x + 4.2])
    strip(s, s + 12, edge, 5.4, 0.14, 0.32, 0x284c6d);
}
// Platform shelters
for (const f of [-1]) {
  for (let s = 25; s < 106; s += 8) {
    beam(pos(s, f * 4, 0.7), pos(s, f * 4, 5.1), 0.23, 0.23, 0x374957);
    beam(pos(s, f * 2, 4.93), pos(s, f * 6, 4.93), 0.22, 0.19, 0x374957);
    strip(s, s + 8, 4 * f, 5.23, 4.5, 0.4, 0x768388);
    strip(s, s + 8, 1.79 * f, 5.23, 0.11, 0.41, 0x274867);
  }
}
for (const s of [4576, 7904]) {
  strip(s, s + 3, 4, 1.32, 0.56, 0.14, 0x985735);
  strip(s, s + 3, 4.27, 1.57, 0.1, 0.54, 0x985735);
  for (const d of [s + 0.3, s + 2.7])
    beam(pos(d, 4, 0.85), pos(d, 4, 1.31), 0.35, 0.14, 0x3d4748);
}
// Shrubs beside the line
function elevation(v) {
  const x = Math.floor((v.x - base[0]) / step),
    y = Math.floor((-v.z - base[1]) / step);
  return heights[x + y * w] / 100;
}
for (let s = 985; s < 7830; s += 1.4) {
  if (
    (s > 2810 && s < 3010) ||
    (s > 3480 && s < 3680) ||
    (s > zvahov.start - 2 && s < zvahov.end + 2) ||
    Math.abs(s - 4570) < 60 ||
    s > 7300
  )
    continue;
  for (const f of [-1, 1]) {
    const p = pos(s, f * (4 + rand() * 12));
    p.y = elevation(p);
    const r = 0.5 + rand() * 1.45;
    if (Math.abs(p.y - at(s).y) < 5 && !onTrack(p.x, p.y, p.z, r))
      put(
        "leaf",
        p,
        [r * 1.35, r, r],
        palette[Math.floor(rand() * palette.length)],
      );
  }
}
const plant = new T.MeshLambertMaterial({
  map: leaves,
  side: T.DoubleSide,
  alphaTest: 0.39,
  vertexColors: true,
});
for (const [x, y, z] of verge) {
  if (zvahov.inCut(x, z) || byPassage(x, z)) continue;
  const r = rand(),
    h = 0.21 + rand() * 0.52;
  const q = new T.Quaternion().setFromAxisAngle(up, rand() * 6.28);
  if (r < 0.09)
    put(
      "leaf",
      new V(x, y + 0.24, z),
      [1.1, h * 1.35, 1.08],
      palette[Math.floor(rand() * palette.length)],
      q,
    );
  else
    put(
      "grass",
      new V(x, y, z),
      [1.18, h, 1.18],
      r > 0.76 ? 0xb29f58 : r < 0.46 ? 0x667835 : 0x899346,
      q,
    );
}
await yieldTask();
const kits = {
  grass: [
    grasses(rand),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  ],
  sleeper: [cube, sleeperMaterial()],
  box: [cube, new T.MeshLambertMaterial()],
  leaf: [crown(rand), plant],
  trunk: [
    new T.CylinderGeometry(0.56, 1, 1, 6),
    new T.MeshLambertMaterial({ map: bark }),
  ],
};
for (const [type, items] of groups.values())
  batch(kits[type][0], items, kits[type][1]);
passengers(figures, mesh, pos, prefix, rand, groups, smichov);
groups.clear();
// Park a paired regional unit on the adjacent surveyed platform track.
for (const [start, x] of [
  [42 - smichov, 14.55],
  [26, 9.4],
]) {
  for (let i = 0; i < 2; i++) {
    const unit = railcar(scene, mesh, i === 0, true);
    const d = start - 14.23 * i;
    unit.position.copy(pos(d, x, 0.46));
    unit.lookAt(pos(d + 5, x, 0.46));
  }
}
let horizon;
const sail = launches(scene, mesh);
sidings(scene, mesh, trackLines);
const moveTraffic = traffic(scene, mesh, trackLines, stops);
const cars = [railcar(scene, mesh, true), railcar(scene, mesh, false)];
const electric = cityElefant(scene, mesh);
const lightScene = nightLighting(scene, cars, lamps, electric.cars);
const electricCenter = spacing + 6.3;
const legs = {
  S2: "Vysočany → Hlavní nádraží",
  S7: "Hlavní nádraží → Smíchov",
  S65: "Smíchov → Jinonice",
};
let line = "S65";
function train(s, darkness) {
  const suburban = line !== "S65";
  for (const car of cars) car.visible = !suburban;
  for (const car of electric.cars) car.visible = suburban;
  if (suburban) electric.setLine(line);
  const halfBase = suburban ? 9.5 : 4.25;
  (suburban ? electric.cars : cars).forEach((car, i) => {
    // Anchor the nose at the same chainage so Cab stays ahead of both trains.
    const t = s - (suburban ? 6.3 + i * spacing : i * 14.23);
    const rear = at(t - halfBase),
      front = at(t + halfBase);
    car.position.copy(rear).lerp(front, 0.5).y += 0.46;
    car.lookAt(car.position.clone().add(front.sub(rear)));
    if (suburban && i === 2) car.rotateY(Math.PI);
    car.userData.light.value = (1 - night.value) * (1 - darkness);
  });
}
const icon = (d, fill = "none") =>
  `<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
function setNight(enabled) {
  night.value = enabled ? 1 : 0;
  lightStation();
  document.body.classList.toggle("night", enabled);
  const button = $("night");
  button.setAttribute("aria-pressed", String(enabled));
  button.title = enabled ? "Switch to day (N)" : "Switch to night (N)";
  button.innerHTML = icon(
    enabled
      ? "M12 7a5 5 0 1 0 .01 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
      : "M20.7 14.2A9 9 0 0 1 9.8 3.3a9 9 0 1 0 10.9 10.9Z",
  );
  sun.color.setHex(enabled ? 0x9dbfff : 0xffe6c6);
  ambient.color.setHex(enabled ? 0xa9c5ff : 0xf6f1ee);
  ambient.groundColor.setHex(enabled ? 0x54628b : 0xc8ad96);
}
setNight(false);
$("night").onclick = () => setNight(!night.value);
$("reset").innerHTML = icon("M3 11a9 9 0 1 1 2 7M3 4v7h7");
$("full").innerHTML = icon("M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6");
$("info").innerHTML = icon("M12 3a9 9 0 1 0 .01 0M11 11h1v5h1M12 8h.01");
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("info").onclick = () => document.querySelector("dialog").showModal();
$("close").onclick = () => document.querySelector("dialog").close();
let preview = true,
  playing = false,
  distance = 0,
  mode = 0,
  rate = 3,
  hold = 0,
  yaw = 0,
  pitch = 0,
  zoom = 1,
  drag = null;
let audio,
  enabled = false;
function sound() {
  $("sound").setAttribute("aria-pressed", String(enabled));
  $("sound").title = enabled ? "Mute sound (M)" : "Enable sound (M)";
  $("sound").innerHTML = icon(
    "M3 9v6h4l5 4V5L7 9z" +
      (enabled ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "M16 10l5 5m0-5-5 5"),
  );
}
sound();
$("sound").onclick = () => {
  enabled = !enabled;
  sound();
  if (enabled) {
    audio ??= railAudio(stops);
    audio.resume();
  } else audio.silence();
};
let tunnel = false;
const cameras = ["Chase", "Cab", "Aerial", "Scenic", "Trackside"];
function ui() {
  $("play").innerHTML =
    (playing
      ? icon("M7 5h3v14H7zM14 5h3v14h-3z", "currentColor")
      : icon("M6 4l13 8-13 8z", "currentColor")) +
    (preview
      ? "Start ride"
      : playing
        ? "Pause"
        : distance >= end
          ? "Replay"
          : "Play");
  $("camera").innerHTML =
    icon("M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.5 3.5 0 1 0 .01 0") +
    cameras[tunnel && mode === 0 ? 1 : mode];
}
function jump(s) {
  audio?.silence();
  preview = false;
  distance = T.MathUtils.clamp(s, 0, end);
  hold = 0;
  if (distance === end) playing = false;
  ui();
}
function resetLook() {
  yaw = pitch = 0;
  zoom = 1;
}
$("play").onclick = () => {
  if (preview || distance >= end) {
    jump(0);
    resetLook();
  }
  playing = !playing;
  if (!playing) audio?.silence();
  ui();
};
$("reset").onclick = () => {
  playing = false;
  resetLook();
  jump(0);
};
$("speed").onclick = () => {
  rate = { 1: 2, 2: 3, 3: 6, 6: 1 }[rate];
  $("speed").textContent = rate + "×";
};
$("camera").onclick = () => {
  mode = (mode + 1) % cameras.length;
  if (tunnel && mode < 2) mode = mode === 0 ? 1 : 2;
  resetLook();
  preview = false;
  ui();
};
$("seek").oninput = (e) => jump(+e.target.value);
document.querySelectorAll(".station button").forEach((el, i) => {
  el.parentElement.style.left = (stops[i] / end) * 100 + "%";
  el.onclick = () => jump(stops[i]);
});
window.onkeydown = (e) => {
  if (document.querySelector("dialog").open) return;
  if (e.code === "Space") {
    e.preventDefault();
    $("play").click();
  }
  if (e.code === "KeyN" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey)
    $("night").click();
  if (e.code === "KeyT" && !e.repeat && !e.metaKey && !e.ctrlKey) {
    mode = 4;
    preview = false;
    resetLook();
    ui();
  }
  if (e.code === "KeyM" && !e.repeat && !e.metaKey && !e.ctrlKey)
    $("sound").click();
  if (e.code === "KeyC") $("camera").click();
  if (e.key.startsWith("Arrow")) {
    e.preventDefault();
    jump(distance + (["ArrowRight", "ArrowUp"].includes(e.key) ? 100 : -100));
  }
};
const canvas = $("view");
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  yaw -= (e.clientX - drag[0]) * 0.006;
  pitch = T.MathUtils.clamp(pitch + (e.clientY - drag[1]) * 0.004, -0.55, 0.95);
  drag = [e.clientX, e.clientY];
};
canvas.onpointerup = canvas.onpointercancel = () => (drag = null);
canvas.ondblclick = resetLook;
canvas.onwheel = (e) =>
  (zoom = T.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.001), 0.5, 2.3));
const tripod = trackside(pos, smichov, end, planner.height);
let flight = planner.plan(pos, smichov, end);
const lowBridges = [
  [4415, 4460],
  [5380, 5510],
  [5960, 6060],
  [7688, 7704],
  [8698, 8714],
  [10620, 10640],
  [12488, 12548],
];
function frame(s, speed) {
  const d = s + prefix;
  const northDistance = d + central;
  // Chase rides behind the last bogie. Stay in Cab until that camera
  // has cleared the portal, without extending either exterior flyover.
  const exitMargin = mode === 0 ? 85 : 0;
  const vitkovBore = northDistance > 3735 && northDistance < 5182 + exitMargin;
  const inBore = (d > 408 && d < 1695 + exitMargin) || vitkovBore;
  const scenic = !preview && mode === 3;
  const aerial = !preview && mode === 2;
  const trackView = !preview && mode === 4;
  const flyover = inBore && (scenic || aerial || trackView);
  const inside = inBore && !flyover;
  // Follow the same bearing as the open-air shot, rising before each portal.
  const above = (s, start, end) =>
    T.MathUtils.smoothstep(s, start - 170, start + 80) *
    (1 - T.MathUtils.smoothstep(s, end - 80, end + 170));
  const lift = aerial
    ? above(northDistance, 3735, 5182) * 50 + above(d, 408, 1695) * 32
    : 0;
  if (tunnel !== inBore) {
    tunnel = inBore;
    ui();
  }
  const darkness = flyover
    ? 0
    : vitkovBore
      ? T.MathUtils.smoothstep(northDistance, 3780, 3835) *
        (1 - T.MathUtils.smoothstep(northDistance, 5095, 5150))
      : T.MathUtils.smoothstep(d, 465, 516) *
        (1 - T.MathUtils.smoothstep(d, 1580, 1642));
  ambient.intensity = T.MathUtils.lerp(
    night.value ? 0.61 : 1.42,
    0.15,
    darkness,
  );
  sun.intensity = (night.value ? 0.69 : 3.35) * (1 - darkness);
  headlight.position.copy(pos(s + 14, 0, 3.8));
  lightScene(s, pos, darkness);
  headlight.intensity = 49 * darkness + night.value * 18 * (1 - darkness);
  scene.fog.color
    .setHex(night.value ? 0x1d2c50 : 0xd9d3c7)
    .lerp(new T.Color(0x18161b), darkness);
  scene.fog.density = (night.value ? 0.00165 : 0.00115) + 0.006 * darkness;

  train(s, flyover ? 1 : darkness);
  const suburban = line !== "S65";
  const middle = s - (suburban ? electricCenter : 7);
  const chase = s - (suburban ? 60 : 0);
  let target = pos(s - 4, 0, 2.3),
    eye;
  if (preview) {
    target = pos(2915, 0, -2.4);
    eye = target
      .clone()
      .add(new V(41, 15, 62).multiplyScalar(Math.max(1, 0.83 / cam.aspect)));
  } else if (mode === 1 || inside) {
    eye = pos(s + 7, 0, 3.12);
    target = pos(s + 42, 0, 2.4);
  } else if (mode === 2) {
    eye = pos(s - (suburban ? 119 : 83), 59, 107 + lift);
    target = pos(s + (suburban ? -10 : 24), 0, lift);
  } else if (trackView) {
    ({ eye, target } = tripod(northDistance, middle, suburban));
  } else if (mode === 3) {
    ({ eye, target } = flight(middle + 7, cam.aspect));
    if (suburban) eye.lerp(target, -0.94);
    spans(s, pos, cam.aspect, eye, target);
    // Look along the occupied platform beneath the glass train shed.
    if (Math.abs(d) < 245)
      eye.lerp(
        pos(s + 34, 1.3, 7.3),
        1 - T.MathUtils.smoothstep(Math.abs(d), 160, 245),
      );
    // Look down the gap between the island canopies on departure.
    if (northDistance < 200)
      eye.lerp(
        pos(s + 42, -4, 48),
        1 - T.MathUtils.smoothstep(northDistance, 92, 200),
      );
  } else {
    eye = pos(chase - 43, suburban ? 8 : 5.6, suburban ? 15 : 11.3);
    target = suburban ? pos(middle - 16, 0, 1.8) : pos(s - 5, 0, 1.3);
  }
  if (!preview && mode === 0 && !inBore) {
    // Keep Chase under both Pod Plynojemem and the parallel tramway.
    if (northDistance > 2690 && northDistance < 3030)
      eye.lerp(
        pos(chase - 43, 1.8, 6.35),
        T.MathUtils.smoothstep(northDistance, 2690, 2760) *
          (1 - T.MathUtils.smoothstep(northDistance, 2950, 3030)),
      );
    if (northDistance < 330)
      eye.lerp(
        pos(chase - 42, 1.6, 6.42),
        1 - T.MathUtils.smoothstep(northDistance, 212, 330),
      );
    if (d > -250 && d < 295)
      eye.lerp(
        pos(chase - 42, 2.1, 7.35),
        T.MathUtils.smoothstep(d, -250, -115) *
          (1 - T.MathUtils.smoothstep(d, 205, 295)),
      );
    if (d > 1640 && d < 2350)
      eye = pos(
        chase - 43,
        -3.6 + 9.2 * T.MathUtils.smoothstep(d, 2050, 2350),
        11.3,
      );
    // Keep the chase camera and its sightline below each low overpass.
    for (const [start, finish] of lowBridges) {
      if (d < start - 65 || d > finish + 165) continue;
      const under =
        T.MathUtils.smoothstep(d, start - 65, start - 12) *
        (1 - T.MathUtils.smoothstep(d, finish + 100, finish + 165));
      eye.lerp(pos(chase - 35, 1.5, 5.85), under);
    }
    // Rise above the steelwork for a view across the river.
    const fly =
      T.MathUtils.smoothstep(d, 3290, 3600) *
      (1 - T.MathUtils.smoothstep(d, 3910, 4110));
    eye.lerp(pos(chase - 49, 34, 25), fly);
  }
  if (scenic && !inBore) {
    const steps =
      T.MathUtils.smoothstep(northDistance, 3220, 3340) *
      (1 - T.MathUtils.smoothstep(northDistance, 3430, 3540));
    eye.lerp(pos(s + 19, 68, 52), steps);
    // Give the steel trusses room in the frame on the Vltava.
    const river =
      T.MathUtils.smoothstep(d, 3450, 3660) *
      (1 - T.MathUtils.smoothstep(d, 3960, 4120));
    eye.lerp(pos(s - 38, -146, 44), river);
    eye.y += river * (1 - river) * 188;
    target.lerp(pos(s - 25, 0, 6), river);
    const arrival = 1 - T.MathUtils.smoothstep(Math.abs(s), 65, 200);
    eye.lerp(pos(s + 25, 34, 30), arrival);
    target.lerp(pos(s - 8, -14, 4), arrival);
    // Look into the cutting from above the roofs at the Nusle portal.
    if (d >= 1695 && d < 1910)
      eye.lerp(pos(s + 27, 15, 37), 1 - T.MathUtils.smoothstep(d, 1780, 1910));
  }
  // Frame the State Opera and the departing train together above Wilsonova.
  const operaView =
    scenic && !inBore && d <= 408 ? T.MathUtils.smoothstep(d, 155, 275) : 0;
  if (operaView) {
    eye.lerp(
      new V(-2445, 272 + 97 * T.MathUtils.smoothstep(d, 270, 408), -2415),
      operaView,
    );
    target.lerp(new V(-2340, 220, -2327), 0.68 * operaView);
  }
  if (scenic && inBore) {
    eye = pos(s - 28, -118, 151);
    target = pos(s - 7, 0, 30);
  }
  const vinohradyView = scenic ? vinohradyTour(d, eye, target, cam.aspect) : 0;
  const waltrovkaView = scenic ? waltrovkaTour(s, eye, target, cam.aspect) : 0;
  const touring = scenic
    ? Math.max(
        waltrovkaView,
        vinohradyView,
        ridgeTour(northDistance, eye, target),
      )
    : 0;
  const cab = !preview && (mode === 1 || inside);
  const delta = cab ? target.clone().sub(eye) : eye.clone().sub(target);
  const sph = new T.Spherical().setFromVector3(delta);
  sph.theta += yaw;
  sph.phi = T.MathUtils.clamp(sph.phi - pitch, 0.08, cab ? 2.45 : 1.55);
  if (!cab) sph.radius *= zoom;
  delta.setFromSpherical(sph);
  if (cab) target.copy(eye).add(delta);
  else eye.copy(target).add(delta);
  cam.fov = trackView
    ? flyover
      ? 52
      : T.MathUtils.clamp(
          42 +
            13 * (1 / cam.aspect - 0.7) +
            34 * Math.max(0, 1 - target.distanceTo(eye) / 45),
          41,
          89,
        )
    : cab
      ? Math.min(95, 65 * zoom)
      : preview
        ? 41
        : mode === 2
          ? 43
          : 53;
  cam.updateProjectionMatrix();
  cam.position.copy(eye);
  cam.lookAt(target);
  const stationary = trackView && !flyover;
  const listener = stationary ? eye : at(cab ? s + 6 : middle);
  const passing = moveTraffic(northDistance, hold, listener);
  if (enabled && playing) {
    const right = new V(1, 0, 0).applyQuaternion(cam.quaternion);
    const velocity = dir(middle).multiplyScalar(hold > 0 ? 0 : speed);
    const offset = at(middle).sub(listener);
    const range = offset.length();
    offset.normalize();
    if (passing) {
      const relative = passing.position.clone().sub(listener).normalize();
      passing.pan = relative.dot(right);
      if (!stationary) passing.velocity.sub(velocity);
      passing.radial = passing.velocity.dot(relative);
    }
    const steel = above(d, 3460, 3980);
    audio.update({
      distance: northDistance,
      speed,
      hold,
      suburban,
      tunnel: inBore ? 1 : 0,
      bridge: Math.max(steel, above(s, 2840, 2990), above(s, 3500, 3640)),
      cab,
      trackside: stationary,
      range,
      pan: offset.dot(right),
      radial: offset.dot(velocity),
      passing,
    });
  }
  sky.position.copy(eye);
  horizon?.(eye);
  sail(d);
  sun.target.position
    .copy(at(s))
    .lerp(target, Math.max(operaView, vinohradyView, waltrovkaView));
  sun.position.copy(sun.target.position).add(new V(-137, 114, 94));
  water(d, performance.now() / 1000);
  // The cutaway fades as the camera leaves the train for a landmark.
  const capsule = flyover ? 1 - touring : 0;
  const focusOffset =
    mode === 0 && !preview ? (suburban ? 34 : 3) : scenic && suburban ? -26 : 0;
  const subject =
    cab || trackView
      ? target
      : pos(middle - focusOffset, 0, 2.4 + lift).lerp(
          target,
          scenic && inBore ? 1 : touring,
        );
  const aperture = cab
    ? 0
    : operaView
      ? 0.0055 - 0.0049 * operaView
      : preview
        ? 0.008
        : mode === 2
          ? T.MathUtils.lerp(0.009, 0.003, Math.min(1, lift / 32))
          : T.MathUtils.lerp(0.0055, 0.002, scenic && inBore ? 1 : touring);
  photograph(
    scene,
    subject,
    aperture,
    capsule > 0
      ? {
          center: pos(middle, -0.85, 2.8),
          side: side(middle),
          opacity: capsule,
        }
      : null,
  );
}
let previous = performance.now(),
  lastFrame;
function tick(now) {
  const dt = Math.min(0.25, (now - previous) / 1000);
  previous = now;
  const speed = Math.min(
    16.7,
    Math.sqrt(
      4 + 1.15 * Math.min(...stops.map((stop) => Math.abs(distance - stop))),
    ),
  );
  if (playing) {
    if (hold > 0) hold -= dt;
    else {
      const next = distance + speed * dt * rate;
      const arrival = stops.find(
        (stop) => stop > distance && stop <= next && stop < end,
      );
      if (arrival !== undefined) {
        distance = arrival;
        hold = 2.5;
      } else if (next >= end) jump(end);
      else distance = next;
    }
  }
  // On a through ride change services halfway through each station dwell.
  // Seeking straight to a platform selects its departing service immediately.
  const transfer = hold > 0 && (distance === central || distance === smichov);
  const arriving = transfer && hold > 1.25;
  line =
    preview || distance > smichov || (distance === smichov && !arriving)
      ? "S65"
      : distance > central || (distance === central && !arriving)
        ? "S7"
        : "S2";
  if (!preview && $("service").textContent !== line) {
    $("service").textContent = line;
    $("rideTitle").textContent = legs[line];
    document.title = line + " · " + legs[line] + " · Prague Semmering";
  }
  if (transfer && distance === smichov && playing) {
    const opacity =
      1 - T.MathUtils.smoothstep(Math.abs(hold - 1.25), 0.11, 0.55);
    canvas.style.filter = opacity ? `brightness(${1 - opacity})` : "";
  } else if (canvas.style.filter) canvas.style.filter = "";
  const key = [
    line,
    transfer,
    hold,
    playing,
    enabled,
    night.value,
    preview,
    distance,
    mode,
    yaw,
    pitch,
    zoom,
    innerWidth,
    innerHeight,
  ].join();
  if (key === lastFrame) {
    requestAnimationFrame(tick);
    return;
  }
  lastFrame = key;
  const local = distance - smichov;
  const fromCentral = distance - central;
  $("place").textContent = preview
    ? "Hlubočepy viaduct"
    : distance < 490
      ? "Praha-Vysočany"
      : distance < 2070
        ? "Libeň"
        : distance < 3735
          ? "Nové spojení"
          : distance < 5182
            ? "Vítkov tunnel"
            : distance < 5730
              ? "Nové spojení · Žižkov"
              : fromCentral < 480
                ? "Praha hlavní nádraží"
                : fromCentral < 1632
                  ? "Vinohrady tunnel"
                  : fromCentral < 2450
                    ? "Nusle"
                    : fromCentral < 3400
                      ? "Vyšehrad"
                      : fromCentral < 4020
                        ? "Vltava · Vyšehrad bridge"
                        : local < -180
                          ? "Smíchov"
                          : local < 135
                            ? "Praha-Smíchov"
                            : local < 2720
                              ? "Smíchov"
                              : local < 3140
                                ? "Lower viaduct"
                                : local < 3450
                                  ? "Hlubočepy"
                                  : local < 3710
                                    ? "Upper viaduct"
                                    : local < 4750
                                      ? "Praha-Žvahov"
                                      : local < 6200
                                        ? "Dívčí hrady"
                                        : "Praha-Jinonice";
  if (transfer)
    $("place").textContent +=
      distance === central ? " · S2 → S7" : " · S7 → S65";
  if (!preview && mode === 3 && fromCentral >= 365 && fromCentral < 435)
    $("place").textContent = "Nová budova Národního muzea";
  if (!preview && mode === 3 && local >= 7320 && local < 7850)
    $("place").textContent = "Waltrovka";
  if (!preview && mode === 3 && fromCentral >= 435 && fromCentral <= 690)
    $("place").textContent = "Národní muzeum";
  if (!preview && mode === 3 && fromCentral >= 880 && fromCentral <= 1200)
    $("place").textContent = "Bazilika svaté Ludmily";
  $("stats").textContent = preview
    ? (end / 1000).toFixed(2) + " km  ·  5 stations"
    : (distance / 1000).toFixed(2) +
      " km  ·  " +
      Math.round(at(local).y) +
      " m ASL";
  $("seek").value = distance;
  $("progress").style.width = (distance / end) * 100 + "%";
  frame(preview ? 2918 : local, speed);
  requestAnimationFrame(tick);
}
// Fetch two items at a time. Re-evaluate the priority after each item so
// scrubbing or jumping to a station also moves the download window.
async function streamScenery() {
  const pending = Object.keys(sections)
    .filter((id) => id !== "opening")
    .map((id) => ({
      at: +id * 2000 + 1000,
      load: async () => {
        await addSection(id, await data("ride-" + id));
        flight = planner.plan(pos, smichov, end);
      },
    }));
  pending.push(
    {
      at: 5400,
      load: async () => tower(scene, (await model("zizkov")).scene, true),
    },
    {
      at: 9750,
      load: async () => {
        const [m, l] = await Promise.all([
          model("hradcany-horizon"),
          texture("hradcany-lights"),
        ]);
        horizon = castle(scene, m.scene, l);
      },
    },
    {
      at: 9900,
      load: async () =>
        tower(scene, (await model("petrin-tower")).scene, false),
    },
    {
      at: 3800,
      load: () =>
        addLandmark(
          "zizkov-portal",
          -873.2,
          186.41,
          -3423.9,
          Math.atan2(33.215, 94.32),
        ),
    },
    {
      at: 4800,
      load: async () => placeMemorial((await model("vitkov")).scene, scene),
    },
    {
      at: 5200,
      load: () =>
        addLandmark(
          "karlin-church",
          -1265.51,
          186.6,
          -3554.42,
          T.MathUtils.degToRad(-161.1),
        ),
    },
    {
      at: central,
      load: async () => {
        const hall = (await model("fantova")).scene;
        hall.traverse((o) => {
          if (o.isMesh) o.castShadow = o.receiveShadow = true;
        });
        station.add(hall);
      },
    },
    {
      at: central + 520,
      load: async () =>
        placeMuseum((await model("national-museum")).scene, scene),
    },
    {
      at: central + 1020,
      load: async () => placeBasilica((await model("ludmila")).scene, scene),
    },
    {
      at: 9200,
      load: () =>
        addLandmark(
          "vysehrad",
          -3440.04,
          227,
          -532.125,
          Math.atan2(-0.9, 15.69),
        ),
    },
    {
      at: null,
      load: async () => {
        const detail = await texture("map");
        detail.flipY = false;
        detail.colorSpace = T.SRGBColorSpace;
        detail.anisotropy = 8;
        land.map = detail;
        map.dispose();
      },
    },
  );
  let failed = false;
  const total = pending.length;
  let done = 0;
  async function worker() {
    while (pending.length) {
      const priority = (item) =>
        item.at === null ? 1100 : Math.abs(item.at - distance);
      pending.sort((a, b) => priority(a) - priority(b));
      const item = pending.shift();
      try {
        await item.load();
        lastFrame = null;
      } catch (error) {
        console.error(error);
        failed = true;
      }
      $("detail").textContent = `Loading scenery · ${++done}/${total}`;
      await yieldTask();
    }
  }
  await Promise.all([worker(), worker()]);
  planner = null;
  $("detail").textContent = failed
    ? "Some scenery failed to load. Reload to retry."
    : "";
  $("detail").hidden = !failed;
}
$("load").hidden = true;
$("poster").remove();
document.querySelector("footer").hidden = false;
ui();
requestAnimationFrame(tick);

requestAnimationFrame(() => requestAnimationFrame(streamScenery));
