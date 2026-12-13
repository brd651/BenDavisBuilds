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
    eye: { value: new T.Matrix4() },
    plane: { value: new T.Vector2() },
    emergency: { value: 0 },
    power: { value: 1 },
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
  uniform vec2 px,plane;
  uniform mat4 eye;
  uniform float emergency,power;
  uniform float clock,fade,detail,focus,motion;
  uniform bool steady;
  float rangeAt(vec2 uv){return .055/(1.-texture2D(depth,uv).r*.99938889);}
  float noise(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711,.005837))));}
  // Reconstruct view space from the depth attachment. A spiral kernel
  // distinguishes neighbouring surfaces from coplanar samples on sloping metal.
  vec3 viewPoint(vec2 uv){
    return vec3((uv*2.-1.)*plane,-1.)*rangeAt(uv);
  }
  float occlusion(vec3 pos){
    vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
    float occ=0.;
    float size=clamp(.32/(-pos.z*plane.y*px.y),5.,40.);
    vec2 a=vec2(.707,.707);
    for(int i=0;i<12;i++){
      a=mat2(-.737,-.676,.676,-.737)*a;
      vec2 k=px*a*(1.5+size*float(i)/12.);
      vec3 delta=viewPoint(p+k)-pos;
      float len=max(.0001,length(delta));
      occ+=max(0.,dot(n,delta)/len-.105)*(1.-smoothstep(.012,.58,len));
    }
    return max(.29,1.-occ*.198);
  }
  // Analytically integrate soft pools of suspended haze up to the first
  // surface. The fittings spaced along the aisle are the light sources.
  float shaft(vec3 start,vec3 ray,vec3 source,vec3 scale){
    vec3 x=(start-source)*scale;
    vec3 v=ray*scale;
    float a=clamp(-dot(x,v)/dot(v,v),0.,1.);
    x+=v*a;
    return exp(-dot(x,x))*smoothstep(.0,.15,a);
  }
  vec3 scattering(vec3 pos){
    vec3 ray=mat3(eye)*pos,origin=eye[3].xyz;
    vec3 warm=vec3(1.,.34,.088);
    vec3 cool=vec3(.24,.64,1.);
    vec3 light=vec3(0.);
    for(int i=0;i<3;i++){
      vec3 center=vec3(0.,6.11,-1.-5.2*float(i));
      light+=warm*(.16*shaft(origin,ray,center,vec3(.73,2.3,1.35))
          +.052*shaft(origin,ray,center-vec3(.0,.67,.0),vec3(.57,.84,.51)));
      float z=1.-8.*float(i+1);
      light+=cool*.047*(shaft(origin,ray,vec3(1.93,5.98,z),vec3(1.05,.69,.63))+
        shaft(origin,ray,vec3(-1.93,5.98,z),vec3(1.05,.69,.63)));
    }
    return power*mix(light,vec3(light.r+light.b,.08*light.g,.028*light.b),emergency);
  }
  void main(){
    vec2 d=p-.5;
    float rim=dot(d,d);
    vec3 c=texture2D(picture,p).rgb;
    if(detail>1.){
      vec3 pos=viewPoint(p);
      float z=-pos.z;
      if(detail>2.){
        float ao=occlusion(pos);
        float coc=smoothstep(.37,1.8,abs(z-focus)/max(1.,z));
        vec3 blur=vec3(0.);
        vec2 a=vec2(.707,.707);
        for(int i=0;i<8;i++){
          a=mat2(-.737,-.676,.676,-.737)*a;
          float k=(float(i)+1.)/8.;
          blur+=textureLod(picture,p+a*px*(.76+2.7*coc)+motion*d*.016*k,0.).rgb;
        }
        c=mix(c,blur/8.,min(.8,.125+coc*.44+motion*.48));
        c*=mix(ao,1.,smoothstep(.07,.84,max(c.b,c.r)));
        c+=scattering(pos);
      }
      vec3 tight=textureLod(picture,p,2.).rgb;
      vec3 haze=textureLod(picture,p,4.).rgb*.19+textureLod(picture,p,6.).rgb*.245;
      c+=haze*smoothstep(.018,.22,max(haze.r,max(haze.g,haze.b)));
      c+=max(vec3(0.),tight-.42)*.17;
      if(detail>3.&&!steady)c.r=mix(c.r,texture2D(picture,p+d*rim*.003).r,.16);
    }
    // Compress each highlight into the shoulder, preserving saturation in
    // backlit glass. Fine grain is added after the display transfer.
    c=pow(max(c,vec3(0.)),vec3(1.16))*vec3(1.28,1.18,1.26);
    c=c*(1.+c*.076)/(.88+c*.66);
    c*=1.-.92*rim;
    c+=vec3(.00043,.00074,.00138);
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
  // RGBA16F sample counts can differ from the hardware maximum.
  const context = gl.getContext() as WebGL2RenderingContext;
  const multisample =
    floating &&
    [context.RGBA16F, context.DEPTH_COMPONENT24].every((format) =>
      context
        .getInternalformatParameter(
          context.RENDERBUFFER,
          format,
          context.SAMPLES,
        )
        ?.includes(4),
    );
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
  const hall = createHall(floating);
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
    if (!hit) return -1;
    const data = hit.object.userData;
    return data.owners?.[hit.faceIndex ?? -1] ?? data.bankId;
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
        Math.max(devicePixelRatio, lastQ === 4 ? 1.35 : 1),
        [1, 1, 1.2, 1.65, 2.5][lastQ],
        Math.sqrt(
          ([1, 1, 2.1, 4.1, 8.3][lastQ] * 1e6) / (innerWidth * innerHeight),
        ),
      ) * factor;
    const w = Math.max(1, Math.floor(innerWidth * scale)),
      h = Math.max(1, Math.floor(innerHeight * scale));
    // Resolve geometry coverage in the offscreen buffer before grading.
    const samples =
      lastQ >= 3 && multisample && w * h < 3150000 && factor > 0.83 ? 4 : 0;
    if (target.samples !== samples) {
      target.dispose();
      target.samples = samples;
    }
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
    u.eye.value.copy(cam.matrixWorld);
    u.plane.value.set(
      1 / cam.projectionMatrix.elements[0],
      1 / cam.projectionMatrix.elements[5],
    );
    u.power.value = 1 - T.MathUtils.smoothstep(s.time, 330, 354);
    u.emergency.value = T.MathUtils.smoothstep(s.time, 240, 300);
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
    prewarm: async () => {
      if (gl.extensions.has("KHR_parallel_shader_compile"))
        await gl.compileAsync(hall.scene, cam);
      else gl.compile(hall.scene, cam);
    },
  };
}
