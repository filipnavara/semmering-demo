import { coach } from "./railcar.js";
import { night } from "./night.js";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// The Vltava is level here. The city terrain clips this plane to the banks.
export function vltava(scene, grit) {
  const base = Reflector.ReflectorShader;
  const surface = new Reflector(new T.PlaneGeometry(680, 1600), {
    textureWidth: 640,
    textureHeight: 480,
    multisample: 0,
    shader: {
      uniforms: {
        ...base.uniforms,
        grain: { value: null },
        night,
        seconds: { value: 0 },
      },
      vertexShader:
        "varying vec3 world;\n" +
        base.vertexShader.replace(
          "void main() {",
          "void main() {world=(modelMatrix*vec4(position,1.)).xyz;",
        ),
      fragmentShader: `
    varying vec3 world;
    varying vec4 vUv;
    uniform sampler2D tDiffuse,grain;
    uniform float seconds,night;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 p=world.xz;
      vec2 flow=vec2(.011,-.049)*seconds;
      vec2 a=texture2D(grain,p*vec2(.07,.24)+flow).rg-.5;
      vec2 b=texture2D(grain,p*vec2(.21,.56)-flow.yx).gb-.5;
      vec2 ripples=vec2(noise(p*vec2(1.37,3.8)+flow*12.),noise(p.yx*vec2(5.5,1.15)-flow*9.))-.5;
      vec2 slope=a*.26+b*.12+vec2(.10,.19)*ripples;
      vec3 N=normalize(vec3(slope.x,1.,slope.y));
      vec3 V=normalize(cameraPosition-world);
      float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
      vec2 uv=clamp(vUv.xy/vUv.w+slope*vec2(.075,.28),.002,.998);
      vec3 reflection=texture2D(tDiffuse,uv).rgb;
      vec3 water=mix(vec3(.021,.088,.097),vec3(.084,.21,.23),clamp(.42+slope.y*3.,0.,1.));
      vec3 col=mix(water,reflection, .21+.54*fresnel);
      vec3 H=normalize(V+normalize(vec3(-137.,114.,94.)));
      col+=vec3(1.,.79,.52)*pow(max(dot(H,N),0.),510.)*1.38;
      col=mix(col,vec3(.66,.75,.81),smoothstep(80.,820.,distance(world,cameraPosition))*.65);
      if(night>.5)col=mix(vec3(.009,.021,.049),reflection,.35+.6*fresnel)+vec3(.04,.065,.09)*slope.x;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    },
  });
  surface.material.uniforms.night = night;
  surface.material.uniforms.grain.value = grit;
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(-3740, 187.39, -850);
  scene.add(surface);
  return (d, seconds) => {
    surface.visible = d > 2840 && d < 4660;
    surface.material.uniforms.seconds.value = seconds;
  };
}

// Two excursion launches on separate lines through the outer bridge spans.
// Chainage drives motion so pausing and scrubbing preserve the river scene.
export function launches(scene, mesh) {
  const fleet = [1, -1].map((f) => {
    const { box, add, glass, finish } = coach(scene, mesh, 12);
    const trim = f > 0 ? 0x18546c : 0xa73425,
      ivory = 0xfff3d9;
    const outline = new T.Shape();
    outline.moveTo(-2.8, -13);
    outline.lineTo(2.8, -13);
    outline.lineTo(2.8, 8);
    outline.quadraticCurveTo(2.6, 12, 0, 15);
    outline.quadraticCurveTo(-2.6, 12, -2.8, 8);
    outline.closePath();
    for (const [y, depth, color] of [
      [-0.35, 1.35, trim],
      [1, 0.27, ivory],
      [1.27, 0.09, 0xb19068],
    ])
      add(
        new T.ExtrudeGeometry(outline, { depth, bevelEnabled: false }).rotateX(
          Math.PI / 2,
        ),
        0,
        y + depth,
        0,
        color,
      );
    box(0, 2.4, -1, 4.7, 2.1, 19, ivory);
    box(0, 3.54, -1, 5.25, 0.23, 19.7, trim);
    box(0, 4.48, 6, 3.6, 1.75, 3.8, ivory);
    box(0, 4.73, 6, 3.65, 1, 3.85, glass);
    box(0, 5.41, 6, 4, 0.16, 4.1, trim);
    box(0, 4.97, -4, 4.8, 0.14, 10, ivory);
    for (const s of [-1, 1]) {
      for (let z = -9; z < 9; z += 1.55)
        box(s * 2.36, 2.59, z, 0.06, 1.27, 1.39, glass);
      for (let z = -12; z <= 8; z += 2) {
        box(s * 2.65, 1.84, z, 0.06, 1, 0.06, ivory);
        if (z >= -8 && z < 2) box(s * 2.2, 4.25, z, 0.08, 1.5, 0.08, trim);
      }
      box(s * 2.65, 2.34, -2, 0.07, 0.07, 20, ivory);
      for (let z = -8; z < 3; z += 2)
        box(s * 1.4, 3.91, z, 1.25, 0.55, 0.42, 0xba7550);
      // Diverging foam behind the stern.
      for (let i = 0; i < 28; i++) {
        const w = 0.08 + 0.27 * Math.sin(i * 2.3) ** 2;
        box(
          s * (2.85 + i * 0.35),
          0.06,
          -12 - i * 0.94,
          w,
          0.045,
          1.2 - i * 0.025,
          0xd3ddd3,
        );
      }
    }
    box(0, 2.77, -12.7, 0.07, 2.9, 0.07, ivory);
    box(0, 3.83, -13.6, 0.03, 0.6, 1.8, 0xffffff);
    box(0, 3.23, -13.6, 0.03, 0.6, 1.8, 0xc0252c);
    const flag = new T.Shape();
    flag.moveTo(0, -0.6);
    flag.lineTo(0.9, 0);
    flag.lineTo(0, 0.6);
    flag.closePath();
    add(
      new T.ExtrudeGeometry(flag, { depth: 0.05, bevelEnabled: false }).rotateY(
        Math.PI / 2,
      ),
      -0.025,
      3.53,
      -12.7,
      0x17427b,
    );
    const boat = finish();
    boat.rotation.y = f > 0 ? 0 : Math.PI;
    boat.scale.setScalar(f > 0 ? 1 : 0.72);
    return boat;
  });
  return (d) =>
    fleet.forEach((boat, i) => {
      boat.visible = d > 2840 && d < 4660;
      boat.userData.light.value = 1 - night.value;
      const t = T.MathUtils.clamp(d - 3750, -520, 520);
      boat.position.set(
        i ? -3786 : -3659,
        187.39,
        i ? -742 - t * 0.18 : -804 + t * 0.16,
      );
    });
}
