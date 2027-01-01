// How a frame is drawn: mirror picture for the lacquered board, soft contact shadows (AO), glow, then the colour grade.
// quality 2 = everything, 1 = no mirror, 0 = straight to the screen (slow devices)
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function createFrame(R, scene, cam, quality) {
  let q = quality, W = 0, H = 0; const quad = new FullScreenQuad();
  const half = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o });
  const small = R.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : {}; // half the size, half the work
  const main = half({ ...small, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })), mirror = half({ samples: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .5, 1.05);
  // one broken pixel (an object scaled to nothing) would spread through the blur and black out the whole picture
  const SAFE = 'vec4 safe(vec4 c){return any(isnan(c))||any(isinf(c))?vec4(0.,0.,0.,1.):min(c,vec4(60.));}\n', hp = bloom.materialHighPassFilter; if (!hp.fragmentShader.includes('texture2D( tDiffuse, vUv )')) console.warn('bloom shader changed'); hp.fragmentShader = hp.fragmentShader.replace('void main', SAFE + 'void main').replace('texture2D( tDiffuse, vUv )', 'safe(texture2D( src, vUv ))').replace('void main', 'uniform sampler2D src;\nvoid main'); hp.uniforms.src = { value: main.texture };
  const sink = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); // the pass wants to add the glow to the big picture itself; that costs more than all the rest of it, so it goes here and the last step adds it

  const aoMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { d: { value: main.depthTexture }, P: { value: new THREE.Matrix4() }, I: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } }, vertexShader: VERT, fragmentShader: `
    varying vec2 u;uniform highp sampler2D d;uniform mat4 P,I;uniform vec2 px;
    vec3 at(vec2 c){vec4 p=I*vec4(vec3(c,texture2D(d,c).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){float z=texture2D(d,u).r;if(z>.99999){gl_FragColor=vec4(1.);return;}
      vec3 p=at(u),r=at(u+vec2(px.x,0.)),l=at(u-vec2(px.x,0.)),t=at(u+vec2(0.,px.y)),b=at(u-vec2(0.,px.y));
      vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b,n=normalize(cross(dx,dy));
      float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;
      const float RAD=.62;float s=RAD*P[1][1]/-p.z*.5;
      for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,w=a+float(i)*2.39996;vec2 c=u+vec2(cos(w)*px.x/px.y,sin(w))*s*sqrt(k);
        vec3 v=at(c)-p;float e=dot(v,v);o+=max(0.,dot(v,n)-.012-.0016*-p.z)/(e+.02)*max(0.,1.-e/(RAD*RAD));}
      gl_FragColor=vec4(vec3(pow(clamp(1.-o*.17,0.,1.),1.25)),1.);}` });
  const blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: main.depthTexture }, I: aoMat.uniforms.I, px: aoMat.uniforms.px }, vertexShader: VERT, fragmentShader: `
    varying vec2 u;uniform sampler2D t;uniform highp sampler2D d;uniform mat4 I;uniform vec2 px;
    float at(vec2 c){vec4 p=I*vec4(vec3(c,texture2D(d,c).r)*2.-1.,1.);return p.z/p.w;}
    void main(){float z=at(u),s=0.,w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){vec2 c=u+vec2(float(i),float(j))*px;float k=exp(-abs(at(c)-z)*5.);s+=texture2D(t,c).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}` });
  const last = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: main.texture }, a: { value: ao[1].texture }, g: { value: bloom.renderTargetsHorizontal[0].texture }, e: { value: .92 }, soft: { value: 0 } }, vertexShader: VERT, fragmentShader: `
    varying vec2 u;uniform sampler2D t,a,g;uniform float e,soft;${SAFE}
    void main(){vec3 x=(safe(texture2D(t,u)).rgb+safe(texture2D(g,u)).rgb)*mix(vec3(.16,.09,.08),vec3(1.),mix(texture2D(a,u).r,1.,soft))*e;
      x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);x=clamp(mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.12),0.,1.);
      gl_FragColor=vec4(x,1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}` });

  // motion blur while the table turns: every pixel is smeared along the circle it moves on, found from its depth
  const smear = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: main.texture }, d: { value: main.depthTexture }, P: { value: new THREE.Matrix4() }, I: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, arc: { value: 0 } }, vertexShader: VERT, fragmentShader: `
    varying vec2 u;uniform sampler2D t;uniform highp sampler2D d;uniform mat4 P,I;uniform vec3 eye;uniform float arc;${SAFE}
    void main(){float z=texture2D(d,u).r;vec4 q=I*vec4(vec3(u,z)*2.-1.,1.);vec3 p=q.xyz/q.w;if(z>.99999)p=eye+normalize(p-eye)*max(length(eye)-3.,8.);
      float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);float w=0.;
      for(int i=0;i<24;i++){float a=arc*((float(i)+j)/24.-.5),c=cos(a),n=sin(a);vec4 k=P*vec4(p.x*c+p.z*n,p.y,p.z*c-p.x*n,1.);if(k.w<.1)continue;vec2 v=clamp(k.xy/k.w*.5+.5,.002,.998);s+=safe(texture2D(t,v)).rgb;w+=1.;}
      gl_FragColor=vec4(s/max(w,1.),1.);}` });
  let extra = null, spin = 0, pivot = null; /* the blur of a fast turn goes round the middle of the board, or round this point */ const moved = new THREE.Matrix4();

  // the mirror: the room seen from below the board, clipped at the board
  const eye = new THREE.PerspectiveCamera(), texM = new THREE.Matrix4(), flip = new THREE.Matrix4().makeScale(1, -1, 1), clip = new THREE.Plane(), v4 = new THREE.Vector4(), k4 = new THREE.Vector4(); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, uniforms: { t: { value: mirror.texture }, m: { value: texM } }, vertexShader: 'uniform mat4 m;varying vec4 c;varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;c=m*vec4(w,1.);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `
    uniform sampler2D t;varying vec4 c;varying vec3 w;${SAFE}
    void main(){vec2 p=c.xy/c.w;vec3 s=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*2.4;s+=min(safe(textureLod(t,p+vec2(cos(a),sin(a))*.0034*sqrt(float(i)),1.4)).rgb,vec3(3.));}s/=8.;
      float f=pow(1.-max(0.,normalize(cameraPosition-w).y),3.);vec2 g=abs(fract(w.xz)-.5);float e=1.-smoothstep(.46,.492,max(g.x,g.y));gl_FragColor=vec4(s*(.10+.62*f)*e,1.);}` }));
  glass.position.y = .0025; glass.renderOrder = .5; scene.add(glass);
  function reflect() {
    eye.matrixWorld.copy(flip).multiply(cam.matrixWorld).multiply(flip); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.projectionMatrix.copy(cam.projectionMatrix); const e = eye.projectionMatrix.elements; e[9] *= -1;
    texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    clip.set(new THREE.Vector3(0, 1, 0), -.004).applyMatrix4(eye.matrixWorldInverse); v4.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant);
    k4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(k4)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    glass.visible = false; R.setRenderTarget(mirror); R.clear(); R.render(scene, eye); glass.visible = true;
  }
  const pass = (m, to) => { quad.material = m; R.setRenderTarget(to); quad.render(R); };
  function size(w, h) { W = Math.round(w); H = Math.round(h); if (!q) return; main.setSize(W, H); for (const a of ao) a.setSize(W >> 1, H >> 1); mirror.setSize(W >> 1, H >> 1); bloom.setSize(W >> 1, H >> 1); aoMat.uniforms.px.value.set(2 / W, 2 / H); }
  function draw() {
    glass.visible = q > 1; if (!q) { R.setRenderTarget(null); R.render(scene, cam); return; }
    if (q > 1 && cam.layers.isEnabled(0)) reflect();
    R.setRenderTarget(main); R.clear(); R.render(scene, cam); const info = [R.info.render.calls, R.info.render.triangles];
    aoMat.uniforms.P.value.copy(cam.projectionMatrix); aoMat.uniforms.I.value.copy(cam.projectionMatrixInverse); pass(aoMat, ao[0]); blur.uniforms.t.value = ao[0].texture; pass(blur, ao[1]);
    bloom.render(R, null, sink, 0, false); const blurred = Math.abs(spin) > .004; if (blurred) {
      extra ||= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); if (extra.width !== W || extra.height !== H) extra.setSize(W, H);
      const m = smear.uniforms; m.P.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); m.I.value.copy(m.P.value).invert(); m.eye.value.copy(cam.position); m.arc.value = spin; if (pivot) { m.P.value.multiply(moved.makeTranslation(pivot)); m.I.value.premultiply(moved.makeTranslation(-pivot.x, -pivot.y, -pivot.z)); m.eye.value.sub(pivot); } pass(smear, extra);
    }
    last.uniforms.t.value = blurred ? extra.texture : main.texture; last.uniforms.soft.value = Math.min(1, Math.abs(spin) * 5); pass(last, null); draw.info = info;
  }
  return { draw, size, mirror, glass, set spin(v) { spin = v; }, set pivot(v) { pivot = v; }, get quality() { return q; }, set quality(v) { q = v; if (W) size(W, H); } };
}
