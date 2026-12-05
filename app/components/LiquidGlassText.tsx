"use client";

import { useEffect, useRef, useState } from "react";
import localFont from "next/font/local";
import { createDockBackdrop } from "../utils/dock-backdrop";

const panchangFont = localFont({
  src: "../fonts/Panchang-Bold.woff2",
  display: "swap",
});

const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;

uniform sampler2D uBackground;
uniform sampler2D uSdfTex;
uniform vec2 uResolution;
uniform vec2 uTexel;
uniform vec3 uBorderTint;

out vec4 fragColor;

float rawSd(vec2 uv) {
  float norm = texture(uSdfTex, clamp(uv, 0.001, 0.999)).r;
  return norm * 32.0 - 16.0;
}

float sampleSd(vec2 uv) {
  vec2 o = uTexel * 1.5;
  return (
    rawSd(uv) * 0.28 +
    (rawSd(uv + vec2(o.x, 0.0)) + rawSd(uv - vec2(o.x, 0.0)) +
     rawSd(uv + vec2(0.0, o.y)) + rawSd(uv - vec2(0.0, o.y))) * 0.12 +
    (rawSd(uv + vec2(o.x, o.y)) + rawSd(uv + vec2(-o.x, o.y)) +
     rawSd(uv + vec2(o.x, -o.y)) + rawSd(uv + vec2(-o.x, -o.y))) * 0.06
  );
}

vec3 bg(vec2 uv) {
  return texture(uBackground, clamp(uv, 0.002, 0.998)).rgb;
}

vec3 glassSample(vec2 uv, vec2 dispPx) {
  vec2 disp = dispPx * uTexel;
  return vec3(bg(uv + disp * 1.10).r, bg(uv + disp).g, bg(uv + disp * 0.90).b);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);
  float d = sampleSd(uv);
  float mask = smoothstep(1.65, -1.65, d);
  if (mask <= 0.005) discard;

  float depth = max(-d, 0.0);
  float bezel = 20.0;
  float t = clamp(depth / bezel, 0.0, 1.0);
  float u = 1.0 - t;
  float u4 = u * u * u * u;
  float fall = max(1.0 - u4, 1e-4);
  float slope = min(u * u * u * pow(fall, -0.75), 4.6);

  vec2 e = uTexel * 2.8;
  vec2 gRaw = vec2(
    sampleSd(uv + vec2(e.x, 0.0)) - sampleSd(uv - vec2(e.x, 0.0)),
    sampleSd(uv - vec2(0.0, e.y)) - sampleSd(uv + vec2(0.0, e.y))
  );
  vec2 g = normalize(gRaw + vec2(1e-5));
  vec3 n = normalize(vec3(g * slope, 1.0));

  vec3 rd = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / 1.52);
  vec2 lateral = rd.xy / max(-rd.z, 1e-3);
  vec2 dispPx = lateral * 64.0;

  vec3 col = glassSample(uv, dispPx);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.28) * 1.06;

  float fres = pow(1.0 - n.z, 3.0) * 0.28;
  vec3 rimHighlight = mix(vec3(0.95, 0.98, 1.0), uBorderTint, 0.48);
  col = mix(col, rimHighlight, clamp(fres, 0.0, 1.0));

  float lightAngle = 2.3561945;
  vec2 L = vec2(cos(lightAngle), -sin(lightAngle));
  float key = pow(max(dot(g, L), 0.0), 1.45);
  float fill = pow(max(dot(g, -L), 0.0), 1.55) * 0.55;
  float edgeLine = exp(-depth / 1.9) * smoothstep(0.0, 1.4, depth);
  float edgeGlow = exp(-depth / max(bezel * 0.45, 1.0)) * (1.0 - smoothstep(0.6, 1.0, t));
  float spec = (key + fill) * (edgeLine * 0.9 + 0.26 * edgeGlow);
  col += rimHighlight * spec;

  fragColor = vec4(col, mask);
}`;

function compileGl(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function edt1d(f: Float32Array, n: number, v: Int32Array, z: Float32Array, d: Float32Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

function computeEdt2d(binaryMask: Uint8Array, w: number, h: number, targetInside: boolean): Float32Array {
  const INF = 1e12;
  const grid = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const isSet = binaryMask[i] > 127;
    grid[i] = (targetInside ? isSet : !isSet) ? 0 : INF;
  }
  const maxDim = Math.max(w, h);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float32Array(maxDim + 1);

  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, v, z, d);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[row + x];
    edt1d(f, w, v, z, d);
    for (let x = 0; x < w; x++) grid[row + x] = Math.sqrt(d[x]);
  }
  return grid;
}

type Props = {
  text: string;
  borderTint: [number, number, number];
  fallbackColorClass: string;
  className?: string;
};

export default function LiquidGlassText({
  text,
  borderTint,
  fallbackColorClass,
  className = "",
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const spanRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const span = spanRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !span || !canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vs = compileGl(gl, gl.VERTEX_SHADER, VERT);
    const fs = compileGl(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const makeTex = () => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    };
    const bgTex = makeTex();
    const sdfTex = makeTex();

    const uBackground = gl.getUniformLocation(prog, "uBackground");
    const uSdfTex = gl.getUniformLocation(prog, "uSdfTex");
    const uResolution = gl.getUniformLocation(prog, "uResolution");
    const uTexel = gl.getUniformLocation(prog, "uTexel");
    const uBorderTint = gl.getUniformLocation(prog, "uBorderTint");

    let paint = createDockBackdrop();
    const crop = document.createElement("canvas");
    const cropCtx = crop.getContext("2d");
    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d");

    let lastKey = "";
    let rafId = 0;
    let markedReady = false;
    let cancelled = false;

    document.fonts?.ready?.then(() => {
      if (!cancelled) lastKey = "";
    });

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!cropCtx || !maskCtx) return;

      const wr = wrap.getBoundingClientRect();
      if (wr.width < 4 || wr.height < 4 || wr.bottom < 0 || wr.top > window.innerHeight) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.round(wr.width * dpr);
      const h = Math.round(wr.height * dpr);

      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      if (crop.width !== w || crop.height !== h) {
        crop.width = w;
        crop.height = h;
      }

      const backdrop = paint(wr, dpr, [wrap]);
      if (!backdrop) return;
      cropCtx.fillStyle = "#050505";
      cropCtx.fillRect(0, 0, w, h);
      cropCtx.drawImage(backdrop, -wr.left * dpr, -wr.top * dpr);

      const style = getComputedStyle(span);
      const key = `${w}x${h}:${style.fontSize}:${style.fontFamily}`;
      if (key !== lastKey) {
        lastKey = key;
        maskCanvas.width = w;
        maskCanvas.height = h;
        maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        maskCtx.clearRect(0, 0, wr.width, wr.height);
        maskCtx.textAlign = "center";
        maskCtx.textBaseline = "middle";
        maskCtx.fillStyle = "#ffffff";
        maskCtx.strokeStyle = "#ffffff";
        maskCtx.lineJoin = "round";
        maskCtx.lineCap = "round";
        maskCtx.lineWidth = Math.max(1.2, wr.height * 0.02);
        maskCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

        const sr = span.getBoundingClientRect();
        const cx = sr.left - wr.left + sr.width * 0.5;
        const cy = sr.top - wr.top + sr.height * 0.52;
        const upper = text.toUpperCase();
        maskCtx.strokeText(upper, cx, cy);
        maskCtx.fillText(upper, cx, cy);

        const imgData = maskCtx.getImageData(0, 0, w, h).data;
        const bin = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) bin[i] = imgData[i * 4 + 3];

        const distOut = computeEdt2d(bin, w, h, true);
        const distIn = computeEdt2d(bin, w, h, false);
        const sdfBytes = new Uint8Array(w * h * 4);
        for (let i = 0; i < w * h; i++) {
          const sd = distOut[i] - distIn[i];
          const enc = Math.max(0, Math.min(255, Math.round(((sd + 16.0) / 32.0) * 255)));
          const idx = i * 4;
          sdfBytes[idx] = enc;
          sdfBytes[idx + 1] = enc;
          sdfBytes[idx + 2] = enc;
          sdfBytes[idx + 3] = 255;
        }
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, sdfTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, sdfBytes);
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bgTex);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, crop);
      } catch {
        paint = createDockBackdrop();
        crop.width = 0;
        return;
      }

      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(prog);
      gl.uniform1i(uBackground, 0);
      gl.uniform1i(uSdfTex, 1);
      gl.uniform2f(uResolution, w, h);
      gl.uniform2f(uTexel, 1 / Math.max(1, w), 1 / Math.max(1, h));
      gl.uniform3f(uBorderTint, borderTint[0], borderTint[1], borderTint[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!markedReady) {
        markedReady = true;
        setReady(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      gl.deleteTexture(bgTex);
      gl.deleteTexture(sdfTex);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [text, borderTint]);

  return (
    <div ref={wrapRef} className="relative inline-block">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      />
      <span
        ref={spanRef}
        className={`${panchangFont.className} inline-block select-none whitespace-nowrap uppercase leading-[0.95] tracking-[-0.02em] ${
          ready ? "text-transparent" : fallbackColorClass
        } ${className}`}
      >
        {text}
      </span>
    </div>
  );
}
