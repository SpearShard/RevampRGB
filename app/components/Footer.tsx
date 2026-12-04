"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { createDockBackdrop } from "../utils/dock-backdrop";

const GLYPH_VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const GLYPH_FRAG = `#version 300 es
precision highp float;

uniform sampler2D uBackground;
uniform sampler2D uMaskTex;
uniform sampler2D uHeightTex;
uniform vec2 uResolution;
uniform vec2 uTexel;

out vec4 fragColor;

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

vec4 sampleMasked(vec2 uv, float blurPx) {
  if (blurPx < 0.5) {
    return texture(uMaskTex, uv);
  }
  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i) + 0.5;
    float rr = sqrt(fi / 8.0);
    float a = fi * 2.39996323 + rot;
    vec2 o = vec2(cos(a), sin(a)) * rr * blurPx * uTexel;
    acc += texture(uMaskTex, clamp(uv + o, 0.001, 0.999));
  }
  return acc / 8.0;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x / uResolution.x, 1.0 - gl_FragCoord.y / uResolution.y);

  // Progressive blur + fade toward the bottom so only the top part stands out
  float bottomFade = 1.0 - smoothstep(0.28, 0.94, uv.y);
  float bottomBlurPx = smoothstep(0.25, 0.95, uv.y) * 18.0;

  vec4 m = sampleMasked(uv, bottomBlurPx);
  float mask = clamp(m.a, 0.0, 1.0) * bottomFade;
  if (mask <= 0.005) {
    discard;
  }

  vec3 tintSum = m.rgb;
  float tintMax = max(max(tintSum.r, tintSum.g), max(tintSum.b, 0.001));
  vec3 idNorm = tintSum / tintMax;
  vec3 letterTint =
    idNorm.r * vec3(1.0, 0.16, 0.24) +
    idNorm.g * vec3(0.14, 0.96, 0.42) +
    idNorm.b * vec3(0.14, 0.48, 1.0);

  // Heightmap gradient gives true 3D curved bevel normals along every stroke of R, G, B
  vec2 stepPx = uTexel * 3.0;
  float hC = texture(uHeightTex, uv).a;
  float hL = texture(uHeightTex, uv - vec2(stepPx.x, 0.0)).a;
  float hR = texture(uHeightTex, uv + vec2(stepPx.x, 0.0)).a;
  float hD = texture(uHeightTex, uv - vec2(0.0, stepPx.y)).a;
  float hU = texture(uHeightTex, uv + vec2(0.0, stepPx.y)).a;

  vec2 grad = vec2(hR - hL, hD - hU);
  float gLen = length(grad);
  vec2 g = gLen > 1e-4 ? grad / gLen : vec2(0.0);
  float rim = clamp(1.0 - smoothstep(0.45, 0.92, hC), 0.0, 1.0);
  float bevelSlope = rim * smoothstep(0.0, 0.07, gLen);

  vec3 n = normalize(vec3(-g * bevelSlope * 1.6, 1.0));
  vec3 rd = refract(vec3(0.0, 0.0, -1.0), n, 1.0 / 1.5);
  vec2 disp = (rd.xy / max(-rd.z, 0.05)) * 0.085;

  // Chromatic dispersion sampling of the live backdrop behind the footer
  vec4 bgG = texture(uBackground, clamp(uv + disp, 0.002, 0.998));
  vec3 bgCol = vec3(
    texture(uBackground, clamp(uv + disp * 1.15, 0.002, 0.998)).r,
    bgG.g,
    texture(uBackground, clamp(uv + disp * 0.85, 0.002, 0.998)).b
  );
  float bgLum = dot(bgCol, vec3(0.2126, 0.7152, 0.0722));
  bgCol = mix(vec3(bgLum), bgCol, 1.35);

  // Clear Apple Liquid Glass with only a very faint RGB tint
  vec3 glassBody = mix(bgCol * 1.12, letterTint, 0.14);
  glassBody += letterTint * (0.035 + 0.06 * rim);

  // Crisp Fresnel + Apple Liquid Glass key & fill specular catchlights
  float fres = pow(1.0 - max(n.z, 0.0), 2.5);
  vec2 L = normalize(vec2(-0.65, 0.76));
  float key = pow(max(dot(-g, L), 0.0), 1.5);
  float fill = pow(max(dot(-g, -L), 0.0), 1.7) * 0.55;
  float edgeLine = smoothstep(0.55, 0.96, rim);
  float edgeGlow = smoothstep(0.25, 0.85, rim) * 0.28;
  float spec = (key + fill) * (edgeLine + edgeGlow) * 1.05;

  vec3 rimHighlight = mix(vec3(0.95, 0.98, 1.0), letterTint, 0.18);
  vec3 col = mix(glassBody, rimHighlight, clamp(fres * 0.72, 0.0, 1.0));
  col += rimHighlight * spec;

  float alpha = clamp(0.28 + bgLum * 0.55 + fres * 0.55 + spec * 0.75, 0.0, 0.96) * mask;
  fragColor = vec4(col, alpha);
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
      antialias: true,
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
    const maskTex = makeTex();
    const heightTex = makeTex();

    const uBackground = gl.getUniformLocation(prog, "uBackground");
    const uMaskTex = gl.getUniformLocation(prog, "uMaskTex");
    const uHeightTex = gl.getUniformLocation(prog, "uHeightTex");
    const uResolution = gl.getUniformLocation(prog, "uResolution");
    const uTexel = gl.getUniformLocation(prog, "uTexel");

    let paint = createDockBackdrop();
    const crop = document.createElement("canvas");
    const cropCtx = crop.getContext("2d");
    const sharpCanvas = document.createElement("canvas");
    const sharpCtx = sharpCanvas.getContext("2d");
    const heightCanvas = document.createElement("canvas");
    const heightCtx = heightCanvas.getContext("2d");

    let lastGlyphKey = "";
    let rafId = 0;
    let markedReady = false;

    const letters: Array<{
      char: string;
      ref: React.RefObject<HTMLSpanElement | null>;
      fill: string;
    }> = [
      { char: "R", ref: rSpanRef, fill: "#ff0000" },
      { char: "G", ref: gSpanRef, fill: "#00ff00" },
      { char: "B", ref: bSpanRef, fill: "#0000ff" },
    ];

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!cropCtx || !sharpCtx || !heightCtx) return;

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
        sharpCanvas.width = w;
        sharpCanvas.height = h;
        heightCanvas.width = w;
        heightCanvas.height = h;

        sharpCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sharpCtx.clearRect(0, 0, wr.width, wr.height);
        sharpCtx.textAlign = "center";
        sharpCtx.textBaseline = "middle";

        for (const item of letters) {
          const el = item.ref.current;
          if (!el) continue;
          const sr = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          sharpCtx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          sharpCtx.fillStyle = item.fill;
          sharpCtx.fillText(
            item.char,
            sr.left - wr.left + sr.width * 0.5,
            sr.top - wr.top + sr.height * 0.52
          );
        }

        heightCtx.setTransform(1, 0, 0, 1, 0, 0);
        heightCtx.clearRect(0, 0, w, h);
        heightCtx.filter = `blur(${Math.max(6, Math.round(9 * dpr))}px)`;
        heightCtx.drawImage(sharpCanvas, 0, 0);
        heightCtx.filter = "none";

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, maskTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharpCanvas);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, heightTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, heightCanvas);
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
      gl.uniform1i(uMaskTex, 1);
      gl.uniform1i(uHeightTex, 2);
      gl.uniform2f(uResolution, w, h);
      gl.uniform2f(uTexel, 1 / Math.max(1, w), 1 / Math.max(1, h));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!markedReady) {
        markedReady = true;
        setGlassReady(true);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      gl.deleteTexture(bgTex);
      gl.deleteTexture(maskTex);
      gl.deleteTexture(heightTex);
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

          <div ref={mobileWrapRef} className="relative z-10 h-[34vw] overflow-hidden">
            <canvas
              ref={mobileCanvasRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            />
            <div className="relative z-10 translate-y-[4%]">
              <h2 className="flex select-none justify-center text-center text-[50vw] font-[600] uppercase leading-[0.82] tracking-[-0.08em]">
                <span ref={rSpanRef} className={glassReady ? "text-transparent" : "text-[#ff2433]/25"}>
                  R
                </span>
                <span ref={gSpanRef} className={glassReady ? "text-transparent" : "text-[#1ff261]/25"}>
                  G
                </span>
                <span ref={bSpanRef} className={glassReady ? "text-transparent" : "text-[#0056e6]/25"}>
                  B
                </span>
              </h2>
            </div>
            <div className="pointer-events-none absolute bottom-0 left-0 z-30 h-20 w-full bg-gradient-to-t from-[#050505] via-[#050505]/70 to-transparent" />
          </div>
        </footer>
      )}
    </>
  );
}
