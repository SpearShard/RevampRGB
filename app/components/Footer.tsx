"use client";

import { getGlassDpr } from "../utils/perf-tier";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import localFont from "next/font/local";
import gsap from "gsap";
import { createDockBackdrop } from "../utils/dock-backdrop";

const panchangFont = localFont({
  src: "../fonts/Panchang-Bold.woff2",
  display: "swap",
});


const GLYPH_VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const GLYPH_FRAG = `#version 300 es
precision highp float;

uniform sampler2D uBackground;
uniform sampler2D uSdfTex;
uniform vec2 uResolution;
uniform vec2 uTexel;
uniform vec3 uSplitX;
uniform float uInteriorTint;
uniform float uBottomFadeStart;

out vec4 fragColor;

float rawSd(vec2 uv) {
  float norm = texture(uSdfTex, clamp(uv, 0.001, 0.999)).r;
  return norm * 32.0 - 16.0;
}

float sampleSd(vec2 uv) {
  vec2 o = uTexel * 1.6;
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
  vec2 dR = disp * 1.10;
  vec2 dG = disp;
  vec2 dB = disp * 0.90;

  return vec3(bg(uv + dR).r, bg(uv + dG).g, bg(uv + dB).b);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);

  float d = sampleSd(uv);
  float mask = smoothstep(1.85, -1.85, d);
  if (mask <= 0.005) {
    discard;
  }

  float bottomFade = 1.0 - smoothstep(uBottomFadeStart, 0.99, uv.y);
  mask *= bottomFade;
  if (mask <= 0.005) {
    discard;
  }

  float depth = max(-d, 0.0);
  float bezel = 26.0;
  float t = clamp(depth / bezel, 0.0, 1.0);
  float u = 1.0 - t;
  float u4 = u * u * u * u;
  float fall = max(1.0 - u4, 1e-4);
  float slope = min(u * u * u * pow(fall, -0.75), 4.6);

  vec2 e = uTexel * 3.2;
  vec2 gRaw = vec2(
    sampleSd(uv + vec2(e.x, 0.0)) - sampleSd(uv - vec2(e.x, 0.0)),
    sampleSd(uv - vec2(0.0, e.y)) - sampleSd(uv + vec2(0.0, e.y))
  );
  vec2 g = normalize(gRaw + vec2(1e-5));
  vec3 n = normalize(vec3(g * slope, 1.0));

  vec3 rd = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / 1.52);
  vec2 lateral = rd.xy / max(-rd.z, 1e-3);
  vec2 dispPx = lateral * 78.0;

  vec3 col = glassSample(uv, dispPx);
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.28) * 1.04;

  bool isR = uv.x < uSplitX.x;
  bool isG = !isR && uv.x < uSplitX.y;
  bool isB = !isR && !isG && uv.x < uSplitX.z;
  vec3 letterTint = isR
    ? vec3(1.0, 0.24, 0.30)
    : isG
      ? vec3(0.20, 0.96, 0.46)
      : isB
        ? vec3(0.22, 0.56, 1.0)
        : vec3(0.95, 0.98, 1.0);

  if (uInteriorTint > 0.001 && (isR || isG || isB)) {
    col = mix(col, letterTint, uInteriorTint);
  }

  float fres = pow(1.0 - n.z, 3.2) * 0.24;
  float rimAmt = (isR || isG || isB) ? (uInteriorTint > 0.001 ? 0.55 : 0.20) : 0.0;
  vec3 rimHighlight = mix(vec3(0.95, 0.98, 1.0), letterTint, rimAmt);
  col = mix(col, rimHighlight, clamp(fres, 0.0, 1.0));

  float lightAngle = 2.3561945;
  vec2 L = vec2(cos(lightAngle), -sin(lightAngle));
  float key = pow(max(dot(g, L), 0.0), 1.5);
  float fill = pow(max(dot(g, -L), 0.0), 1.6) * 0.55;
  float edgeLine = exp(-depth / 2.2) * smoothstep(0.0, 1.6, depth);
  float edgeGlow = exp(-depth / max(bezel * 0.48, 1.0)) * (1.0 - smoothstep(0.6, 1.0, t));
  float spec = (key + fill) * (edgeLine * 0.85 + 0.28 * edgeGlow);
  col += rimHighlight * spec;

  fragColor = vec4(col, mask);
}`;

function compileGlShader(gl: WebGL2RenderingContext, type: number, src: string) {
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

function useLiquidGlyphFooter({
  active,
  wrapRef,
  canvasRef,
  spanConfigs,
  interiorTint,
  bottomFadeStart,
  setGlassReady,
}: {
  active: boolean;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  spanConfigs: Array<{ text: string; ref: React.RefObject<HTMLSpanElement | null> }>;
  interiorTint: number;
  bottomFadeStart: number;
  setGlassReady: (v: boolean) => void;
}) {
  useEffect(() => {
    if (!active) {
      setGlassReady(false);
      return;
    }
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vs = compileGlShader(gl, gl.VERTEX_SHADER, GLYPH_VERT);
    const fs = compileGlShader(gl, gl.FRAGMENT_SHADER, GLYPH_FRAG);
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
    const uSplitX = gl.getUniformLocation(prog, "uSplitX");
    const uInteriorTint = gl.getUniformLocation(prog, "uInteriorTint");
    const uBottomFadeStart = gl.getUniformLocation(prog, "uBottomFadeStart");

    let paint = createDockBackdrop();
    const crop = document.createElement("canvas");
    const cropCtx = crop.getContext("2d");
    const maskCanvas = document.createElement("canvas");
    const maskCtx = maskCanvas.getContext("2d");

    let lastGlyphKey = "";
    let splitX0 = 0.16;
    let splitX1 = 0.28;
    let splitX2 = 0.40;
    let rafId = 0;
    let markedReady = false;
    let cancelled = false;

    document.fonts?.ready?.then(() => {
      if (!cancelled) lastGlyphKey = "";
    });

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!cropCtx || !maskCtx) return;

      const wr = wrap.getBoundingClientRect();
      if (wr.width < 4 || wr.height < 4 || wr.bottom < 0 || wr.top > window.innerHeight) return;

      const dpr = getGlassDpr();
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

      const firstEl = spanConfigs[0]?.ref.current;
      const glyphKey = `${w}x${h}:${firstEl?.getBoundingClientRect().left.toFixed(1)}`;
      if (glyphKey !== lastGlyphKey) {
        lastGlyphKey = glyphKey;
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
        maskCtx.lineWidth = Math.max(1.5, wr.width * 0.005);

        const rects: DOMRect[] = [];
        for (const item of spanConfigs) {
          const el = item.ref.current;
          if (!el) continue;
          const sr = el.getBoundingClientRect();
          rects.push(sr);
          const style = getComputedStyle(el);
          maskCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          const cx = sr.left - wr.left + sr.width * 0.5;
          const cy = sr.top - wr.top + sr.height * 0.52;
          maskCtx.strokeText(item.text, cx, cy);
          maskCtx.fillText(item.text, cx, cy);
        }

        if (rects.length >= 3 && wr.width > 0) {
          splitX0 = ((rects[0].right + rects[1].left) * 0.5 - wr.left) / wr.width;
          splitX1 = ((rects[1].right + rects[2].left) * 0.5 - wr.left) / wr.width;
          splitX2 =
            rects.length >= 4
              ? ((rects[2].right + rects[3].left) * 0.5 - wr.left) / wr.width
              : 1.0;
        }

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
      gl.uniform3f(uSplitX, splitX0, splitX1, splitX2);
      gl.uniform1f(uInteriorTint, interiorTint);
      gl.uniform1f(uBottomFadeStart, bottomFadeStart);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!markedReady) {
        markedReady = true;
        setGlassReady(true);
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
  }, [active, wrapRef, canvasRef, spanConfigs, interiorTint, bottomFadeStart, setGlassReady]);
}

export default function Footer() {
  const pathname = usePathname();
  const footerRef = useRef<HTMLElement>(null);
  const previousPathRef = useRef(pathname);
  const hasMountedRef = useRef(false);

  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Desktop refs
  const desktopWrapRef = useRef<HTMLDivElement>(null);
  const desktopCanvasRef = useRef<HTMLCanvasElement>(null);
  const rDeskRef = useRef<HTMLSpanElement>(null);
  const gDeskRef = useRef<HTMLSpanElement>(null);
  const bDeskRef = useRef<HTMLSpanElement>(null);
  const designDeskRef = useRef<HTMLSpanElement>(null);
  const [desktopGlassReady, setDesktopGlassReady] = useState(false);

  // Mobile refs
  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const mobileCanvasRef = useRef<HTMLCanvasElement>(null);
  const rSpanRef = useRef<HTMLSpanElement>(null);
  const gSpanRef = useRef<HTMLSpanElement>(null);
  const bSpanRef = useRef<HTMLSpanElement>(null);
  const [glassReady, setGlassReady] = useState(false);

  const hideMobileFooter =
    pathname === "/project" || pathname === "/about" || pathname === "/contact";
  const hideDesktopFooter = pathname === "/project";

  const desktopSpansRef = useRef([
    { text: "R", ref: rDeskRef },
    { text: "G", ref: gDeskRef },
    { text: "B", ref: bDeskRef },
    { text: "DESIGN", ref: designDeskRef },
  ]);

  const mobileSpansRef = useRef([
    { text: "R", ref: rSpanRef },
    { text: "G", ref: gSpanRef },
    { text: "B", ref: bSpanRef },
  ]);

  useLiquidGlyphFooter({
    active: false,
    wrapRef: desktopWrapRef,
    canvasRef: desktopCanvasRef,
    spanConfigs: desktopSpansRef.current,
    interiorTint: 0.14,
    bottomFadeStart: 0.72,
    setGlassReady: setDesktopGlassReady,
  });

  useLiquidGlyphFooter({
    active: false,
    wrapRef: mobileWrapRef,
    canvasRef: mobileCanvasRef,
    spanConfigs: mobileSpansRef.current,
    interiorTint: 0.0,
    bottomFadeStart: 0.86,
    setGlassReady,
  });

  useEffect(() => {
    if (isDesktop || hideMobileFooter) return;
    const items = [
      { el: rSpanRef.current, dur: 3.2, delay: 0 },
      { el: gSpanRef.current, dur: 3.6, delay: 0.4 },
      { el: bSpanRef.current, dur: 4.0, delay: 0.8 },
    ];
    const tweens: gsap.core.Tween[] = [];
    for (const item of items) {
      if (!item.el) continue;
      tweens.push(
        gsap.fromTo(
          item.el,
          { "--prism-x": "-20%" },
          {
            "--prism-x": "120%",
            duration: item.dur,
            delay: item.delay,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
          }
        )
      );
    }
    return () => {
      tweens.forEach((t) => t.kill());
    };
  }, [isDesktop, hideMobileFooter]);

  useLayoutEffect(() => {
    const footer = footerRef.current;
    if (!footer) return;

    const isProjectsPage = pathname === "/project";

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      previousPathRef.current = pathname;
      if (isProjectsPage) {
        footer.style.display = "none";
        gsap.set(footer, { yPercent: 100, autoAlpha: 0 });
      }
      return;
    }

    const previousPath = previousPathRef.current;
    previousPathRef.current = pathname;
    const wasProjectsPage = previousPath === "/project";

    gsap.killTweensOf(footer);

    if (isProjectsPage) {
      footer.style.display = "block";
      gsap.to(footer, {
        yPercent: 100,
        autoAlpha: 0,
        duration: 0.68,
        ease: "power3.inOut",
        onComplete: () => {
          footer.style.display = "none";
        },
      });
      return;
    }

    if (wasProjectsPage) {
      footer.style.display = "";
      gsap.fromTo(
        footer,
        { yPercent: 100, autoAlpha: 0 },
        {
          yPercent: 0,
          autoAlpha: 1,
          duration: 0.78,
          ease: "power3.out",
          clearProps: "transform,opacity,visibility,display",
        }
      );
    }
  }, [pathname]);

  return (
    <>
      <footer
        ref={footerRef}
        className="relative hidden md:block overflow-hidden pt-20 text-white will-change-transform"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "url('https://grainy-gradients.vercel.app/noise.svg')",
          }}
        />

        <div className="relative z-10">
          <div className="relative overflow-hidden">
            <div className="translate-y-[14%]">
              <h2
                className={`${panchangFont.className} flex select-none items-baseline justify-center whitespace-nowrap text-center text-[4rem] uppercase leading-[0.85] tracking-[-0.05em] text-white sm:text-[5.5rem] md:text-[7.5rem] lg:text-[10rem] xl:text-[12.5rem]`}
              >
                <span className="transition-colors duration-500 hover:text-[#ff2433]">R</span>
                <span className="transition-colors duration-500 hover:text-[#1ff261]">G</span>
                <span className="transition-colors duration-500 hover:text-[#0056e6]">B</span>
                <span className="ml-[0.12em]">Design</span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 h-[180px] w-full bg-gradient-to-t from-[#050505] to-transparent" />
          </div>
        </div>
      </footer>

      {!hideMobileFooter && (
        <footer className="relative z-[10] w-full overflow-hidden bg-transparent pt-6 text-white md:hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.025]"
            style={{
              backgroundImage:
                "url('https://grainy-gradients.vercel.app/noise.svg')",
            }}
          />

          <div className="relative z-10 mx-5 flex items-center justify-between border-t border-white/10 pt-8 pb-6 font-mono text-[10.5px] uppercase tracking-[0.22em] text-white/50">
            <span>RGB Design Studio</span>
            <span>ROSHNI GERA © 2026</span>
          </div>

          <div ref={mobileWrapRef} className="relative z-10 w-full overflow-hidden">
            <div className="relative z-10 flex h-full w-full items-end justify-center pb-0">
              <h2
                className={`${panchangFont.className} flex w-max shrink-0 select-none items-baseline justify-center whitespace-nowrap text-center text-[37vw] uppercase leading-[0.88] tracking-[-0.04em]`}
              >
                <span
                  ref={rSpanRef}
                  className="inline-block will-change-[background-image]"
                  style={{
                    ["--prism-x" as string]: "20%",
                    backgroundImage: "linear-gradient(135deg, #ffffff calc(var(--prism-x) - 22%), #ff2433 var(--prism-x), #ffffff calc(var(--prism-x) + 22%))",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  R
                </span>
                <span
                  ref={gSpanRef}
                  className="inline-block will-change-[background-image]"
                  style={{
                    ["--prism-x" as string]: "20%",
                    backgroundImage: "linear-gradient(135deg, #ffffff calc(var(--prism-x) - 22%), #1ff261 var(--prism-x), #ffffff calc(var(--prism-x) + 22%))",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  G
                </span>
                <span
                  ref={bSpanRef}
                  className="inline-block will-change-[background-image]"
                  style={{
                    ["--prism-x" as string]: "20%",
                    backgroundImage: "linear-gradient(135deg, #ffffff calc(var(--prism-x) - 22%), #0056e6 var(--prism-x), #ffffff calc(var(--prism-x) + 22%))",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                  }}
                >
                  B
                </span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 z-30 h-[12%] w-full bg-gradient-to-t from-[#050505] via-[#050505]/60 to-transparent" />
          </div>
        </footer>
      )}
    </>
  );
}
