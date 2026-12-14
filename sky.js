import * as T from "three";
import { night } from "./night.js";

// Direction toward the sun. The baked ground shadows in occlusion.webp and
// the tree shadows painted by bake.py project along this vector.
export const sunward = new T.Vector3(-137, 114, 94).normalize();

// Haze at the horizon, in linear radiance, by day and by night. The dome and
// the fog share these so distant ground dissolves into the sky instead of
// into a flat tint.
export const haze = [
  new T.Color().setRGB(0.78, 0.85, 0.96),
  new T.Color().setRGB(0.022, 0.032, 0.07),
];
const zenith = [
  new T.Color().setRGB(0.09, 0.25, 0.68),
  new T.Color().setRGB(0.004, 0.009, 0.03),
];

// Sky in linear radiance: Rayleigh blue overhead, a Mie glow toward the low
// sun, and cumulus lit from the same direction. Cloud tops are the brightest
// things in the scene short of the sun itself, so they carry the highlights.
export function skyDome() {
  const uniforms = {
    night,
    sunward: { value: sunward },
    zenith: { value: zenith[0] },
    horizon: { value: haze[0] },
  };
  const dome = new T.Mesh(
    new T.SphereGeometry(4700, 40, 30),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float night; uniform vec3 sunward,zenith,horizon; varying vec3 dir;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){vec3 v=normalize(dir);float h=max(v.y,0.);
 float sun=max(dot(v,normalize(sunward)),0.);
 vec3 col=mix(horizon,zenith,smoothstep(0.,.46,pow(h,.6)));
 // Air ahead of the sun is brighter and warmer than the rest of the sky.
 col+=vec3(.62,.4,.17)*(pow(sun,8.)*.5+pow(sun,1.5)*.06);
 vec2 p=v.xz*1.72/(.07+h);
 p+=.28*vec2(noise(p*3.),noise(p*2.3));
 float bank=noise(p)*.47+noise(p*2.15)*.24+noise(p*4.6)*.14+noise(p*9.8)*.08+noise(p*20.)*.045+noise(p*40.)*.025;
 float dense=smoothstep(.5,.71,bank);
 vec3 cloud=mix(vec3(.5,.56,.68),vec3(2.1,2.04,1.94),dense);
 // Thin edges toward the sun take direct light on their far side.
 cloud+=vec3(1.,.7,.4)*pow(sun,10.)*(1.-dense)*1.7;
 col=mix(col,cloud,smoothstep(.49,.65,bank)*.88*smoothstep(.01,.13,h));
 col+=vec3(1.,.93,.8)*(pow(sun,12000.)*60.+pow(sun,300.)*.7+pow(sun,16.)*.16);
 if(night>.5){
   vec3 dusk=mix(vec3(.2,.26,.44),vec3(.012,.035,.14),smoothstep(0.,.52,h));
   vec2 st=v.xz/(1.+h)*365.;
   float stars=step(.994,hash(floor(st)))*(1.-smoothstep(.04,.44,length(fract(st)-.5)));
   float moon=length(v-normalize(vec3(-.69,.34,.64)));
   col=dusk+vec3(.05,.064,.1)*smoothstep(.47,.65,bank)
        +vec3(2.2,2.5,3.)*(stars*smoothstep(.03,.24,h)+.3*exp(-moon*13.)+2.6*(1.-smoothstep(.022,.023,moon)));
 }
 gl_FragColor=vec4(col,1.);
 }`,
    }),
  );
  dome.castShadow = false;
  dome.receiveShadow = false;
  return {
    dome,
    setNight(enabled) {
      uniforms.zenith.value = zenith[enabled ? 1 : 0];
      uniforms.horizon.value = haze[enabled ? 1 : 0];
    },
  };
}

// Filter the dome once for each lighting state. Glossy surfaces then reflect
// the sky and take its colour as ambient light without a texture on disk.
export function environment(renderer, dome, setSky) {
  const stage = new T.Scene();
  // The dome is shrunk inside the cube camera's frustum; a lit ground plane
  // closes the lower hemisphere so reflections from below stay warm and dim.
  const shell = new T.Mesh(dome.geometry, dome.material);
  shell.scale.setScalar(60 / 4700);
  const ground = new T.Mesh(
    new T.CircleGeometry(60, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial(),
  );
  stage.add(shell, ground);
  const pmrem = new T.PMREMGenerator(renderer);
  const groundTone = [
    [0.27, 0.28, 0.19],
    [0.004, 0.006, 0.012],
  ];
  const state = night.value;
  const maps = [false, true].map((dark) => {
    night.value = dark ? 1 : 0;
    setSky(dark);
    ground.material.color.setRGB(...groundTone[dark ? 1 : 0]);
    return pmrem.fromScene(stage, 0, 0.1, 500).texture;
  });
  night.value = state;
  setSky(state > 0.5);
  pmrem.dispose();
  return maps;
}
