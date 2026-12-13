import * as T from "three";
import { night } from "./night.js";

// Keep the distant towers legible through the stronger street-level haze.
export function tower(scene, root, tv) {
  root.position.set(
    ...(tv ? [-1034.97, 253.71, -2378.72] : [-5046.19, 323.84, -2655.99]),
  );
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.dark = night;
      shader.vertexShader =
        "varying vec3 towerPos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ntowerPos=(modelMatrix*vec4(position,1.)).xyz;",
        );
      shader.fragmentShader =
        "uniform float dark; varying vec3 towerPos;\n" +
        shader.fragmentShader.replace(
          "#include <fog_fragment>",
          `
      vec3 lamp=vec3(1.,.71,.38);
      if(towerPos.x>-2000.) {
        lamp=towerPos.x<-1038.?vec3(.11,.29,1.):towerPos.x>-1032.?vec3(1.,.095,.06):vec3(.84,.9,1.);
        lamp*=.38+.6*smoothstep(275.,354.,towerPos.y);
      }
      gl_FragColor.rgb+=dark*lamp*.48;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(200.,4200.,vFogDepth)*.94);
      `,
        );
    };
  });
  scene.add(root);
}

export function castle(scene, root, lights) {
  lights.colorSpace = T.SRGBColorSpace;
  lights.flipY = false;
  root.position.set(-4657.17, 180, -3463.52);
  root.rotation.y = -0.00087;
  scene.add(root);
  const views = root.children
    .filter((v) => v.isMesh)
    .sort((a, b) => a.userData.bearing - b.userData.bearing);
  for (const v of views) {
    const material = new T.MeshBasicMaterial({
      map: v.material.map,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    });
    material.forceSinglePass = true;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.dark = night;
      shader.uniforms.flood = { value: lights };
      shader.fragmentShader =
        "uniform float dark;uniform sampler2D flood;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb*1.35,diffuseColor.rgb*.09+texture2D(flood,vMapUv).rgb*1.6,dark);`,
        );
    };
    v.material = material;
  }
  // Blend neighboring survey views as the observer moves along the river.
  return (eye) => {
    const angle = T.MathUtils.euclideanModulo(
      ((Math.atan2(eye.x - root.position.x, root.position.z - eye.z) +
        root.rotation.y) *
        180) /
        Math.PI,
      360,
    );
    const i = views.findLastIndex((v) => v.userData.bearing <= angle);
    const a = views[i],
      b = views[(i + 1) % views.length];
    const blend = T.MathUtils.smoothstep(
      (angle - a.userData.bearing) /
        ((b.userData.bearing || 360) - a.userData.bearing),
      0.38,
      0.62,
    );
    const strength =
      0.8 *
      (1 - T.MathUtils.smoothstep(eye.distanceTo(root.position), 3000, 4070));
    for (const v of views) {
      v.material.opacity =
        v === a
          ? (strength * (1 - blend)) / (1 - strength * blend)
          : v === b
            ? strength * blend
            : 0;
      v.visible = v.material.opacity > 0.002;
      v.renderOrder = v === a ? -20 : -19;
    }
  };
}
