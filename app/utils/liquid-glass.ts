/**
 * liquid-glass.ts — Apple-style "Liquid Glass" for WebGL2 / Three.js
 * ---------------------------------------------------------------------------
 * One fragment shader, two ways to use it:
 *   1. LiquidGlassGL             – zero-dependency WebGL2 renderer (canvas + background texture)
 *   2. createLiquidGlassMaterial – THREE.ShaderMaterial for Three.js / R3F / Next.js
 */

export const LIQUID_GLASS_FRAG = /* glsl */ `
uniform sampler2D uBackground;  // what is behind the glass
uniform vec2  uResolution;      // drawing-buffer size (px)
uniform float uFlipBg;          // 1.0 if texture is y-up (THREE render targets), else 0.0

uniform vec2  uCenter;          // glass centre (px, top-left origin)
uniform vec2  uHalfSize;        // half width / half height (px)
uniform float uRadius;          // corner radius (px). >= min(halfSize) gives a pill / circle
uniform float uBezel;           // width of the curved rim that bends light (px)
uniform float uThickness;       // lens strength: how far (px) the rim drags the background
uniform float uIOR;             // index of refraction (glass ~1.5)
uniform float uDispersion;      // chromatic split, fraction of the displacement (0.03-0.08)
uniform float uBlur;            // scatter / frost radius (px)
uniform float uMagnify;         // gentle interior magnification (0 = none, 0.05 = subtle)

uniform vec3  uTint;            // body tint colour
uniform float uTintAmount;      // 0..1
uniform float uSaturation;      // 1 = unchanged, Apple's glass pushes ~1.2-1.4
uniform float uSpecular;        // edge highlight strength
uniform float uFresnel;         // grazing-angle reflection strength
uniform float uLightAngle;      // radians, CCW from +x, y-up feel (2.356 = top-left)
uniform float uShadow;          // soft drop shadow opacity
uniform float uShape;           // 0 = rounded rect, 1 = bottom notch, 2 = ISO Enter key
uniform float uFlare;           // notch only: radius of the concave bottom corners (px)
uniform float uHasTab;           // 1 = union a raised tab into the base silhouette
uniform vec2  uTabOffset;        // raised-tab centre relative to base centre (px)
uniform vec2  uTabHalfSize;      // raised-tab half-size (px)
uniform float uTabRadius;        // raised-tab corner radius (px)
uniform float uTabBlend;         // smooth transition radius between tab and base (px)

#define BLUR_TAPS 12

vec4 bg(vec2 px) {
  vec2 uv = px / uResolution;
  uv.y = mix(uv.y, 1.0 - uv.y, uFlipBg);
  return texture(uBackground, uv);
}

// signed distance to a rounded rectangle (negative inside)
float sdRoundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float sdShape(vec2 p, vec2 b, float r) {
  if (uShape < 0.5) return sdRoundRect(p, b, r);
  if (uShape < 1.5) {
    // Notch: body and flares run past the bottom edge, so there is no bottom rim.
    float f = uFlare;
    float e = 4.0 * max(uBezel, f);
    float body = sdRoundRect(p - vec2(0.0, e * 0.5), vec2(b.x, b.y + e * 0.5), r);
    if (f < 0.5) return body; // straight sides
    vec2 q = vec2(abs(p.x), p.y);
    float box = sdRoundRect(q - vec2(b.x, b.y + (e - f) * 0.5), vec2(f, (e + f) * 0.5), 0.0);
    float flare = max(box, f - length(q - vec2(b.x + f, b.y - f)));
    return min(body, flare);
  }
  // ISO Enter key, laid out on the button's 92 x 110 SVG grid.
  vec2 s = b / vec2(46.0, 55.0);
  float tall = sdRoundRect(p - vec2(19.0, 0.0) * s, vec2(27.0, 55.0) * s, r);
  float wide = sdRoundRect(p - vec2(0.0, 24.0) * s, vec2(46.0, 31.0) * s, r);
  float box = sdRoundRect(p - vec2(-10.5, -9.5) * s, vec2(3.5, 3.5) * s, 0.0);
  float fillet = max(box, 6.0 * s.x - length(p - vec2(-14.0, -13.0) * s));
  return min(min(tall, wide), fillet);
}

// Polynomial smooth-min: blends two distance fields into one continuous surface.
float sdSmoothUnion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// outward unit gradient of the SDF (direction away from the nearest edge)
vec2 sdGrad(vec2 p, vec2 b, float r) {
  vec2 e = vec2(0.75, 0.0);
  vec2 g = vec2(
    sdShape(p + e.xy, b, r) - sdShape(p - e.xy, b, r),
    sdShape(p + e.yx, b, r) - sdShape(p - e.yx, b, r));
  return g / max(length(g), 1e-5);
}

// interleaved gradient noise — decorrelates blur taps across pixels
float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

// Background through the glass: per-channel displacement (dispersion) + scatter blur.
vec4 glassSample(vec2 px, vec2 disp) {
  vec2 dR = disp * (1.0 + uDispersion);
  vec2 dG = disp;
  vec2 dB = disp * (1.0 - uDispersion);

  if (uBlur < 0.4) {
    vec4 gS = bg(px + dG);
    return vec4(bg(px + dR).r, gS.g, bg(px + dB).b, gS.a);
  }

  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < BLUR_TAPS; i++) {
    float fi = float(i) + 0.5;
    float rr = sqrt(fi / float(BLUR_TAPS));
    float a  = fi * 2.39996323 + rot;            // golden-angle (Vogel) disk
    vec2 o = vec2(cos(a), sin(a)) * rr * uBlur;
    vec4 gS = bg(px + dG + o);
    acc += vec4(bg(px + dR + o).r, gS.g, bg(px + dB + o).b, gS.a);
  }
  return acc / float(BLUR_TAPS);
}

void main() {
  // top-left pixel coordinates
  vec2 px = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 p  = px - uCenter;

  float minHalf = min(uHalfSize.x, uHalfSize.y);
  float rad     = min(uRadius, minHalf);
  float dBase   = sdShape(p, uHalfSize, rad);
  float dTab    = sdRoundRect(p - uTabOffset, uTabHalfSize, uTabRadius);
  // A single signed-distance union produces one continuous lens surface.
  float d       = mix(dBase, sdSmoothUnion(dBase, dTab, max(uTabBlend, 0.001)), uHasTab);

  // ---- soft drop shadow (outside the glass) ------------------------------
  float shA = 0.0;
  if (uShadow > 0.0) {
    vec2 shadowP = p - vec2(0.0, 0.2 * minHalf);
    float shadowBase = sdShape(shadowP, uHalfSize, rad);
    float shadowTab = sdRoundRect(shadowP - uTabOffset, uTabHalfSize, uTabRadius);
    float ds = mix(shadowBase, sdSmoothUnion(shadowBase, shadowTab, max(uTabBlend, 0.001)), uHasTab);
    float s  = 1.0 - smoothstep(-0.25 * minHalf, 0.7 * minHalf, ds);
    shA = uShadow * s * s;
  }

  float mask = clamp(0.5 - d, 0.0, 1.0);          // 1px anti-aliased silhouette
  if (mask <= 0.0) {
    fragColor = vec4(0.0, 0.0, 0.0, shA);
    return;
  }

  // ---- bezel geometry -----------------------------------------------------
  float depth = max(-d, 0.0);                      // px inside the rim
  float bezel = max(min(uBezel, minHalf), 1.0);
  float t     = clamp(depth / bezel, 0.0, 1.0);    // 0 at rim -> 1 where it goes flat
  float u     = 1.0 - t;
  float u4    = u * u * u * u;
  float fall  = max(1.0 - u4, 1e-4);

  // convex squircle: h(t) = (1 - (1-t)^4)^(1/4); slope = dh/dt
  float h     = pow(fall, 0.25);
  float slope = min(u * u * u * pow(fall, -0.75), 6.0);

  vec2 e = vec2(0.75, 0.0);
  float dx = mix(
    sdShape(p + e.xy, uHalfSize, rad) - sdShape(p - e.xy, uHalfSize, rad),
    sdSmoothUnion(
      sdShape(p + e.xy, uHalfSize, rad),
      sdRoundRect(p + e.xy - uTabOffset, uTabHalfSize, uTabRadius),
      max(uTabBlend, 0.001)
    ) - sdSmoothUnion(
      sdShape(p - e.xy, uHalfSize, rad),
      sdRoundRect(p - e.xy - uTabOffset, uTabHalfSize, uTabRadius),
      max(uTabBlend, 0.001)
    ),
    uHasTab
  );
  float dy = mix(
    sdShape(p + e.yx, uHalfSize, rad) - sdShape(p - e.yx, uHalfSize, rad),
    sdSmoothUnion(
      sdShape(p + e.yx, uHalfSize, rad),
      sdRoundRect(p + e.yx - uTabOffset, uTabHalfSize, uTabRadius),
      max(uTabBlend, 0.001)
    ) - sdSmoothUnion(
      sdShape(p - e.yx, uHalfSize, rad),
      sdRoundRect(p - e.yx - uTabOffset, uTabHalfSize, uTabRadius),
      max(uTabBlend, 0.001)
    ),
    uHasTab
  );
  vec2 g = normalize(vec2(dx, dy) + vec2(1e-6));
  vec3 n = normalize(vec3(g * slope, 1.0));        // surface normal, tilts outward at the rim

  // ---- Snell refraction ---------------------------------------------------
  vec3 rd = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / uIOR);
  vec2 lateral = rd.xy / max(-rd.z, 1e-3);         // sideways travel per unit depth
  vec2 disp = lateral * uThickness - p * uMagnify; // inward at the rim, optional centre zoom

  vec4 sampled = glassSample(px, disp);
  vec3 col = sampled.rgb;
  float bgA = clamp(sampled.a, 0.0, 1.0);

  // ---- body: saturation + tint -------------------------------------------
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, uSaturation);
  col = mix(col, uTint, uTintAmount);

  // ---- Fresnel: rim reflects more as the normal tips over -----------------
  float fres = pow(1.0 - n.z, 3.0) * uFresnel;
  col = mix(col, vec3(0.93, 0.96, 1.0), clamp(fres, 0.0, 1.0));

  // ---- specular edge light (key + fill) -----------------------------------
  vec2 L = vec2(cos(uLightAngle), -sin(uLightAngle));
  float key  = pow(max(dot(g,  L), 0.0), 1.5);
  float fill = pow(max(dot(g, -L), 0.0), 1.5) * 0.55;
  float edgeLine = exp(-depth / 1.1);
  float edgeGlow = exp(-depth / max(bezel * 0.45, 1.0)) * (1.0 - smoothstep(0.6, 1.0, t));
  float spec = (key + fill) * (edgeLine + 0.28 * edgeGlow) * uSpecular;
  col += spec;

  // ---- composite (straight alpha; translucent where backdrop is empty) ----
  float glassAlpha = mix(clamp(0.18 + uTintAmount * 1.1 + fres * 0.75 + spec * 0.9, 0.0, 0.96), 1.0, bgA);
  float a = glassAlpha * mask + shA * (1.0 - mask);
  fragColor = vec4(col * glassAlpha * mask / max(a, 1e-4), a);
}
`;

export interface LiquidGlassShape {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  radius?: number;
  bezel?: number;
  thickness?: number;
  ior?: number;
  dispersion?: number;
  blur?: number;
  magnify?: number;
  tint?: [number, number, number];
  tintAmount?: number;
  saturation?: number;
  specular?: number;
  fresnel?: number;
  lightAngle?: number;
  shadow?: number;
  shape?: number;
  flare?: number;
  tabWidth?: number;
  tabHeight?: number;
  tabOffsetX?: number;
  tabOffsetY?: number;
  tabRadius?: number;
  tabBlend?: number;
}

export const LIQUID_GLASS_DEFAULTS: Required<LiquidGlassShape> = {
  x: 0,
  y: 0,
  width: 320,
  height: 120,
  radius: 60,
  bezel: 30,
  thickness: 52,
  ior: 1.5,
  dispersion: 0.05,
  blur: 1.5,
  magnify: 0.0,
  tint: [1, 1, 1],
  tintAmount: 0.06,
  saturation: 1.25,
  specular: 0.85,
  fresnel: 0.22,
  lightAngle: 135,
  shadow: 0.22,
  shape: 0,
  flare: 0,
  tabWidth: 0,
  tabHeight: 0,
  tabOffsetX: 0,
  tabOffsetY: 0,
  tabRadius: 22,
  tabBlend: 18,
};

const deg2rad = (d: number) => (d * Math.PI) / 180;

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

type ProgramInfo = {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
};

export class LiquidGlassGL {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  dpr: number;
  glass: ProgramInfo;
  tex: WebGLTexture;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 is not supported in this browser.");
    this.gl = gl;
    this.canvas = canvas;
    this.dpr = 1;
    this.glass = this._program(
      VERT,
      "#version 300 es\nprecision highp float;\nprecision highp sampler2D;\nout vec4 fragColor;\n" +
        LIQUID_GLASS_FRAG
    );

    const tex = gl.createTexture();
    if (!tex) throw new Error("Failed to create WebGL2 texture.");
    this.tex = tex;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([8, 9, 13, 255])
    );
  }

  _program(vs: string, fs: string): ProgramInfo {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) throw new Error("Failed to create shader.");
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error("Shader compile error:\n" + gl.getShaderInfoLog(s));
      }
      return s;
    };
    const p = gl.createProgram();
    if (!p) throw new Error("Failed to create program.");
    const vShader = compile(gl.VERTEX_SHADER, vs);
    const fShader = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, vShader);
    gl.attachShader(p, fShader);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error("Program link error:\n" + gl.getProgramInfoLog(p));
    }
    gl.deleteShader(vShader);
    gl.deleteShader(fShader);

    const u: Record<string, WebGLUniformLocation | null> = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      if (info) {
        u[info.name] = gl.getUniformLocation(p, info.name);
      }
    }
    return { p, u };
  }

  resize(cssWidth: number, cssHeight: number, dpr = window.devicePixelRatio || 1) {
    this.dpr = dpr;
    const w = Math.max(1, Math.round(cssWidth * dpr));
    const h = Math.max(1, Math.round(cssHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private backgroundWidth = 1;
  private backgroundHeight = 1;

  setBackground(source: TexImageSource) {
    const gl = this.gl;
    const sized = source as TexImageSource & { width?: number; videoWidth?: number; displayWidth?: number; height?: number; videoHeight?: number; displayHeight?: number };
    const width = sized.width ?? sized.videoWidth ?? sized.displayWidth ?? 0;
    const height = sized.height ?? sized.videoHeight ?? sized.displayHeight ?? 0;
    if (width < 1 || height < 1) return;

    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    // Reuse the existing GPU allocation on every animation frame. Reallocating
    // with texImage2D continuously can stall mobile GPUs and make refraction
    // intermittently fall back to the 1x1 placeholder texture.
    if (width === this.backgroundWidth && height === this.backgroundHeight) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      this.backgroundWidth = width;
      this.backgroundHeight = height;
    }
  }

  draw(shapes: LiquidGlassShape[]) {
    const gl = this.gl;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const k = this.dpr;

    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);

    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.glass.p);
    const u = this.glass.u;
    gl.uniform1i(u.uBackground, 0);
    gl.uniform2f(u.uResolution, W, H);
    gl.uniform1f(u.uFlipBg, 0);

    for (const s of shapes) {
      const m = { ...LIQUID_GLASS_DEFAULTS, ...s };
      gl.uniform1f(u.uHasTab, m.tabWidth > 0 && m.tabHeight > 0 ? 1 : 0);
      gl.uniform2f(u.uTabOffset, m.tabOffsetX * k, m.tabOffsetY * k);
      gl.uniform2f(u.uTabHalfSize, m.tabWidth * 0.5 * k, m.tabHeight * 0.5 * k);
      gl.uniform1f(u.uTabRadius, m.tabRadius * k);
      gl.uniform1f(u.uTabBlend, m.tabBlend * k);
      gl.uniform2f(u.uCenter, m.x * k, m.y * k);
      gl.uniform2f(u.uHalfSize, m.width * 0.5 * k, m.height * 0.5 * k);
      gl.uniform1f(u.uRadius, m.radius * k);
      gl.uniform1f(u.uBezel, m.bezel * k);
      gl.uniform1f(u.uThickness, m.thickness * k);
      gl.uniform1f(u.uIOR, m.ior);
      gl.uniform1f(u.uDispersion, m.dispersion);
      gl.uniform1f(u.uBlur, m.blur * k);
      gl.uniform1f(u.uMagnify, m.magnify);
      gl.uniform3f(u.uTint, m.tint[0], m.tint[1], m.tint[2]);
      gl.uniform1f(u.uTintAmount, m.tintAmount);
      gl.uniform1f(u.uSaturation, m.saturation);
      gl.uniform1f(u.uSpecular, m.specular);
      gl.uniform1f(u.uFresnel, m.fresnel);
      gl.uniform1f(u.uLightAngle, deg2rad(m.lightAngle));
      gl.uniform1f(u.uShadow, m.shadow);
      gl.uniform1f(u.uShape, m.shape);
      gl.uniform1f(u.uFlare, m.flare * k);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  dispose() {
    this.gl.deleteTexture(this.tex);
    this.gl.deleteProgram(this.glass.p);
  }
}
