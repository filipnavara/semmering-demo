import { night } from "./night.js";
import * as T from "three";

const x = -2486,
  z = -2147;
const angle = Math.atan2(0.66971406, 0.74261906);
const bounds = new T.Box3(
  new T.Vector3(x - 80, 200, z - 80),
  new T.Vector3(x + 80, 290, z + 80),
);

// Remove the city mesh inside the museum footprint, retaining any earlier exclusions.
export function clearMuseum(g) {
  clearFootprint(
    g,
    bounds,
    x,
    z,
    angle,
    (u, v) => Math.abs(u) < 55 && v > -50 && v < 39,
  );
}

function clearFootprint(g, bounds, x, z, angle, inside) {
  if (!g.boundingBox.intersectsBox(bounds)) return;
  const p = g.attributes.position,
    index = g.index;
  const faces = [],
    c = Math.cos(angle),
    s = Math.sin(angle);
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const a = index ? index.getX(i) : i;
    const b = index ? index.getX(i + 1) : i + 1;
    const d = index ? index.getX(i + 2) : i + 2;
    const dx = (p.getX(a) + p.getX(b) + p.getX(d)) / 3 - x;
    const dz = (p.getZ(a) + p.getZ(b) + p.getZ(d)) / 3 - z;
    const u = dx * c - dz * s,
      v = -dx * s - dz * c;
    if (inside(u, v)) continue;
    faces.push(a, b, d);
  }
  g.setIndex(faces);
}

export function placeMuseum(model, scene) {
  model.position.set(x, 214.51, z);
  model.rotation.y = angle;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.material.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.uniforms.scaleToMetres = { value: o.scale.x };
      shader.vertexShader =
        "uniform float scaleToMetres;varying vec3 site;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nsite=position*scaleToMetres;",
        );
      shader.fragmentShader =
        "varying vec3 site;uniform float night;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
 // Warm light on the bays facing the square and a separate wash on the cupola.
 float bay=abs(mod(site.x+3.,6.)-3.);
 float front=smoothstep(12.,30.,-site.z);
 float h=max(0.,site.y-4.);
 float beam=exp(-bay*bay/(1.6+h*.5))*exp(-h*.038);
 float dome=smoothstep(33.,43.,site.y);
 outgoingLight+=night*vec3(1.,.71,.41)*(diffuseColor.rgb*(.18+front*(.34+beam)+.78*dome)+.028*(front+dome));
 #include <opaque_fragment>`,
        );
    };
  });
  scene.add(model);
}

// The survey origin is at the west entrance, with +X along the nave.
const entrance = new T.Vector3(-2057.515, 245.6, -1754.635);
const nave = Math.atan2(3.57, 15.15);
const churchBounds = new T.Box3(
  new T.Vector3(-2070, 230, -1795),
  new T.Vector3(-1995, 310, -1725),
);
export function clearBasilica(g) {
  clearFootprint(
    g,
    churchBounds,
    entrance.x,
    entrance.z,
    nave,
    (u, v) => u > -6 && u < 55 && Math.abs(v) < 21,
  );
}

export function placeBasilica(model, scene) {
  model.position.copy(entrance);
  model.rotation.y = nave;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    o.material.onBeforeCompile = (shader) => {
      shader.uniforms.night = night;
      shader.uniforms.metres = { value: o.scale.x };
      shader.vertexShader =
        "uniform float metres; varying vec3 church;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nchurch=position*metres;",
        );
      shader.fragmentShader =
        "uniform float night; varying vec3 church;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        float west=1.-smoothstep(6.,17.,church.x);
        float tower=exp(-pow(abs(abs(church.z)-8.)/5.,2.));
        float bays=.5+.5*cos(church.x*1.1);
        float wash=mix(.22+.46*bays,.78+.84*tower,west);
        wash*=1.-.73*smoothstep(33.,61.,church.y);
        outgoingLight+=night*vec3(1.,.69,.39)*wash*(diffuseColor.rgb+.023);
        #include <opaque_fragment>`,
        );
    };
  });
  scene.add(model);
}
