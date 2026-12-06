import {
  WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, ShaderMaterial,
  Mesh, TextureLoader, CanvasTexture, Vector2, Color, SRGBColorSpace,
  LinearFilter, MeshBasicMaterial, DoubleSide,
} from 'three';
import { entranceSettings as settings } from './settings';
import { vertexShader, fragmentShader } from './shaders';
import tokens from '../../../built_signal_v1/design/built-signal.tokens.json';

type Panel = { background: Mesh<PlaneGeometry, ShaderMaterial>; foreground: Mesh<PlaneGeometry, ShaderMaterial> };
export type EntranceKind = 'leadership' | 'building';

function glyphAtlas() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Glyph atlas unavailable');
  ctx.fillStyle = 'black'; ctx.fillRect(0,0,256,256);
  ctx.fillStyle = 'white'; ctx.font = '24px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const glyphs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ{}[]<>/\\:=+-*?#@%&()!;._|~^$ab';
  for (let i=0;i<64;i++) ctx.fillText(glyphs[i % glyphs.length]!, (i%8)*32+16,Math.floor(i/8)*32+16);
  const atlas = new CanvasTexture(canvas); atlas.minFilter = LinearFilter; atlas.magFilter = LinearFilter;
  return atlas;
}

export async function createEntranceScene(host: HTMLElement, images: [string,string]) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000,0);
  const gl=renderer.getContext();
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const device=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):'';
  const software=/swiftshader|llvmpipe|software|softpipe/i.test(device);
  renderer.domElement.setAttribute('aria-hidden','true');
  host.append(renderer.domElement);
  const scene = new Scene(); const camera = new PerspectiveCamera(35,1,.1,20);
  camera.position.z = 1/Math.tan(35*Math.PI/360);
  const geometry = new PlaneGeometry(1,1,24,36);
  const atlas = glyphAtlas();
  const loader = new TextureLoader();
  const loaded: import('three').Texture[] = [];
  try {
    const results = await Promise.allSettled(images.map(async url => { const texture=await loader.loadAsync(url); loaded[images.indexOf(url)]=texture; texture.colorSpace=SRGBColorSpace; return texture; }));
    if (results.some(result=>result.status==='rejected')) throw new Error('Entrance texture unavailable');
  } catch(error) { loaded.forEach(texture=>texture.dispose()); atlas.dispose(); geometry.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); throw error; }
  // Use exact canonical board colors for the cinematic surface in either document theme.
  const palette = tokens.referenceSwatches;
  const colors = { ink: new Color(palette.navy), paper: new Color(palette.ivory), scarlet: new Color(tokens.dark.scarlet), brass: new Color(palette.brass), code: new Color('#A2D9B9') };
  const panels: Panel[] = images.map((_,i)=>{
    const make = (foreground: boolean) => {
      const material = new ShaderMaterial({ vertexShader, fragmentShader, transparent:true, depthWrite:false, side:DoubleSide, uniforms:{
        uPhoto:{value:loaded[i]},uGlyphs:{value:atlas},uCover:{value:new Vector2(1,1)},uPointer:{value:new Vector2()},uGrid:{value:new Vector2(60,60)},
        uInk:{value:colors.ink},uPaper:{value:colors.paper},uScarlet:{value:colors.scarlet},uBrass:{value:colors.brass},uCode:{value:colors.code},
        uHover:{value:0},uSide:{value:i},uTime:{value:0},uConvert:{value:0},uFall:{value:0},uCut:{value:0},uOpen:{value:0},uForeground:{value:foreground?1:0},
      }});
      const mesh=new Mesh(geometry,material); mesh.renderOrder=foreground?2:0;scene.add(mesh);return mesh;
    };
    return {background:make(false),foreground:make(true)};
  });
  const seam = new Mesh(new PlaneGeometry(.0013,2),new MeshBasicMaterial({color:colors.scarlet,transparent:true,opacity:.65,depthWrite:false}));
  seam.position.z=.018; seam.renderOrder=3;scene.add(seam);
  let width=1,height=1,mobile=false,disposed=false,hover=0,split=.5,px=0,py=0;
  let target=0, pointerX=0,pointerY=0,kind:EntranceKind|undefined,progress=0,motion=true;
  function resize() {
    const rect=host.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);mobile=width<=700;
    const limit=software?settings.softwarePixels:mobile?settings.mobilePixels:settings.maxPixels;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,settings.maxPixelRatio,Math.sqrt(limit/(width*height))));
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();
  }
  resize();
  function render(time:number,delta:number) {
    if(disposed)return false;
    const damp=1-Math.exp(-settings.damping*Math.min(delta,.05));
    hover+=(target-hover)*damp;
    split+=((mobile || !motion ? .5 : .5+hover*(settings.hoverSplit-.5))-split)*damp;
    px+=((motion?pointerX:0)-px)*damp; py+=((motion?pointerY:0)-py)*damp;
    const cut=kind==='leadership'?progress:0;
    const opening=Math.pow(Math.max(0,(cut-.34)/.66),1.5);
    for(let i=0;i<panels.length;i++) {
      const panel=panels[i]!;
      const active=i===0?Math.max(0,hover):Math.max(0,-hover);
      const fraction=i===0?split:1-split;
      const w=mobile?2*camera.aspect:2*camera.aspect*fraction;
      const h=mobile?1:2;
      const cx=mobile?0:(i===0?-camera.aspect+w/2:camera.aspect-w/2);
      const cy=mobile?(i===0?.5:-.5):0;
      const photoAspect=793/992; const panelAspect=w/h;
      for(const mesh of [panel.background,panel.foreground]) {
        mesh.scale.set(w,h,1);
        mesh.position.set(cx+(i===0?-1:1)*opening*camera.aspect*1.5,cy,mesh===panel.foreground?.008:0);
        mesh.rotation.y=(i===0?-1:1)*opening*.7;
        mesh.position.z-=opening*.35;
        const u=mesh.material.uniforms;
        (u.uCover!.value as Vector2).set(Math.min(1,panelAspect/photoAspect),Math.min(1,photoAspect/panelAspect));
        (u.uPointer!.value as Vector2).set(px*settings.parallax,py*settings.parallax);
        (u.uGrid!.value as Vector2).set(Math.max(12,(mobile?width:width*fraction)/settings.glyphPixels),Math.max(12,(mobile?height/2:height)/settings.glyphPixels));
        u.uHover!.value=motion?active:0;u.uTime!.value=time;
        u.uCut!.value=cut;u.uOpen!.value=opening;
        u.uConvert!.value=kind==='building'?Math.min(1,progress*2.3):0;
        u.uFall!.value=kind==='building'?Math.max(0,(progress-.38)/.62):0;
      }
    }
    seam.scale.set(mobile?width/height*1500:1,mobile?.0007:1,1);
    seam.position.x=mobile?0:2*camera.aspect*(split-.5);
    seam.material.opacity=kind?(kind==='building'?0:(1-opening)*.75):.5+Math.abs(hover)*.3;
    renderer.render(scene,camera);
    return Math.abs(target-hover)>.002 || Math.abs(px-(motion?pointerX:0))>.002 || Math.abs(py-(motion?pointerY:0))>.002 || (motion && target<0) || !!kind;
  }
  let shaderFailure=false;
  renderer.debug.onShaderError=()=>{shaderFailure=true;};
  render(0,.016);
  if(shaderFailure){dispose();throw new Error('Entrance shader compilation failed');}
  function dispose() {
    if(disposed)return;disposed=true;
    for(const panel of panels)for(const mesh of [panel.background,panel.foreground])mesh.material.dispose();
    loaded.forEach(texture=>texture.dispose());atlas.dispose();geometry.dispose();seam.geometry.dispose();seam.material.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
  }
  return {
    render,resize,dispose,
    hover(value:number){target=value;},
    pointer(x:number,y:number){pointerX=x;pointerY=y;},
    motion(enabled:boolean){motion=enabled;if(!motion){target=hover=px=py=pointerX=pointerY=0;split=.5;}},
    transition(selected:EntranceKind,value:number){kind=selected;progress=value;target=0;pointerX=pointerY=0;},
  };
}
