import { night } from "./night.js";
import * as T from "three";

const angle = T.MathUtils.degToRad(13.81759),
  x = -1178.53917,
  z = -3197.26961;
export function placeMemorial(model, scene) {
  model.position.set(x, 262, z);
  model.rotation.y = angle;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    // Simulate warm uplights along the colonnade and on the bronze rider.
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
 float h=max(0.,site.y);
 float bay=abs(mod(site.x-3.,6.)-3.);
 float wash=exp(-h*.065)*smoothstep(0.,2.,h)*exp(-bay*bay/(2.+h*.55));
 float front=1.-smoothstep(10.,35.,site.x);
 outgoingLight+=night*vec3(1.,.68,.37)*(diffuseColor.rgb*(wash*.85+.22*front)+.063*front);
 #include <opaque_fragment>`,
        );
    };
  });
  scene.add(model);
}

// Remove the original CityGML shell under the replacement hall and tribune.
export function clearMemorial(g) {
  const p = g.attributes.position;
  if (
    !g.boundingBox.intersectsBox(
      new T.Box3(
        new T.Vector3(-1200, 251, -3260),
        new T.Vector3(-1030, 310, -3170),
      ),
    )
  )
    return;
  const faces = [];
  for (let i = 0; i < p.count; i += 3) {
    const a = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3 - x;
    const b = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 - z;
    const u = a * Math.cos(angle) - b * Math.sin(angle),
      v = a * Math.sin(angle) + b * Math.cos(angle);
    if (u < -11 || u > 134 || Math.abs(v) > 16) faces.push(i, i + 1, i + 2);
  }
  g.setIndex(faces);
}
