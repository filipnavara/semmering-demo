import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Macro lens focused on the moving model. Use actual view depth so that
// the train stays sharp as the camera orbits and the hillside falls away.
export function miniature(renderer, camera) {
  const size = new T.Vector2();
  const frame = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    samples: 2,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const uniforms = {
    photo: { value: frame.texture },
    depth: { value: frame.depthTexture },
    planes: { value: new T.Vector2(camera.near, camera.far) },
    focus: { value: 1 },
    aperture: { value: 1 },
    pixel: { value: new T.Vector2() },
  };
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
 uniform sampler2D photo,depth;
 uniform vec2 planes,pixel;
 uniform float focus,aperture;
 varying vec2 vUv;
 void main(){
 float d=texture2D(depth,vUv).x;
 float invZ=mix(1./planes.x,1./planes.y,d);
 float error=abs(1.-focus*invZ);
 float blur=aperture*smoothstep(.15,1.24,error);
 vec3 c=texture2D(photo,vUv).rgb;
 if(blur>.00045){
   // A golden-angle disk avoids directional smearing around highlights.
   vec2 dir=vec2(1.,0.);
   for(int i=1;i<=20;i++){
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
     vec2 offset=dir*sqrt(float(i)/20.)*blur*pixel;
     c+=texture2D(photo,vUv+offset).rgb;
   }
   c/=21.;
 }
 vec2 r=vUv-.5;
 c*=1.04-.5*dot(r,r);
 c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,.92);
 c=pow(max(c,vec3(0.)),vec3(1.055))*vec3(1.04,1.,.945)+vec3(.005,.004,.003);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  return (scene, subject, aperture) => {
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x, size.y);
    uniforms.pixel.value.set(size.y / size.x, 1);
    uniforms.aperture.value = aperture;
    camera.updateMatrixWorld();
    uniforms.focus.value = -subject
      .clone()
      .applyMatrix4(camera.matrixWorldInverse).z;
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}
