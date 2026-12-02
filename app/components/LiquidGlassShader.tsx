"use client";

import { useEffect, useRef } from "react";

interface LiquidGlassShaderProps {
  /** Radius in CSS pixels matching the container's border-radius */
  radius?: number;
  /** Normalized pointer X [0..1] for live specular highlight */
  pointerX?: number;
  /** Whether the user is actively touching/sliding the dock */
  active?: boolean;
  /** Slightly deeper tint for high-contrast text routes (/about, /contact) */
  tinted?: boolean;
  className?: string;
}

const VERT_SRC = /* glsl */ `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform vec4 uDockRect;      // (left, top, width, height) in CSS px
  uniform vec2 uViewport;      // (innerWidth, innerHeight) in CSS px
  uniform float uRadius;       // corner radius in CSS px
  uniform float uTime;
  uniform float uPointerX;     // 0..1
  uniform float uActive;       // 0..1
  uniform float uTinted;       // 0..1
  uniform float uHasBackdrop;  // 0 or 1
  uniform sampler2D uBackdropTex;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  vec3 sampleEnv(vec2 dir, float pointerX) {
    // Rich dark-mode studio environment dome so glass always has realistic reflections
    float sky = smoothstep(-0.35, 0.85, dir.y);
    vec3 topDome = mix(vec3(0.10, 0.12, 0.17), vec3(0.42, 0.48, 0.60), pow(sky, 1.6));
    float horizon = exp(-abs(dir.y) * 5.5);
    vec3 horizonBand = vec3(0.28, 0.34, 0.45) * horizon;

    // Subtle RGB studio bounce accents
    float leftGlow = exp(-length(dir - vec2(-0.75, 0.25)) * 2.4);
    float rightGlow = exp(-length(dir - vec2(0.75, -0.25)) * 2.4);
    vec3 rgbBounce = vec3(0.32, 0.06, 0.10) * leftGlow + vec3(0.05, 0.18, 0.38) * rightGlow;

    // Finger-reactive specular reflection lobe
    float px = (pointerX - 0.5) * 1.6;
    float pointerSpot = exp(-length(dir - vec2(px, 0.55)) * 3.2);
    vec3 pointerGlow = vec3(0.55, 0.62, 0.74) * pointerSpot;

    return topDome + horizonBand + rgbBounce + pointerGlow;
  }

  vec3 sampleBackdropBlurred(vec2 screenUv, vec2 texelStep) {
    vec3 sum = vec3(0.0);
    sum += texture2D(uBackdropTex, clamp(screenUv, 0.002, 0.998)).rgb * 0.24;
    sum += texture2D(uBackdropTex, clamp(screenUv + vec2(texelStep.x, 0.0), 0.002, 0.998)).rgb * 0.12;
    sum += texture2D(uBackdropTex, clamp(screenUv - vec2(texelStep.x, 0.0), 0.002, 0.998)).rgb * 0.12;
    sum += texture2D(uBackdropTex, clamp(screenUv + vec2(0.0, texelStep.y), 0.002, 0.998)).rgb * 0.12;
    sum += texture2D(uBackdropTex, clamp(screenUv - vec2(0.0, texelStep.y), 0.002, 0.998)).rgb * 0.12;
    sum += texture2D(uBackdropTex, clamp(screenUv + vec2(texelStep.x, texelStep.y) * 1.4, 0.002, 0.998)).rgb * 0.07;
    sum += texture2D(uBackdropTex, clamp(screenUv + vec2(-texelStep.x, texelStep.y) * 1.4, 0.002, 0.998)).rgb * 0.07;
    sum += texture2D(uBackdropTex, clamp(screenUv + vec2(texelStep.x, -texelStep.y) * 1.4, 0.002, 0.998)).rgb * 0.07;
    sum += texture2D(uBackdropTex, clamp(screenUv + vec2(-texelStep.x, -texelStep.y) * 1.4, 0.002, 0.998)).rgb * 0.07;
    return sum;
  }

  void main() {
    vec2 halfSize = uResolution * 0.5;
    vec2 localPos = (vUv - 0.5) * uResolution;
    float d = sdRoundedBox(localPos, halfSize, uRadius);

    // Clip cleanly outside rounded capsule
    float shapeAlpha = 1.0 - smoothstep(-1.2, 0.6, d);
    if (shapeAlpha <= 0.001) {
      discard;
    }

    // Distance inward from outer glass edge (in CSS px)
    float edgeDist = max(0.0, -d);
    float bezelWidth = 24.0;
    float rimT = clamp(1.0 - edgeDist / bezelWidth, 0.0, 1.0);
    // Smooth convex optical lens profile
    float lensCurve = sin(rimT * 1.5707963);

    // Outward 2D normal via finite differences
    float eps = 1.0;
    vec2 grad = vec2(
      sdRoundedBox(localPos + vec2(eps, 0.0), halfSize, uRadius) - sdRoundedBox(localPos - vec2(eps, 0.0), halfSize, uRadius),
      sdRoundedBox(localPos + vec2(0.0, eps), halfSize, uRadius) - sdRoundedBox(localPos - vec2(0.0, eps), halfSize, uRadius)
    );
    vec2 n2 = length(grad) > 0.0001 ? normalize(grad) : vec2(0.0);

    // 3D surface normal of curved liquid glass lens
    float nx = n2.x * lensCurve * 0.88;
    float ny = n2.y * lensCurve * 0.88;
    float nz = sqrt(max(0.04, 1.0 - nx * nx - ny * ny));
    vec3 N = normalize(vec3(nx, ny, nz));

    // Screen UV behind this pixel (flip Y for DOM -> WebGL texture coords)
    vec2 pxInViewport = vec2(
      uDockRect.x + vUv.x * uDockRect.z,
      uDockRect.y + (1.0 - vUv.y) * uDockRect.w
    );
    vec2 baseScreenUv = vec2(
      pxInViewport.x / max(1.0, uViewport.x),
      1.0 - (pxInViewport.y / max(1.0, uViewport.y))
    );

    // Snell's Law refraction with chromatic dispersion (R / G / B split)
    vec3 viewDir = vec3(0.0, 0.0, -1.0);
    vec3 rDir = refract(viewDir, N, 1.0 / 1.44);
    vec3 gDir = refract(viewDir, N, 1.0 / 1.52);
    vec3 bDir = refract(viewDir, N, 1.0 / 1.62);

    float refractScale = 0.065 * (0.45 + 0.55 * rimT) * (1.0 + uActive * 0.25);
    vec2 stepUv = vec2(4.0 / max(1.0, uViewport.x), 4.0 / max(1.0, uViewport.y));

    vec3 refractedBackdrop = vec3(0.0);
    if (uHasBackdrop > 0.5) {
      float rCol = sampleBackdropBlurred(baseScreenUv + rDir.xy * refractScale, stepUv).r;
      float gCol = sampleBackdropBlurred(baseScreenUv + gDir.xy * refractScale, stepUv).g;
      float bCol = sampleBackdropBlurred(baseScreenUv + bDir.xy * refractScale, stepUv).b;
      refractedBackdrop = vec3(rCol, gCol, bCol) * 1.45;
    }

    // Fresnel reflection & studio environment dome
    float fresnel = pow(1.0 - max(N.z, 0.0), 2.8);
    vec3 envRefl = sampleEnv(N.xy + vec2(0.0, 0.12), uPointerX);

    // Directional Apple-style specular rim catchlights (top-left primary + bottom-right bounce)
    vec2 keyLight = normalize(vec2(-0.55, 0.84));
    vec2 fillLight = normalize(vec2(0.60, -0.80));
    float topCatch = pow(max(0.0, dot(n2, keyLight)), 2.2) * smoothstep(5.5, 0.0, edgeDist);
    float botCatch = pow(max(0.0, dot(n2, fillLight)), 2.8) * smoothstep(4.5, 0.0, edgeDist);

    // Razor-thin outer rim hairline + chromatic edge dispersion
    float rimLine = smoothstep(2.2, 0.2, edgeDist);
    vec3 chromaticRim = mix(
      vec3(0.65, 0.86, 1.0),
      vec3(1.0, 0.76, 0.90),
      0.5 + 0.5 * sin(atan(n2.y, n2.x) * 2.0 + uTime * 0.6)
    );
    vec3 rimColor = mix(vec3(1.0), chromaticRim, 0.35) * (0.28 + 0.72 * topCatch + 0.38 * botCatch) * rimLine;

    // Top meniscus internal highlight + finger-tracked liquid sheen
    float topMeniscus = exp(-max(0.0, (1.0 - vUv.y) * uResolution.y) * 0.14) * 0.26;
    float fingerDist = abs(vUv.x - uPointerX);
    float fingerSheen = exp(-fingerDist * fingerDist * 14.0) * (0.14 + uActive * 0.20) * smoothstep(0.0, 0.85, vUv.y);

    // Combine optical glass body + refracted backdrop + specular highlights
    vec3 glassTint = mix(vec3(0.06, 0.07, 0.10), vec3(0.04, 0.05, 0.08), uTinted);
    vec3 color = mix(glassTint, refractedBackdrop, 0.72 * uHasBackdrop);
    color += envRefl * (0.16 + 0.68 * fresnel);
    color += rimColor * 1.15;
    color += vec3(0.92, 0.96, 1.0) * (topMeniscus + fingerSheen);

    // Alpha: translucent center so CSS backdrop-filter blurs DOM behind, denser glossy rim
    float baseAlpha = mix(0.28, 0.44, uTinted);
    float alpha = clamp(baseAlpha + fresnel * 0.48 + rimLine * 0.38 + (topMeniscus + fingerSheen) * 0.45, 0.0, 0.94);

    gl_FragColor = vec4(color * shapeAlpha, alpha * shapeAlpha);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export default function LiquidGlassShader({
  radius = 26,
  pointerX = 0.5,
  active = false,
  tinted = false,
  className = "",
}: LiquidGlassShaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ radius, pointerX, active, tinted });

  useEffect(() => {
    stateRef.current = { radius, pointerX, active, tinted };
  }, [radius, pointerX, active, tinted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vert || !frag) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vert);
    gl.attachShader(prog, frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 0, 255])
    );

    const uResolution = gl.getUniformLocation(prog, "uResolution");
    const uDockRect = gl.getUniformLocation(prog, "uDockRect");
    const uViewport = gl.getUniformLocation(prog, "uViewport");
    const uRadius = gl.getUniformLocation(prog, "uRadius");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uPointerX = gl.getUniformLocation(prog, "uPointerX");
    const uActive = gl.getUniformLocation(prog, "uActive");
    const uTinted = gl.getUniformLocation(prog, "uTinted");
    const uHasBackdrop = gl.getUniformLocation(prog, "uHasBackdrop");
    const uBackdropTex = gl.getUniformLocation(prog, "uBackdropTex");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    let rafId = 0;
    let smoothPointer = stateRef.current.pointerX;
    let smoothActive = stateRef.current.active ? 1 : 0;
    const startMs = performance.now();

    const render = () => {
      rafId = requestAnimationFrame(render);
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      gl.viewport(0, 0, targetW, targetH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const s = stateRef.current;
      smoothPointer += (s.pointerX - smoothPointer) * 0.16;
      smoothActive += ((s.active ? 1 : 0) - smoothActive) * 0.14;

      let hasBackdrop = 0;
      const fractalCanvas = document.querySelector<HTMLCanvasElement>('canvas[data-rgb-fractal-canvas="1"]');
      if (fractalCanvas && fractalCanvas.width > 0 && fractalCanvas.height > 0) {
        try {
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fractalCanvas);
          hasBackdrop = 1;
        } catch {
          hasBackdrop = 0;
        }
      }

      gl.uniform2f(uResolution, rect.width, rect.height);
      gl.uniform4f(uDockRect, rect.left, rect.top, rect.width, rect.height);
      gl.uniform2f(uViewport, window.innerWidth, window.innerHeight);
      gl.uniform1f(uRadius, s.radius);
      gl.uniform1f(uTime, (performance.now() - startMs) * 0.001);
      gl.uniform1f(uPointerX, smoothPointer);
      gl.uniform1f(uActive, smoothActive);
      gl.uniform1f(uTinted, s.tinted ? 1 : 0);
      gl.uniform1f(uHasBackdrop, hasBackdrop);
      gl.uniform1i(uBackdropTex, 0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      gl.deleteTexture(tex);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
