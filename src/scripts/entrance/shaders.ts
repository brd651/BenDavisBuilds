export const vertexShader = /* glsl */`
  attribute float aLeaf;
  varying vec2 vUv;
  varying float vFoldAngle;
  uniform float uCut;
  uniform float uSide;
  uniform float uOpen;
  uniform float uStacked;
  uniform vec2 uPanelSize;
  void main() {
    vUv = uv;
    vec3 p = position;
    float stageY = uStacked > .5 ? (uv.y + 1.0 - uSide) * .5 : uv.y;
    float side = uStacked > .5 ? aLeaf : uSide;
    float span = uStacked > .5 ? .5 : 1.0;
    float outward = side < .5 ? -1.0 : 1.0;
    float distanceFromOuter = side < .5 ? uv.x : 1.0-uv.x;
    distanceFromOuter /= span;
    // The peel begins above the advancing cut, then follows it down the sheet.
    float rowProgress = clamp((uOpen - (1.0-stageY)*.16)/.84,0.0,1.0);
    float peel = rowProgress*rowProgress*(3.0-2.0*rowProgress);
    float front = 1.0 - peel*1.72;
    float radius = .18;
    float lengthOnCurl = max(0.0,distanceFromOuter-front);
    float angle = min(lengthOnCurl/radius,3.14159265);
    float tail = max(0.0,lengthOnCurl-radius*3.14159265);
    float rolled = front + radius*sin(angle) + tail*cos(angle);
    // A continuous cylinder with a returned flap, anchored at the outer edge.
    // z is in world units so the bend retains its proportions on wide screens.
    p.x = outward*.5 - outward*span*mix(distanceFromOuter,rolled,step(.000001,lengthOnCurl)*step(.0001,peel));
    p.z += (radius*(1.0-cos(angle)) + tail*sin(angle))*uPanelSize.x*span;
    p.z -= peel*.07*uPanelSize.x*span;
    vFoldAngle = angle;
    float tip = 1.0-clamp(uCut*2.6,0.0,1.0);
    float edge = pow(distanceFromOuter,8.0);
    p.z += exp(-pow((stageY-tip)*18.0,2.0))*edge*sin(uCut*3.14159)*.012;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
  }
`;
export const fragmentShader = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  varying float vFoldAngle;
  uniform float uStacked;
  uniform sampler2D uPhoto;
  uniform sampler2D uGlyphs;
  uniform vec2 uCover;
  uniform vec2 uPointer;
  uniform vec2 uGrid;
  uniform vec3 uBack;
  uniform vec3 uInk;
  uniform vec3 uPaper;
  uniform vec3 uScarlet;
  uniform vec3 uBrass;
  uniform vec3 uCode;
  uniform float uHover;
  uniform float uSide;
  uniform float uTime;
  uniform float uConvert;
  uniform float uFall;
  uniform float uCut;
  uniform float uOpen;
  uniform float uForeground;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  vec3 photo(vec2 pos) {
    vec2 uv = (pos - 0.5) * uCover * 0.96 + 0.5;
    uv += uPointer * (uForeground > 0.5 ? 1.5 : 0.5);
    return texture2D(uPhoto, clamp(uv, 0.001, 0.999)).rgb;
  }
  void main() {
    vec2 pos = vUv;
    float column = floor(pos.x * uGrid.x);
    float seed = hash(vec2(column, 19.0));
    // Grid cells detach at different speeds/depths, carrying their source-image luminance.
    float drop = uFall * (0.35 + seed * 1.05);
    vec2 source = pos + vec2(0.0, drop);
    float depth = mix(1.0, 0.75 + seed * 0.55, smoothstep(.0,.25,uFall));
    vec2 grid = uGrid * depth;
    vec2 cell = floor(source * grid);
    vec2 glyphUV = fract(source * grid);
    float id = floor(hash(cell + vec2(uSide*37.0, floor(uTime * 3.0))) * 64.0);
    vec2 atlasUV = (vec2(mod(id,8.0),floor(id/8.0)) + glyphUV) / 8.0;
    float glyph = texture2D(uGlyphs, atlasUV).r;
    vec3 image = photo(pos);
    vec3 cellImage = photo((cell + 0.5) / grid);
    float luminance = dot(cellImage, vec3(.2126,.7152,.0722));
    float band = smoothstep(0.02,0.6,pos.y) * (1.0-smoothstep(.8,1.0,pos.y));
    float hoverFragments = step(.935, hash(cell)) * uHover * uSide * band;
    float field = 0.62 * (1.0-pos.x) + .23 * pos.y + hash(floor(pos*vec2(15.0,12.0))) * .15;
    float converted = smoothstep(field-.14,field+.12,uConvert*1.4) * step(.001,uConvert);
    converted = max(converted, hoverFragments * .7);
    vec3 codeColor = mix(cellImage * 1.25, uCode * (.25+luminance*1.5), smoothstep(.1,.7,uConvert));
    float head = pow(fract(source.y*.17 + seed + uTime * .09), 18.0);
    vec3 code = mix(uInk*.25,codeColor*glyph + uPaper*glyph*head*.45,.96);
    image = mix(image,code,converted);
    float shade = .33 + .40 * smoothstep(.10,.5,pos.y) * (1.0-smoothstep(.60,1.0,pos.y));
    image = mix(uInk,image,shade + uHover*.10);
    float warm = (1.0-uSide) * uHover * exp(-length((pos-vec2(.58,.6))*vec2(1.8,2.0))*2.5);
    image += uBrass * warm * .10;
    // Blade light is a brief cut cue, not a persistent red border on the peel.
    float stageY = uStacked > .5 ? (pos.y+1.0-uSide)*.5 : pos.y;
    float edge = uStacked > .5 ? abs(pos.x-.5)*2.0 : (uSide < .5 ? 1.0-pos.x : pos.x);
    float tip = 1.0-clamp(uCut*2.6,0.0,1.0);
    float cutLight = step(.001,uCut)*(1.0-smoothstep(.34,.44,uCut));
    float blade = exp(-edge*300.0)*step(tip,stageY)*cutLight;
    float headGlow = exp(-edge*130.0)*exp(-abs(stageY-tip)*95.0)*cutLight;
    image += uScarlet*blade*.7 + uPaper*headGlow*1.5;
    // Soft directional shading makes the rolled rim and its navy reverse legible.
    float curvature = sin(vFoldAngle);
    if(!gl_FrontFacing) image = uBack + image*.025;
    image *= 1.0-curvature*.28;
    image += uPaper*pow(max(0.0,curvature),8.0)*.075;
    // Foreground is a feathered desk/foliage slice, never a face reconstruction.
    float mask = uSide < .5 ? (1.0-smoothstep(.12,.30,pos.y))*(1.0-smoothstep(.26,.55,pos.x)) : (1.0-smoothstep(.22,.42,pos.y));
    float alpha = uForeground > .5 ? mask * .65 * (1.0-converted) : 1.0;
    float sourceInFrame = 1.0-smoothstep(1.0,1.04,source.y);
    float stream = smoothstep(.02,.15,fract(source.y*.22+seed)) * (1.0-smoothstep(.75,1.0,fract(source.y*.22+seed)));
    alpha *= mix(1.0,sourceInFrame*stream*(1.0-smoothstep(.58,1.0,uFall)),smoothstep(.02,.4,uFall));
    alpha *= 1.0-smoothstep(.88,1.0,uOpen);
    gl_FragColor = vec4(image,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
