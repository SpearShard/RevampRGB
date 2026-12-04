"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import localFont from "next/font/local";
import gsap from "gsap";
import { createDockBackdrop } from "../utils/dock-backdrop";

const displayScript = localFont({
  src: "../fonts/InstagramSans.otf",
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

out vec4 fragColor;

float rawSd(vec2 uv) {
  float norm = texture(uSdfTex, clamp(uv, 0.001, 0.999)).r;
  return norm * 32.0 - 16.0;
}

float sampleSd(vec2 uv) {
  vec2 o = uTexel * 0.75;
  return (
    rawSd(uv) * 0.4 +
    rawSd(uv + vec2(o.x, 0.0)) * 0.15 +
    rawSd(uv - vec2(o.x, 0.0)) * 0.15 +
    rawSd(uv + vec2(0.0, o.y)) * 0.15 +
    rawSd(uv - vec2(0.0, o.y)) * 0.15
  );
}

vec3 bg(vec2 uv) {
  return texture(uBackground, clamp(uv, 0.002, 0.998)).rgb;
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

vec3 glassSample(vec2 uv, vec2 dispPx) {
  vec2 disp = dispPx * uTexel;
  vec2 dR = disp * 1.10;
  vec2 dG = disp;
  vec2 dB = disp * 0.90;

  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i) + 0.5;
    float rr = sqrt(fi / 8.0);
    float a = fi * 2.39996323 + rot;
    vec2 o = vec2(cos(a), sin(a)) * rr * 0.55 * uTexel;
    acc += vec3(bg(uv + dR + o).r, bg(uv + dG + o).g, bg(uv + dB + o).b);
  }
  return acc / 8.0;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);

  float d = sampleSd(uv);
  float mask = smoothstep(0.85, -0.85, d);
  if (mask <= 0.005) {
    discard;
  }

  // Only the bottom ~10% fades out
  float bottomFade = 1.0 - smoothstep(0.88, 0.99, uv.y);
  mask *= bottomFade;
  if (mask <= 0.005) {
    discard;
  }

  // Curved squircle bezel for crystal-clear lens refraction
  float depth = max(-d, 0.0);
  float bezel = 22.0;
  float t = clamp(depth / bezel, 0.0, 1.0);
  float u = 1.0 - t;
  float u4 = u * u * u * u;
  float fall = max(1.0 - u4, 1e-4);
  float slope = min(u * u * u * pow(fall, -0.75), 5.5);

  vec2 e = uTexel * 2.0;
  vec2 gRaw = vec2(
    sampleSd(uv + vec2(e.x, 0.0)) - sampleSd(uv - vec2(e.x, 0.0)),
    sampleSd(uv - vec2(0.0, e.y)) - sampleSd(uv + vec2(0.0, e.y))
  );
  vec2 g = normalize(gRaw + vec2(1e-5));
  vec3 n = normalize(vec3(g * slope, 1.0));

  // Snell refraction + chromatic dispersion
  vec3 rd = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / 1.52);
  vec2 lateral = rd.xy / max(-rd.z, 1e-3);
  vec2 dispPx = lateral * 75.0;

  vec3 col = glassSample(uv, dispPx);

  // Very light R / G / B tint on the first three letters, pure clear glass on Design
  bool isR = uv.x < uSplitX.x;
  bool isG = !isR && uv.x < uSplitX.y;
  bool isB = !isR && !isG && uv.x < uSplitX.z;
  vec3 letterTint = isR
    ? vec3(1.0, 0.22, 0.28)
    : isG
      ? vec3(0.18, 0.96, 0.44)
      : isB
        ? vec3(0.20, 0.52, 1.0)
        : vec3(0.96, 0.98, 1.0);
  float tintAmt = (isR || isG || isB) ? 0.09 : 0.03;

  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.35);
  col = mix(col * 1.12, letterTint, tintAmt);

  // Crisp Fresnel rim
  float fres = pow(1.0 - n.z, 2.8) * 0.28;
  vec3 rimHighlight = mix(vec3(0.95, 0.98, 1.0), letterTint, (isR || isG || isB) ? 0.14 : 0.0);
  col = mix(col, rimHighlight, clamp(fres, 0.0, 1.0));

  // Sharp Apple Liquid Glass key & fill specular catchlights
  float lightAngle = 2.3561945; // 135 deg
  vec2 L = vec2(cos(lightAngle), -sin(lightAngle));
  float key = pow(max(dot(g, L), 0.0), 1.45);
  float fill = pow(max(dot(g, -L), 0.0), 1.55) * 0.6;
  float edgeLine = exp(-depth / 1.4);
  float edgeGlow = exp(-depth / max(bezel * 0.42, 1.0)) * (1.0 - smoothstep(0.6, 1.0, t));
  float spec = (key + fill) * (edgeLine + 0.26 * edgeGlow) * 1.08;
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

export default function Footer() {
  const pathname = usePathname();
  const footerRef = useRef<HTMLElement>(null);
  const previousPathRef = useRef(pathname);
  const hasMountedRef = useRef(false);

  const mobileWrapRef = useRef<HTMLDivElement>(null);
  const mobileCanvasRef = useRef<HTMLCanvasElement>(null);
  const rSpanRef = useRef<HTMLSpanElement>(null);
  const gSpanRef = useRef<HTMLSpanElement>(null);
  const bSpanRef = useRef<HTMLSpanElement>(null);
  const designSpanRef = useRef<HTMLSpanElement>(null);
  const [glassReady, setGlassReady] = useState(false);

  const hideMobileFooter =
    pathname === "/project" || pathname === "/about" || pathname === "/contact";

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

  useEffect(() => {
    if (hideMobileFooter || typeof window === "undefined" || window.innerWidth >= 768) {
      setGlassReady(false);
      return;
    }
    const wrap = mobileWrapRef.current;
    const canvas = mobileCanvasRef.current;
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

    const spans: Array<{
      text: string;
      ref: React.RefObject<HTMLSpanElement | null>;
    }> = [
      { text: "R", ref: rSpanRef },
      { text: "G", ref: gSpanRef },
      { text: "B", ref: bSpanRef },
      { text: "DESIGN", ref: designSpanRef },
    ];

    document.fonts?.ready?.then(() => {
      if (!cancelled) lastGlyphKey = "";
    });

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!cropCtx || !maskCtx) return;

      const wr = wrap.getBoundingClientRect();
      if (wr.width < 4 || wr.height < 4 || wr.bottom < 0 || wr.top > window.innerHeight) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

      const glyphKey = `${w}x${h}:${rSpanRef.current?.getBoundingClientRect().left.toFixed(1)}`;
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
        maskCtx.lineWidth = Math.max(1.5, wr.width * 0.008);

        const rects: DOMRect[] = [];
        for (const item of spans) {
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

        if (rects.length === 4 && wr.width > 0) {
          splitX0 = ((rects[0].right + rects[1].left) * 0.5 - wr.left) / wr.width;
          splitX1 = ((rects[1].right + rects[2].left) * 0.5 - wr.left) / wr.width;
          splitX2 = ((rects[2].right + rects[3].left) * 0.5 - wr.left) / wr.width;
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
  }, [hideMobileFooter]);

  return (
    <>
      <footer
        ref={footerRef}
        className="relative hidden md:block overflow-hidden pt-20 text-white will-change-transform"
      >
        {/* Noise */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              "url('https://grainy-gradients.vercel.app/noise.svg')",
          }}
        />

        <div className="relative z-10">
          <div className="relative overflow-hidden">
            <div className="translate-y-[18%]">
              <h2 className="flex select-none justify-center text-center text-[5rem] font-[500] uppercase leading-[0.8] tracking-[-0.1em] text-white sm:text-[7rem] md:text-[10rem] lg:text-[14rem] xl:text-[18rem]">
                <span className="transition-colors duration-500 hover:text-red-500">R</span>
                <span className="transition-colors duration-500 hover:text-green-500">G</span>
                <span className="transition-colors duration-500 hover:text-blue-500">B</span>
                <span>&nbsp;Design</span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 h-[180px] w-full bg-gradient-to-t from-[#050505] to-transparent" />
          </div>
        </div>
      </footer>

      {!hideMobileFooter && (
        <footer className="relative z-[10] w-full overflow-hidden bg-transparent pt-28 text-white md:hidden">
          {/* Subtle Noise */}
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

          <div ref={mobileWrapRef} className="relative z-10 h-[24vw] overflow-hidden">
            <canvas
              ref={mobileCanvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            />
            <div className="relative z-10 py-2">
              <h2
                className={`${displayScript.className} flex select-none justify-center whitespace-nowrap text-center text-[18vw] font-bold uppercase leading-[0.92] tracking-[-0.04em]`}
              >
                <span ref={rSpanRef} className={glassReady ? "text-transparent" : "text-[#ff2433]/25"}>
                  R
                </span>
                <span ref={gSpanRef} className={glassReady ? "text-transparent" : "text-[#1ff261]/25"}>
                  G
                </span>
                <span ref={bSpanRef} className={glassReady ? "text-transparent" : "text-[#0056e6]/25"}>
                  B
                </span>
                <span ref={designSpanRef} className={glassReady ? "text-transparent" : "text-white/25"}>
                  Design
                </span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 z-30 h-[10%] w-full bg-gradient-to-t from-[#050505] to-transparent" />
          </div>
        </footer>
      )}
    </>
  );
}
