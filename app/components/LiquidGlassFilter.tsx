"use client";

import { useEffect, useState } from "react";

/**
 * Generates a physics-inspired Snell's Law rounded-capsule displacement map
 * (neutral 128,128 in the center for crisp text legibility, smooth convex lens
 * refraction along the curved outer bezel) and exposes an SVG filter for
 * `backdrop-filter: url(#apple-liquid-glass-dock)`.
 */
function buildCapsuleDisplacementMap(width = 256, height = 128): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(width, height);
  const data = img.data;

  // Rounded-box SDF in pixel space
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const radius = Math.min(halfW, halfH) * 0.44;
  const bx = halfW - radius;
  const by = halfH - radius;
  const bezel = Math.min(width, height) * 0.22;

  const sdf = (px: number, py: number) => {
    const qx = Math.abs(px - halfW) - bx;
    const qy = Math.abs(py - halfH) - by;
    const outX = Math.max(qx, 0);
    const outY = Math.max(qy, 0);
    return Math.hypot(outX, outY) + Math.min(Math.max(qx, qy), 0) - radius;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const d = sdf(x + 0.5, y + 0.5);
      const distInward = -d;

      let r = 128;
      let g = 128;

      if (distInward > -2 && distInward < bezel) {
        // Clamp t in [0, 1]: 0 = flat center, 1 = outer rim
        const t = Math.max(0, Math.min(1, 1 - distInward / bezel));
        // Smooth convex glass lens profile (Snell's law approximation)
        const theta = t * Math.PI * 0.46;
        const n1 = 1.0;
        const n2 = 1.52;
        const sinTheta2 = (n1 / n2) * Math.sin(theta);
        const refractedAngle = Math.asin(Math.min(0.99, sinTheta2));
        const bend = Math.sin(theta - refractedAngle) * 2.1;

        // Finite-difference outward normal of SDF
        const eps = 1.0;
        const gx = sdf(x + 0.5 + eps, y + 0.5) - sdf(x + 0.5 - eps, y + 0.5);
        const gy = sdf(x + 0.5, y + 0.5 + eps) - sdf(x + 0.5, y + 0.5 - eps);
        const len = Math.hypot(gx, gy) || 1;
        const nx = gx / len;
        const ny = gy / len;

        // Negative bends background inward like a curved convex glass rim
        r = Math.round(Math.max(0, Math.min(255, 128 - nx * bend * 127)));
        g = Math.round(Math.max(0, Math.min(255, 128 - ny * bend * 127)));
      }

      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

export default function LiquidGlassFilter() {
  const [mapUrl, setMapUrl] = useState<string>("");

  useEffect(() => {
    const url = buildCapsuleDisplacementMap(256, 128);
    if (url) {
      const frame = requestAnimationFrame(() => setMapUrl(url));
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  if (!mapUrl) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      style={{ position: "absolute", width: 0, height: 0 }}
    >
      <defs>
        <filter
          id="apple-liquid-glass-dock"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={mapUrl}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="dispMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="dispMap"
            scale="22"
            xChannelSelector="R"
            yChannelSelector="G"
            result="refracted"
          />
        </filter>
      </defs>
    </svg>
  );
}
