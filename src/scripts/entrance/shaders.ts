export const vertexShader = /* glsl */`
  varying vec2 vUv;
  uniform float uCut;
  uniform float uSide;
  uniform float uOpen;
  void main() {
    vUv = uv;
    vec3 p = position;
    // A narrow pressure wave follows the blade; the photographs stay rigid at rest.
    float tip = 1.0 - clamp(uCut * 1.55, 0.0, 1.0);
    float local = exp(-pow((uv.y - tip) * 16.0, 2.0));
    float edge = pow(uSide < 0.5 ? uv.x : 1.0-uv.x, 8.0);
    p.z += local * edge * sin(uCut * 3.14159) * 0.035;
    p.z -= uOpen * pow(abs(uv.x - 0.5) * 2.0, 2.0) * 0.1;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
export const fragmentShader = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uPhoto;
  uniform sampler2D uGlyphs;
  uniform vec2 uCover;
  uniform vec2 uPointer;
  uniform vec2 uGrid;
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
    // Ivory blade head and restrained scarlet trailing edge, confined to seam.
    float edge = uSide < .5 ? 1.0-pos.x : pos.x;
    float tip = 1.0 - clamp(uCut*1.55,0.0,1.0);
    float blade = exp(-edge*300.0) * step(tip,pos.y) * step(.001,uCut) * (1.0-uOpen);
    float headGlow = exp(-edge*130.0) * exp(-abs(pos.y-tip)*95.0) * step(.001,uCut);
    image += uScarlet * blade*.7 + uPaper * headGlow*1.5;
    // Foreground is a feathered desk/foliage slice, never a face reconstruction.
    float mask = uSide < .5 ? (1.0-smoothstep(.12,.30,pos.y))*(1.0-smoothstep(.26,.55,pos.x)) : (1.0-smoothstep(.22,.42,pos.y));
    float alpha = uForeground > .5 ? mask * .65 * (1.0-converted) : 1.0;
    float sourceInFrame = 1.0-smoothstep(1.0,1.04,source.y);
    float stream = smoothstep(.02,.15,fract(source.y*.22+seed)) * (1.0-smoothstep(.75,1.0,fract(source.y*.22+seed)));
    alpha *= mix(1.0,sourceInFrame*stream*(1.0-smoothstep(.58,1.0,uFall)),smoothstep(.02,.4,uFall));
    alpha *= 1.0-smoothstep(.85,1.0,uOpen);
    gl_FragColor = vec4(image,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
