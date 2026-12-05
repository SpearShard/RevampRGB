'use client';

import { useEffect, useRef } from 'react';
import { LiquidGlassGL } from '../utils/liquid-glass';
import { createDockBackdrop } from '../utils/dock-backdrop';

/**
 * WebGL liquid glass behind the content of its parent element.
 * The parent needs `relative isolate` and no background of its own.
 */
export default function LiquidSurface({ radius, variant = 'smoky' }: { radius: number; variant?: 'smoky' | 'clear' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const radiusRef = useRef(radius);
  radiusRef.current = radius;
  const variantRef = useRef(variant);
  variantRef.current = variant;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    let lg: LiquidGlassGL;
    try {
      lg = new LiquidGlassGL(canvas);
    } catch (error) {
      console.error('Liquid glass initialization failed:', error);
      return;
    }
    let paint = createDockBackdrop();
    const crop = document.createElement('canvas');
    const cropCtx = crop.getContext('2d');
    let rafId = 0;
    let frame = 0;
    let lastBackdrop: HTMLCanvasElement | null = null;

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      frame++;
      const r = canvas.getBoundingClientRect();
      // Skip all work while off screen.
      if (!cropCtx || r.width < 4 || r.bottom < 0 || r.top > window.innerHeight) return;
      if (parseFloat(getComputedStyle(host).opacity || "1") < 0.02) return;
      const dpr = 1;
      lastBackdrop = paint(r, dpr, [host]);
      const backdrop = lastBackdrop;
      if (!backdrop) return;

      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      if (crop.width !== w || crop.height !== h) {
        crop.width = w;
        crop.height = h;
      }
      cropCtx.fillStyle = '#050505';
      cropCtx.fillRect(0, 0, w, h);
      cropCtx.drawImage(backdrop, -r.left * dpr, -r.top * dpr);

      lg.resize(r.width, r.height, dpr);
      try {
        lg.setBackground(crop);
      } catch (error) {
        console.warn('Glass backdrop upload failed:', error);
        paint = createDockBackdrop();
        lastBackdrop = null;
        crop.width = 0;
        return;
      }
      lg.draw([
        {
          x: r.width / 2,
          y: r.height / 2,
          width: r.width,
          height: r.height,
          radius: radiusRef.current,
          bezel: 24,
          thickness: variantRef.current === 'clear' ? 56 : 46,
          dispersion: variantRef.current === 'clear' ? 0.09 : 0.045,
          blur: variantRef.current === 'clear' ? 0.2 : 1.35,
          tint: variantRef.current === 'clear' ? [1, 1, 1] : [0.05, 0.06, 0.09],
          tintAmount: variantRef.current === 'clear' ? 0.04 : 0.24,
          saturation: variantRef.current === 'clear' ? 1.4 : 1.2,
          specular: variantRef.current === 'clear' ? 1.35 : 0.75,
          fresnel: variantRef.current === 'clear' ? 0.28 : 0.24,
          shadow: 0,
        },
      ]);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lg.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-liquid-glass="surface"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
    />
  );
}
