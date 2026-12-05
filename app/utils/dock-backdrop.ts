/**
 * Paints the page content under a glass element into a 2D canvas, so WebGL can
 * refract it. WebGL cannot sample the DOM directly.
 * Covers: background colours, vertical fades, images, video, canvases, text and the fractal.
 * Not covered: other gradients, background images, inline SVG, z-index reordering.
 */
export function createDockBackdrop() {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const range = document.createRange();
  let elements: Element[] = [];
  let frame = 0;

  const overlaps = (r: DOMRect, a: DOMRect) =>
    r.width > 0 && r.height > 0 && r.right > a.left && r.left < a.right && r.bottom > a.top && r.top < a.bottom;

  const opacityOf = (el: Element) => {
    let alpha = 1;
    for (let node: Element | null = el; node && alpha > 0.01; node = node.parentElement) {
      alpha *= parseFloat(getComputedStyle(node).opacity);
    }
    return alpha;
  };

  // CSS blur on any ancestor blurs this element too.
  const blurOf = (el: Element) => {
    let blur = 0;
    for (let node: Element | null = el; node; node = node.parentElement) {
      const match = /blur\(([\d.]+)px\)/.exec(getComputedStyle(node).filter);
      if (match) blur = Math.max(blur, Number(match[1]));
    }
    return blur;
  };

  // The part of the screen that overflow-hidden ancestors leave visible.
  const visibleBounds = (el: Element) => {
    let left = -Infinity, top = -Infinity, right = Infinity, bottom = Infinity;
    if (getComputedStyle(el).position === 'fixed') return { left, top, right, bottom };
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.position === 'fixed') break;
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
      const r = node.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        left = Math.max(left, r.left);
        right = Math.min(right, r.right);
      }
      if (style.overflowY !== 'visible') {
        top = Math.max(top, r.top);
        bottom = Math.min(bottom, r.bottom);
      }
    }
    return { left, top, right, bottom };
  };

  // One cross-origin draw without CORS taints the canvas for good, and WebGL
  // then refuses every later upload. Only ever draw sources that are safe.
  const corsCopies = new Map<string, HTMLImageElement>();
  const readable = <T extends HTMLImageElement | HTMLVideoElement | HTMLCanvasElement>(el: T) => {
    if (el instanceof HTMLCanvasElement) return el;
    const src = el.currentSrc || el.src;
    if (!src) return null;
    const url = new URL(src, location.href);
    if (url.protocol === 'data:' || url.protocol === 'blob:' || url.origin === location.origin) return el;
    if (!(el instanceof HTMLImageElement)) return null;
    let copy = corsCopies.get(url.href);
    if (!copy) {
      copy = new Image();
      copy.crossOrigin = 'anonymous'; // fails to load if the host sends no CORS header
      copy.referrerPolicy = el.referrerPolicy;
      copy.src = url.href;
      corsCopies.set(url.href, copy);
    }
    return copy.complete && copy.naturalWidth ? copy : null;
  };

  const drawMedia = (el: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement, r: DOMRect, fit: string, bleed: number) => {
    if (!ctx) return;
    const sw = el instanceof HTMLImageElement ? el.naturalWidth : el instanceof HTMLVideoElement ? el.videoWidth : el.width;
    const sh = el instanceof HTMLImageElement ? el.naturalHeight : el instanceof HTMLVideoElement ? el.videoHeight : el.height;
    if (!sw || !sh) return;
    if (fit !== 'cover' && fit !== 'contain') {
      ctx.drawImage(el, r.left, r.top, r.width, r.height);
      return;
    }
    const scale = (fit === 'cover' ? Math.max : Math.min)(r.width / sw, r.height / sh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.left - bleed, r.top - bleed, r.width + bleed * 2, r.height + bleed * 2);
    ctx.clip();
    ctx.drawImage(el, r.left + (r.width - sw * scale) / 2, r.top + (r.height - sh * scale) / 2, sw * scale, sh * scale);
    ctx.restore();
  };

  // Vertical fades only (e.g. the footer's fade to the page colour).
  const drawFade = (image: string, r: DOMRect) => {
    if (!ctx) return;
    const direction = /^linear-gradient\(to (top|bottom)\b/.exec(image)?.[1];
    const colors = image.match(/(?:rgba?|oklab|oklch|lab|lch|color)\([^()]*\)|transparent/g);
    if (!direction || !colors || colors.length < 2) return;
    const up = direction === 'top';
    const gradient = ctx.createLinearGradient(0, up ? r.bottom : r.top, 0, up ? r.top : r.bottom);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    ctx.fillStyle = gradient;
    ctx.fillRect(r.left, r.top, r.width, r.height);
  };

  const drawText = (node: Text, style: CSSStyleDeclaration, area: DOMRect) => {
    if (!ctx) return;
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.fillStyle = style.color;
    ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    ctx.textBaseline = 'middle';
    for (const match of node.data.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const r = range.getBoundingClientRect();
      if (!overlaps(r, area)) continue;
      const word = style.textTransform === 'uppercase' ? match[0].toUpperCase() : match[0];
      ctx.fillText(word, r.left, r.top + r.height / 2);
    }
  };

  return function paint(target: DOMRect, dpr: number, exclude: (Element | null)[]): HTMLCanvasElement | null {
    if (!ctx) return null;
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    // Margin covers the rim's refraction reach.
    const area = new DOMRect(target.left - 80, target.top - 80, target.width + 160, target.height + 160);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const pageColor = getComputedStyle(document.body).backgroundColor;
    ctx.fillStyle = pageColor === 'rgba(0, 0, 0, 0)' ? '#050505' : pageColor;
    ctx.fillRect(area.x, area.y, area.width, area.height);

    if (frame++ % 20 === 0) elements = Array.from(document.body.querySelectorAll('*'));

    let fractal: HTMLCanvasElement | null = null;
    for (const el of elements) {
      if (el instanceof HTMLCanvasElement && el.dataset.rgbFractalCanvas === '1') {
        fractal = el;
        continue;
      }
      if (!(el instanceof HTMLElement) || !el.isConnected || el.dataset.liquidGlass) continue;
      if (exclude.some((x) => x?.contains(el))) continue;
      const r = el.getBoundingClientRect();
      if (!overlaps(r, area)) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      const alpha = opacityOf(el);
      if (alpha <= 0.01) continue;
      const blur = blurOf(el);
      const bounds = visibleBounds(el);
      const left = Math.max(area.left, bounds.left - blur);
      const top = Math.max(area.top, bounds.top - blur);
      const right = Math.min(area.right, bounds.right + blur);
      const bottom = Math.min(area.bottom, bounds.bottom + blur);
      if (right <= left || bottom <= top) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, right - left, bottom - top);
      ctx.clip();
      ctx.globalAlpha = alpha;
      // Canvas filters work in device pixels.
      ctx.filter = blur ? `blur(${blur * dpr}px)` : 'none';

      // background-clip: text paints inside the glyphs only, never the box.
      const clippedToText = style.backgroundClip === 'text' || style.getPropertyValue('-webkit-background-clip') === 'text';
      if (!clippedToText && style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
        ctx.fillStyle = style.backgroundColor;
        ctx.beginPath();
        ctx.roundRect(r.left, r.top, r.width, r.height, Math.min(parseFloat(style.borderTopLeftRadius) || 0, r.height / 2, r.width / 2));
        ctx.fill();
      }
      if (!clippedToText && style.backgroundImage !== 'none') drawFade(style.backgroundImage, r);
      if (el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement) {
        try {
          const source = readable(el);
          if (source) drawMedia(source, r, style.objectFit, blur);
        } catch {
          // image not decoded yet
        }
      } else {
        for (const child of el.childNodes) {
          if (child.nodeType === Node.TEXT_NODE) drawText(child as Text, style, area);
        }
      }
      ctx.restore();
    }

    ctx.filter = 'none';

    // The fractal layer is screen-blended on the page, so composite it the same way.
    if (fractal && fractal.width > 0 && fractal.height > 0) {
      const wrapper = fractal.closest('.mix-blend-screen');
      ctx.globalAlpha = wrapper ? opacityOf(wrapper) : 1;
      ctx.globalCompositeOperation = 'screen';
      const r = fractal.getBoundingClientRect();
      ctx.drawImage(fractal, r.left, r.top, r.width, r.height);
    }
    return canvas;
  };
}
