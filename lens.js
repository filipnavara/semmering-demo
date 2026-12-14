import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Full-frame lens in front of a linear HDR scene, tone mapped once here
// after the optics. Focus distance comes from real view depth, so the train
// stays sharp as the camera orbits and the hillside falls away.
// Blur follows a thin lens over a 24 mm-high sensor at the given f-number,
// with the focal length set by the camera's field of view. From the ride's
// cameras that leaves everything beyond a few metres sharp; only near
// brackets, wires and foliage soften, as they would on location.
export function lens(renderer, camera) {
  const size = new T.Vector2();
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
  });
  const slice = cutaway(renderer);
  const veil = glare(renderer, frame.texture, frame.type);
  const uniforms = {
    tunnel: { value: slice.texture },
    glow: { value: veil.textures },
    opacityScale: { value: 0 },
    windowSize: { value: new T.Vector2() },
    photo: { value: frame.texture },
    depth: { value: frame.depthTexture },
    planes: { value: new T.Vector2(camera.near, camera.far) },
    focus: { value: 0 },
    iris: { value: 0 },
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
 uniform sampler2D photo,depth,tunnel,glow[2];
 uniform vec2 windowSize,pixel,planes;
 uniform float focus,iris,opacityScale;
 varying vec2 vUv;
 void main(){
 float d=texture2D(depth,vUv).x;
 // Circle of confusion: grows with the gap in inverse depth to the subject.
 float blur=min(.014,iris*abs(mix(1./planes.x,1./planes.y,d)-focus));
 vec3 c=texture2D(photo,vUv).rgb;
 if(blur>.0004){
   // A golden-angle disk avoids directional smearing around highlights.
   vec2 dir=vec2(1.,0.);
   for(int i=1;i<=20;i++){
     dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
     c+=texture2D(photo,vUv+dir*sqrt(float(i)/20.)*blur*pixel).rgb;
   }
   c/=21.;
 }
 // Veiling glare from everything brighter than white.
 c+=(texture2D(glow[0],vUv).rgb+texture2D(glow[1],vUv).rgb)*.3;
 if(windowSize.x>0.){
   vec3 exterior=c;
   vec2 local=(vUv-.5)/windowSize;
   vec2 p=local*vec2(5.,1.);
   float d=length(vec2(max(0.,abs(p.x)-2.),p.y));
   float edge=fwidth(d);
   if(d<.5){
     vec3 inside=texture2D(tunnel,local+.5).rgb;
     inside*=1.-.965*smoothstep(.22,.5,d);
     inside=mix(inside,vec3(.54,.41,.21),.7*smoothstep(.48-edge,.48,d));
     c=mix(c,inside,1.-smoothstep(.48,.5,d));
   }else c*=.36+.64*smoothstep(.50,.59,d);
   c=mix(exterior,c,opacityScale);
 }
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  return (scene, subject, fNumber, section) => {
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x, size.y);
    // Multisampling is the dearest part of this buffer. Four samples suit an
    // ordinary window; a very large one keeps two rather than starve the GPU.
    const samples = size.x * size.y > 2.6e6 ? 2 : 4;
    if (frame.samples !== samples) {
      frame.samples = samples;
      frame.dispose();
    }
    uniforms.pixel.value.set(size.y / size.x, 1);
    const slope = Math.tan(T.MathUtils.degToRad(camera.fov) / 2);
    uniforms.iris.value = 0.006 / (fNumber * slope * slope);
    camera.updateMatrixWorld();
    const range = -subject
      .clone()
      .applyMatrix4(camera.matrixWorldInverse).z;
    // A subject behind the lens, or at the plane of glass, focuses on infinity.
    uniforms.focus.value = range > 0.5 ? 1 / range : 0;
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    veil.draw(size.x, size.y);
    const width = section ? Math.min(0.83, (0.82 * size.y) / size.x) : 0;
    uniforms.windowSize.value.set(width, (width * size.x) / size.y / 5);
    uniforms.opacityScale.value = section?.opacity ?? 0;
    if (section) slice.draw(scene, section);
    renderer.setRenderTarget(null);
    quad.render(renderer);
  };
}

// Veiling glare. Light brighter than white, which the film curve would
// otherwise clip, is blurred at two scales and added back in linear light.
// Lamps, lit windows and sun glints on steel and water then haze over the
// lens instead of stopping at a hard edge.
function glare(renderer, source, type) {
  const quad = new FullScreenQuad(),
    textures = [null, null];
  const options = { type, depthBuffer: false };
  const levels = [0, 1].map(() => [
    new T.WebGLRenderTarget(1, 1, options),
    new T.WebGLRenderTarget(1, 1, options),
  ]);
  textures[0] = levels[0][0].texture;
  textures[1] = levels[1][1].texture;
  const vertex =
    "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
  const pass = (uniforms, fragmentShader) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
  const lift = pass(
      { source: { value: source }, texel: { value: new T.Vector2() } },
      `uniform sampler2D source;uniform vec2 texel;varying vec2 vUv;
 void main(){
   vec3 c=(texture2D(source,vUv+texel*vec2(-1.,-1.)).rgb+texture2D(source,vUv+texel*vec2(1.,-1.)).rgb
     +texture2D(source,vUv+texel*vec2(-1.,1.)).rgb+texture2D(source,vUv+texel*vec2(1.,1.)).rgb)*.25;
   // A soft knee above the brightest sunlit paint.
   gl_FragColor=vec4(c*smoothstep(1.7,3.6,max(max(c.r,c.g),c.b)),1.);
 }`,
    ),
    blur = pass(
      { source: { value: null }, step: { value: new T.Vector2() } },
      `uniform sampler2D source;uniform vec2 step;varying vec2 vUv;
 void main(){
   vec3 c=texture2D(source,vUv).rgb*.227;
   vec2 o=step;
   c+=(texture2D(source,vUv+o).rgb+texture2D(source,vUv-o).rgb)*.1946;o+=step;
   c+=(texture2D(source,vUv+o).rgb+texture2D(source,vUv-o).rgb)*.1216;o+=step;
   c+=(texture2D(source,vUv+o).rgb+texture2D(source,vUv-o).rgb)*.054;o+=step;
   c+=(texture2D(source,vUv+o).rgb+texture2D(source,vUv-o).rgb)*.0162;
   gl_FragColor=vec4(c,1.);
 }`,
    );
  function run(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    quad.render(renderer);
  }
  return {
    textures,
    draw(width, height) {
      const [narrow, wide] = levels;
      for (const [k, pair] of levels.entries())
        for (const target of pair)
          target.setSize(
            Math.max(1, width >> (2 + k)),
            Math.max(1, height >> (2 + k)),
          );
      const smear = (target, x, y) => {
        blur.uniforms.step.value.set(x, y);
        run(blur, target);
      };
      // Narrow: lift the highlights, then blur across and down.
      lift.uniforms.texel.value.set(1 / width, 1 / height);
      run(lift, narrow[0]);
      blur.uniforms.source.value = narrow[0].texture;
      smear(narrow[1], 1 / narrow[0].width, 0);
      blur.uniforms.source.value = narrow[1].texture;
      smear(narrow[0], 0, 1 / narrow[0].height);
      // Wide: start from the narrow blur at half its resolution.
      blur.uniforms.source.value = narrow[0].texture;
      smear(wide[0], 2 / narrow[0].width, 0);
      blur.uniforms.source.value = wide[0].texture;
      smear(wide[1], 0, 2 / wide[0].height);
    },
  };
}

// Live transverse cut through the same scene. Move the orthographic near
// plane to just above the train's roof so the hill and vault are sliced off.
function cutaway(renderer) {
  const camera = new T.OrthographicCamera(-49, 49, 9.8, -9.8, 0.1, 95);
  const texture = new T.WebGLRenderTarget(1000, 200, {
    type: T.HalfFloatType,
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
