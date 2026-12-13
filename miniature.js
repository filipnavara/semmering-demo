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
  const slice = cutaway(renderer);
  const uniforms = {
    tunnel: { value: slice.texture },
    opacityScale: { value: 0 },
    windowSize: { value: new T.Vector2() },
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
 uniform sampler2D photo,depth,tunnel;
 uniform vec2 windowSize;
 uniform float opacityScale;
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
 if(windowSize.x>0.){
   vec3 exterior=c;
   vec2 local=(vUv-.5)/windowSize;
   vec2 p=local*vec2(5.,1.);
   float d=length(vec2(max(0.,abs(p.x)-2.),p.y));
   float edge=fwidth(d);
   if(d<.5){
     vec3 inside=texture2D(tunnel,local+.5).rgb;
     inside*=1.-.83*smoothstep(.22,.5,d);
     inside=mix(inside,vec3(.76,.67,.5),.7*smoothstep(.48-edge,.48,d));
     c=mix(c,inside,1.-smoothstep(.48,.5,d));
   }else c*=.64+.36*smoothstep(.50,.59,d);
   c=mix(exterior,c,opacityScale);
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  return (scene, subject, aperture, section) => {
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
    const width = section ? Math.min(0.83, (0.82 * size.y) / size.x) : 0;
    uniforms.windowSize.value.set(width, (width * size.x) / size.y / 5);
    uniforms.opacityScale.value = section?.opacity ?? 0;
    if (section) slice.draw(scene, section);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}

// Live transverse cut through the same scene. Move the orthographic near
// plane to just above the train's roof so the hill and vault are sliced off.
function cutaway(renderer) {
  const camera = new T.OrthographicCamera(-49, 49, 9.8, -9.8, 0.1, 95);
  const texture = new T.WebGLRenderTarget(1000, 200, {
    colorSpace: T.SRGBColorSpace,
    samples: 2,
  });
  const plane = new T.Plane(),
    clip = new T.Vector4();
  function draw(scene, { center, side }) {
    camera.position.copy(center).addScaledVector(side, -39);
    camera.position.y += 42;
    camera.lookAt(center);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    plane
      .set(new T.Vector3(0, -1, 0), center.y + 2.65)
      .applyMatrix4(camera.matrixWorldInverse);
    clip.set(...plane.normal.toArray(), plane.constant);
    const far = new T.Vector4(
      Math.sign(clip.x),
      Math.sign(clip.y),
      1,
      1,
    ).applyMatrix4(camera.projectionMatrixInverse);
    clip.multiplyScalar(2 / clip.dot(far));
    const m = camera.projectionMatrix.elements;
    m[2] = clip.x;
    m[6] = clip.y;
    m[10] = clip.z;
    m[14] = clip.w - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const update = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(texture);
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = update;
  }
  return { draw, texture: texture.texture };
}
