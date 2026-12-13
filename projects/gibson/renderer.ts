import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { Options, State } from "./model.ts";
import { Director } from "./director.ts";
import { createHall } from "./hall.ts";
import { videoWall } from "./wall.ts";

// Light is accumulated in linear space. Depth taps give a small contact shadow
// at silhouettes. Out-of-focus highlights scatter into neighboring samples.
const grade = new T.ShaderMaterial({
  depthWrite: false,
  depthTest: false,
  uniforms: {
    picture: { value: null },
    depth: { value: null },
    px: { value: new T.Vector2() },
    clock: { value: 0 },
    fade: { value: 0 },
    detail: { value: 0 },
    focus: { value: 8 },
    motion: { value: 0 },
    steady: { value: false },
  },
  vertexShader: `varying vec2 p;void main(){ p=uv;gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `
  varying vec2 p;
  uniform sampler2D picture,depth;
  uniform vec2 px;
  uniform float clock,fade,detail,focus,motion;
  uniform bool steady;
  float rangeAt(vec2 uv){return .055/(1.-texture2D(depth,uv).r*.99938889);}
  float noise(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711,.005837))));}
  void main(){
    vec2 d=p-.5;
    float rim=dot(d,d);
    vec3 c=texture2D(picture,p).rgb;
    if(detail>1.){
      float z=rangeAt(p);
      float coc=detail>2.?smoothstep(.42,1.45,abs(z-focus)/max(1.,z)):0.;
      vec3 blur=vec3(0.);
      float occ=0.;
      vec2 a=vec2(.707,.707);
      for(int i=0;i<8;i++){
        a=mat2(-.737,-.676,.676,-.737)*a;
        float k=(float(i)+1.)/8.;
        vec2 offset=a*px;
        if(detail>2.){
          float dz=z-rangeAt(p+offset*(1.+k*8.));
          occ+=smoothstep(.01,.09,dz)*(1.-smoothstep(.12,1.,dz));
          blur+=texture2D(picture,p+offset*(1.+3.*coc)+motion*d*.016*k).rgb;
        }
      }
      if(detail>2.) c=mix(c,blur/8.,min(.75,coc*.35+motion*.55))*(1.-occ*.024);
      vec3 haze=textureLod(picture,p,3.).rgb*.19+textureLod(picture,p,5.).rgb*.34;
      c+=haze*smoothstep(.012,.19,max(haze.r,max(haze.g,haze.b)));
      if(detail>3.&&!steady)c.r=mix(c.r,texture2D(picture,p+d*rim*.004).r,.19);
    }
    c=pow(max(c,vec3(0.)),vec3(1.18))*vec3(1.07,1.09,1.21);
    c=c*(1.+c*.15)/(.84+c*.47);
    c*=1.-.86*rim;
    c+=vec3(.0008,.001,.003);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    if(!steady)gl_FragColor.rgb+=(noise(gl_FragCoord.xy+mod(clock,120.))-.5)*.024;
    gl_FragColor.rgb*=1.-fade;
  }`,
});
export function renderer(canvas: HTMLCanvasElement) {
  const gl = new T.WebGLRenderer({
    canvas,
    powerPreference: "high-performance",
    alpha: false,
  });
  const floating = gl.extensions.has("EXT_color_buffer_float");
  const target = new T.WebGLRenderTarget(1, 1, {
    type: floating ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
  });
  target.texture.generateMipmaps = true;
  target.texture.minFilter = T.LinearMipmapLinearFilter;
  const screen = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new T.PlaneGeometry(2, 2);
  screen.add(new T.Mesh(quad, grade));
  const u = grade.uniforms;
  u.picture.value = target.texture;
  u.depth.value = target.depthTexture;
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(gl);
  const env = pmrem.fromScene(room, 0.035);
  room.dispose();
  pmrem.dispose();
  const hall = createHall();
  hall.scene.environment = env.texture;
  hall.scene.environmentIntensity = 0.35;
  const director = new Director(hall);
  const wall = videoWall(hall.scene);
  const cam = director.camera;
  director.camera.position.set(0, 2, 4);
  const cast = new T.Raycaster();
  let factor = 1,
    elapsed = 0,
    frames = 0,
    lastQ = -1;
  const pick = (x: number, y: number): number => {
    cast.setFromCamera(
      new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2),
      cam,
    );
    const hit = cast
      .intersectObjects(director.world.scene.children, true)
      .find((h) => h.object.userData.bankId != null);
    return hit?.object.userData.bankId ?? -1;
  };
  function draw(s: State, t: number, o: Options, focus: number, dt: number) {
    if (o.quality !== lastQ) {
      lastQ = o.quality;
      factor = 1;
      frames = elapsed = 0;
    }
    if (dt > 0 && dt <= 1.5) {
      elapsed += dt;
      frames++;
    }
    if (frames >= 12 && elapsed > 1.8) {
      const fps = frames / elapsed;
      if (fps < 39)
        factor = Math.max(o.quality === 4 ? 0.78 : 0.58, factor * 0.84);
      else if (fps > 56) factor = Math.min(1, factor * 1.06);
      frames = elapsed = 0;
    }
    const scale =
      Math.min(
        devicePixelRatio,
        [1, 1, 1.2, 1.65, 2.5][lastQ],
        Math.sqrt(
          ([1, 1, 2.1, 4.1, 8.3][lastQ] * 1e6) / (innerWidth * innerHeight),
        ),
      ) * factor;
    const w = Math.max(1, Math.floor(innerWidth * scale)),
      h = Math.max(1, Math.floor(innerHeight * scale));
    if (target.width !== w || target.height !== h) {
      gl.setSize(w, h, false);
      target.setSize(w, h);
      u.px.value.set(1 / w, 1 / h);
    }
    cam.aspect = innerWidth / innerHeight;
    const lens = cam.fov;
    // Keep a complete monitor in portrait view, including the operator prompts.
    if (cam.aspect < 1.38 && s.mode !== "explore") {
      cam.fov = Math.min(
        118,
        T.MathUtils.radToDeg(
          2 *
            Math.atan(
              (Math.tan(T.MathUtils.degToRad(lens * 0.5)) * 1.38) / cam.aspect,
            ),
        ),
      );
    }
    cam.updateProjectionMatrix();
    cam.fov = lens;
    const world = director.world;
    world.update(s, t, o, cam, focus);
    wall.update(s, t, o, focus);
    target.texture.generateMipmaps = o.quality >= 2;
    target.texture.minFilter =
      o.quality >= 2 ? T.LinearMipmapLinearFilter : T.LinearFilter;
    gl.setRenderTarget(target);
    gl.render(world.scene, cam);
    u.detail.value = o.quality;
    u.clock.value = t;
    u.fade.value = director.fade;
    u.steady.value = o.steady;
    u.focus.value =
      cam.position.z < -15
        ? 7
        : cam.position.z < -4 && cam.position.z > -6.5
          ? 1.4
          : 4;
    u.motion.value = o.reduced ? 0 : director.motion;
    gl.setRenderTarget(null);
    gl.render(screen, ortho);
  }
  const dispose = () => {
    const materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    for (const world of [hall])
      world?.scene.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.Line ||
          obj instanceof T.Points
        ) {
          obj.geometry.dispose();
          if (obj instanceof T.InstancedMesh) obj.dispose();
          for (const m of [obj.material].flat()) materials.add(m);
        }
      });
    for (const m of materials) {
      for (const val of Object.values(m))
        if (val instanceof T.Texture) textures.add(val);
      m.dispose();
    }
    for (const texture of textures) texture.dispose();
    hall.scene.userData.cleanup();
    env.dispose();
    target.dispose();
    quad.dispose();
    grade.dispose();
    gl.dispose();
  };
  return {
    director,
    draw,
    pick,
    dispose,
    prewarm: () => gl.compileAsync(hall.scene, cam),
  };
}
