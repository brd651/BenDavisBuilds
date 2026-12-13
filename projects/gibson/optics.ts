import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// The same surface measurements are sampled at different scales by the powder
// coat, glass and floor. Red holds fine abrasions, green the brush, blue smudges.
export function finish() {
  const n = 512;
  let seed = 8357;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const ctx = c.getContext("2d")!;
  const image = ctx.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    const grain = 40 * rand();
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4,
        v = rand();
      image.data[i] = 95 + 64 * v;
      image.data[i + 1] = 155 + grain + 45 * v;
      image.data[i + 2] = 118 + 20 * v;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  for (let i = 0; i < 110; i++) {
    const x = rand() * n,
      y = rand() * n,
      r = rand() * 42 + 5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? "#95a4ff58" : "#76690050");
    g.addColorStop(1, "#77828800");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 400; i++) {
    const x = rand() * n,
      y = rand() * n;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand() ** 4 * 85, y + (rand() - 0.48) * 14);
    ctx.lineWidth = rand() * 0.95;
    ctx.strokeStyle = rand() > 0.5 ? "#ffdf9680" : "#00182872";
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(c);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

// A single transparent envelope per column. Reflections are projected onto the
// aisle opposite the viewer and the louvered roof. The rear phosphor image is
// displaced by the viewing angle through the laminated display.
export function lightBox(
  directory: T.Texture,
  surface: T.Texture,
  serial: number,
) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      directory: { value: directory },
      surface: { value: surface },
      tint: { value: new T.Color() },
      flux: { value: 1 },
      indexOffset: { value: serial },
      alarm: { value: 0 },
      detail: { value: 3 },
    },
    vertexShader: `
      varying vec3 point, axis;
      varying vec2 st;
      void main(){
        st=uv;
        axis=mat3(modelMatrix)*normal;
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader: `
      varying vec3 point,axis;
      varying vec2 st;
      uniform float flux,indexOffset,alarm,detail;
      uniform sampler2D directory,surface;
      uniform vec3 tint;
      void main(){
        vec3 eye=point-cameraPosition;
        vec3 v=normalize(eye);
        vec3 n=normalize(axis);
        vec3 r=reflect(v,n);
        float front=clamp(-dot(n,v),.0,1.);
        float F=pow(1.-front,3.);
        vec2 border=min(st,1.-st)*vec2(1.,4.95);
        float edge=min(border.x,border.y);
        vec2 dirt=texture2D(surface,st*vec2(1.,5.)+indexOffset).rb-.5;
        vec2 uv=vec2(st.x,st.y*2.+step(2.,indexOffset)*.29+abs(axis.x)*.08);
        vec2 slope=vec2(dot(v,vec3(n.z,0.,-n.x)),v.y);
        vec3 ink=texture2D(directory,uv).rgb;
        float peak=max(ink.r,max(ink.g,ink.b));
        vec3 lamp=tint*flux;
        float fade=exp(-border.y*4.5);
        float rim=exp(-edge*38.)+.075*exp(-edge*5.);
        vec3 color=ink*mix(vec3(1.8,1.97,2.18),vec3(3.1,.34,.22),alarm)*flux;
        color+=lamp*(.023+.30*fade+.38*rim+.024*st.y);
        // Glass edge catches and the light well below the printed image.
        color+=lamp*1.38*exp(-abs(edge-.012)*440.);
        color+=lamp*.085*exp(-abs(st.x-.32)*3.5);
        if(detail>1.){
          vec3 back=texture2D(directory,uv+.23*slope+vec2(.025,0.)).rgb;
          color+=back*lamp*.105;
          color+=texture2D(directory,uv+.009*slope).rgb*lamp*.28;
          float span=mix(2.98,6.8,abs(n.x));
          vec3 hit=point+r*span/max(.18,front);
          float across=dot(hit,vec3(n.z,0.,-n.x));
          float panel=fract((across+.95)/3.+dirt.y*.03);
          float column=1.-smoothstep(.155,.175,abs(panel-.5));
          float ends=smoothstep(.6,.95,hit.y)*(1.-smoothstep(5.7,5.9,hit.y));
          float gleam=exp(-abs(abs(panel-.5)-.164)*180.);
          color+=lamp*ends*(.13*column+gleam)*(.23+F);
          float ceiling=max(.01,8.-point.y)/max(.01,r.y);
          vec2 roof=point.xz+ceiling*r.xz+dirt.y*.035;
          float strip=abs(fract(roof.y*.25-.25)-.5);
          float lampMask=(1.-smoothstep(.01,.05,strip))*smoothstep(.18,.48,r.y);
          color+=mix(vec3(1.,.64,.35),lamp,alarm)*lampMask*(.15+F)*flux;
          color+=lamp*(dirt.x*.18+dirt.y*.1)*(.18+F);
        }
        float fog=1.-exp(-dot(eye,eye)*.00048);
        color=mix(color,vec3(.021,.037,.061)*flux,fog);
        gl_FragColor=vec4(max(color,vec3(.001)),clamp(.53+.29*front+.14*peak+.29*rim+.3*F,.55,.99));
      }`,
  });
}

export function polishedDeck(surface: T.Texture) {
  const deck = new Reflector(new T.PlaneGeometry(22.85, 33.85), {
    multisample: 0,
    clipBias: 0.004,
    textureWidth: 768,
    textureHeight: 432,
    shader: {
      name: "Annex floor",
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        color: { value: null },
        surface: { value: null },
        power: { value: 1 },
        alarm: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 projection;
        varying vec3 pos;
        void main(){
          pos=(modelMatrix*vec4(position,1.)).xyz;
          projection=textureMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
        }`,
      fragmentShader: `
        varying vec4 projection;
        varying vec3 pos;
        uniform sampler2D tDiffuse,surface;
        uniform float power,alarm;
        void main(){
          vec2 uv=projection.xy/projection.w;
          vec2 coord=(pos.xz+vec2(0.,24.))/vec2(1.275,1.225);
          vec2 local=fract(coord);
          vec2 seam=min(local,1.-local);
          float d=min(seam.x,seam.y);
          vec3 textureA=texture2D(surface,coord*.8).rgb;
          vec3 textureB=texture2D(surface,coord*vec2(.31,.635)).rgb;
          float plate=fract(sin(dot(floor(coord),vec2(41.,91.)))*786.13);
          float graze=1.-normalize(cameraPosition-pos).y;
          vec2 warp=(textureA.rb+textureB.br-1.)*.008+vec2(plate-.5)*.001;
          float blur=.65+abs(textureA.b-.5)*6.+plate*.7;
          vec3 light=textureLod(tDiffuse,uv+warp,blur).rgb;
          light+=textureLod(tDiffuse,uv+warp,blur+2.45).rgb*.74;
          vec3 spill=mix(vec3(.06,.4,.64),vec3(.92,.08,.02),alarm);
          float bank=abs(abs(pos.x)-3.95);
          float falloff=exp(-bank*1.15)*smoothstep(-24.,-20.,pos.z)*(1.-smoothstep(-2.,1.,pos.z));
          vec3 pigment=mix(vec3(.011,.016,.021),vec3(.025,.028,.032),plate)+spill*falloff*.165;
          float grit=textureA.r+textureB.b-.98;
          vec3 color=light*(.12+.32*graze*graze+.05*grit)+pigment*power*(1.+grit);
          float px=max(.0015,fwidth(d));
          color+=vec3(.13)*power*(1.-smoothstep(.0,.002+px,abs(d-.006)))*max(.0,1.-px*28.);
          color*=.32+.68*smoothstep(.0,.004+px,d);
          float bolt=length(seam-.036);
          color=mix(color,vec3(.13,.11,.08)*power,1.-smoothstep(.005,.009+px,bolt));
          gl_FragColor=vec4(color,1.);
        }`,
    },
  });
  const uniforms = (deck.material as T.ShaderMaterial).uniforms;
  uniforms.surface.value = surface;
  const target = deck.getRenderTarget();
  target.texture.generateMipmaps = true;
  target.texture.minFilter = T.LinearMipmapLinearFilter;
  return {
    deck,
    sync(quality: number, alarm: number, failure: number) {
      deck.visible = quality >= 2;
      if (!deck.visible) return;
      const size = quality === 4 ? 1536 : quality === 3 ? 1024 : 640;
      if (target.width !== size) target.setSize(size, (size * 9) / 16);
      uniforms.power.value = 1 - 0.93 * failure;
      uniforms.alarm.value = alarm;
    },
  };
}
