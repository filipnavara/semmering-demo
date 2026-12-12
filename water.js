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
