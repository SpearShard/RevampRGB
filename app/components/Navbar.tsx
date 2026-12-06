'use client';

import { getGlassDpr, isLowEndDevice } from "../utils/perf-tier";
import React, { useRef, useEffect, useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import { LiquidGlassGL, type LiquidGlassShape } from '../utils/liquid-glass';
import LiquidSurface from './LiquidSurface';
import { createDockBackdrop } from '../utils/dock-backdrop';

interface NavLink {
  label: string;
  href: string;
  code: string;
}

const LINKS: NavLink[] = [
  { label: 'Home', href: '/', code: '01' },
  { label: 'Projects', href: '/project', code: '02' },
  { label: 'About', href: '/about', code: '03' },
  { label: 'Contact', href: '/contact', code: '04' },
];

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const desktopGlassCanvasRef = useRef<HTMLCanvasElement>(null);
  const desktopPointerNormXRef = useRef(0.5);
  const dockRef = useRef<HTMLDivElement>(null);
  const logoShellRef = useRef<HTMLElement>(null);
  const dockShellRef = useRef<HTMLDivElement>(null);
  const enterShellRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<SVGFETurbulenceElement>(null);
  const enterBtnRef = useRef<HTMLButtonElement>(null);
  const linksRef = useRef<(HTMLAnchorElement | null)[]>([]);
  const enterTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isNavigatingRef = useRef(false);

  const mouse = useRef({ x: 0, y: 0, velocityX: 0, velocityY: 0, prevX: 0, prevY: 0 });

  const isDetailRoute = pathname.startsWith('/project/') && pathname !== '/project';
  const isExperienceRoute =
    pathname === '/' ||
    pathname === '/project' ||
    pathname === '/contact' ||
    pathname === '/about' ||
    isDetailRoute;

  const navigateTo = useCallback(
    (href: string) => {
      setMobileMenuOpen(false);
      if (pathname === href) return;
      const eventName =
        href === '/'
          ? 'rgb:leave-project'
          : href === '/project'
            ? 'rgb:enter-project'
            : href === '/about'
              ? 'rgb:enter-about'
              : 'rgb:enter-contact';
      window.dispatchEvent(new CustomEvent(eventName));
      router.push(href);
    },
    [pathname, router]
  );

  const handleEnterAction = useCallback(() => {
    if (isNavigatingRef.current) return;

    if (enterBtnRef.current) {
      gsap.to(enterBtnRef.current, {
        scale: 0.88,
        duration: 0.1,
        yoyo: true,
        repeat: 1,
        ease: 'power2.inOut',
      });
    }

    if (pathname === '/project') return;

    if (enterTimeoutRef.current) {
      clearTimeout(enterTimeoutRef.current);
      enterTimeoutRef.current = null;
    }

    isNavigatingRef.current = true;

    if (isExperienceRoute) {
      window.dispatchEvent(new CustomEvent('rgb:enter-project'));
      enterTimeoutRef.current = setTimeout(() => {
        router.push('/project');
        enterTimeoutRef.current = null;
      }, 450);
    } else {
      router.push('/project');
    }
  }, [isExperienceRoute, pathname, router]);

  useEffect(() => {
    setMobileMenuOpen(false);
    isNavigatingRef.current = false;
    if (enterTimeoutRef.current) {
      clearTimeout(enterTimeoutRef.current);
      enterTimeoutRef.current = null;
    }
  }, [pathname]);


  useEffect(() => {
    if (!isDesktop || typeof window === 'undefined') return;
    const dockCanvas = desktopGlassCanvasRef.current;
    if (!dockCanvas) return;

    let lg: LiquidGlassGL | null = null;
    try {
      lg = new LiquidGlassGL(dockCanvas);
    } catch (error) {
      console.error('Desktop liquid glass initialization failed:', error);
      return;
    }

    let rafId = 0;
    let smoothPointer = desktopPointerNormXRef.current;
    let paintBackdrop = createDockBackdrop();
    let frameCount = 0;
    let lastBackdrop: HTMLCanvasElement | null = null;
    let lastScrollY = window.scrollY;

    const lowEnd = isLowEndDevice();
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!lg || document.visibilityState === 'hidden') return;
      frameCount++;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = getGlassDpr();

      smoothPointer += (desktopPointerNormXRef.current - smoothPointer) * 0.14;
      const lightAngle = 135 + (smoothPointer - 0.5) * 36;

      const dr = dockRef.current?.getBoundingClientRect();
      const er = enterBtnRef.current?.getBoundingClientRect();
      const rects = [dr, er].filter((r): r is DOMRect => Boolean(r && r.width > 4 && r.height > 4));
      if (rects.length === 0) return;

      const scrollMoved = window.scrollY !== lastScrollY;
      lastScrollY = window.scrollY;
      const stride = 2;
      let backdropUpdated = false;
      if (!lastBackdrop || scrollMoved || frameCount % stride === 0) {
        const left = Math.min(...rects.map((r) => r.left));
        const top = Math.min(...rects.map((r) => r.top));
        const area = new DOMRect(
          left,
          top,
          Math.max(...rects.map((r) => r.right)) - left,
          Math.max(...rects.map((r) => r.bottom)) - top
        );
        lastBackdrop = paintBackdrop(area, dpr, [
          dockShellRef.current,
          enterShellRef.current,
          dockCanvas,
        ]);
        backdropUpdated = true;
      }

      lg.resize(w, h, dpr);
      if (lastBackdrop && backdropUpdated) {
        try {
          lg.setBackground(lastBackdrop);
        } catch (error) {
          console.warn('Glass backdrop upload failed:', error);
          paintBackdrop = createDockBackdrop();
          lastBackdrop = null;
        }
      }

      const polished = {
        ior: 1.5,
        dispersion: 0.09,
        blur: 0,
        tint: [1, 1, 1] as [number, number, number],
        tintAmount: 0.015,
        saturation: 1.35,
        specular: 1.15,
        fresnel: 0.18,
        shadow: 0.22,
      };

      const isTinted = pathnameRef.current === '/about' || pathnameRef.current === '/contact';
      const shapes: LiquidGlassShape[] = [];
      if (dr && dr.width > 4) {
        shapes.push({
          ...polished,
          x: dr.left + dr.width * 0.5,
          y: dr.top + dr.height * 0.5,
          width: dr.width,
          height: dr.height,
          shape: 1,
          flare: 0,
          radius: 22,
          bezel: 24,
          thickness: 52,
          tint: isTinted ? [0.06, 0.07, 0.11] : polished.tint,
          tintAmount: isTinted ? 0.16 : polished.tintAmount,
          lightAngle,
        });
      }
      if (er && er.width > 4) {
        shapes.push({
          ...polished,
          x: er.left + er.width * 0.5,
          y: er.top + er.height * 0.5,
          width: er.width,
          height: er.height,
          shape: 2,
          radius: (8 / 92) * er.width,
          bezel: 18,
          thickness: 40,
          lightAngle,
        });
      }

      if (shapes.length > 0) lg.draw(shapes);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      lg?.dispose();
    };
  }, [isDesktop]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!isDesktop || !dockRef.current) return;
    const logo = logoShellRef.current;
    const risers = [dockShellRef.current, enterShellRef.current];
    // Park the notch and Enter key below the screen until the page is visible.
    gsap.set(risers, { y: 180, autoAlpha: 0 });
    gsap.set(logo, { scale: 0.15, y: 80, autoAlpha: 0 });
    const reveal = () => {
      gsap.to(logo, { scale: 1, y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out' });
      gsap.to(risers, { y: 0, autoAlpha: 1, duration: 1, delay: 0.15, stagger: 0.12, ease: 'power3.out' });
    };
    // On Home the loader covers the screen, so wait for it to lift.
    const loaderGone =
      document.documentElement.dataset.rgbLoaderRevealed === 'true' || !document.querySelector('[data-home-loader]');
    if (loaderGone) reveal();
    else window.addEventListener('home-loader:reveal', reveal, { once: true });
    return () => {
      window.removeEventListener('home-loader:reveal', reveal);
      gsap.killTweensOf([logo, ...risers]);
    };
  }, [isDesktop]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (window.innerWidth < 768 || e.key !== 'Enter' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) return;
      handleEnterAction();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleEnterAction]);

  useEffect(() => () => {
    if (enterTimeoutRef.current) clearTimeout(enterTimeoutRef.current);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    mouse.current.velocityX = e.clientX - mouse.current.prevX;
    mouse.current.velocityY = e.clientY - mouse.current.prevY;
    mouse.current.x = e.clientX;
    mouse.current.y = e.clientY;
    mouse.current.prevX = e.clientX;
    mouse.current.prevY = e.clientY;

    if (filterRef.current) {
      const speed = Math.hypot(mouse.current.velocityX, mouse.current.velocityY);
      const baseFreq = Math.min(0.09, 0.015 + speed * 0.0012);
      gsap.to(filterRef.current, {
        attr: { baseFrequency: `${baseFreq} ${baseFreq}` },
        duration: 0.25,
        ease: 'power1.out',
        overwrite: 'auto',
      });
    }

    if (!dockRef.current) return;
    const rect = dockRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (rect.width > 0) {
      desktopPointerNormXRef.current = Math.max(0, Math.min(1, x / rect.width));
    }

    if (auraRef.current) {
      gsap.to(auraRef.current, {
        x: x - 100,
        y: y - 100,
        opacity: 0.9,
        scale: 1,
        duration: 0.35,
        ease: 'power2.out',
      });
    }
  };

  const handleMouseLeave = () => {
    if (auraRef.current) {
      gsap.to(auraRef.current, { opacity: 0, scale: 0.4, duration: 0.4, ease: 'power2.inOut' });
    }
  };

  const handleLinkMouseMove = (e: React.MouseEvent<HTMLElement>, target: HTMLElement | null) => {
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const relX = e.clientX - rect.left - rect.width / 2;
    const relY = e.clientY - rect.top - rect.height / 2;

    gsap.to(target, {
      x: relX * 0.35,
      y: relY * 0.35,
      skewX: mouse.current.velocityX * 0.3,
      duration: 0.25,
      ease: 'power2.out',
    });
  };

  const handleLinkMouseLeave = (target: HTMLElement | null) => {
    if (!target) return;
    gsap.to(target, { x: 0, y: 0, skewX: 0, duration: 0.7, ease: 'elastic.out(1.2, 0.3)' });
  };

  const handleEnterButtonMouseEnter = () => {
    if (!enterBtnRef.current) return;
    gsap.killTweensOf(enterBtnRef.current);
    gsap.timeline()
      .to(enterBtnRef.current, { scaleX: 1.15, scaleY: 0.88, duration: 0.15, ease: 'power2.out' })
      .to(enterBtnRef.current, { scaleX: 1, scaleY: 1, duration: 0.8, ease: 'elastic.out(1.4, 0.3)' });
  };

  const handleEnterButtonMouseLeave = () => {
    if (!enterBtnRef.current) return;
    gsap.to(enterBtnRef.current, { scaleX: 1, scaleY: 1, duration: 0.6, ease: 'elastic.out(1.2, 0.4)' });
  };

  const navigateExperienceLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!isExperienceRoute) return;
    if (href !== '/' && href !== '/contact' && href !== '/about') return;
    if (pathname === href) {
      e.preventDefault();
      return;
    }

    e.preventDefault();
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;

    const eventName =
      href === '/'
        ? 'rgb:leave-project'
        : href === '/contact'
          ? 'rgb:enter-contact'
          : 'rgb:enter-about';

    window.dispatchEvent(new CustomEvent(eventName));
    enterTimeoutRef.current = setTimeout(() => {
      router.push(href);
      enterTimeoutRef.current = null;
    }, 300);
  };

  const isoPathD = `M 38 6 
    C 38 2.6, 40.6 0, 44 0 
    L 84 0 
    C 88.4 0, 92 3.6, 92 8 
    L 92 102 
    C 92 106.4, 88.4 110, 84 110 
    L 8 110 
    C 3.6 110, 0 106.4, 0 102 
    L 0 56 
    C 0 51.6, 3.6 48, 8 48 
    L 30 48 
    C 34.4 48, 38 44.4, 38 40 
    Z`;

  return (
    <>
      {/* SVG Refraction Filter */}
      <svg className="absolute w-0 h-0 overflow-hidden" aria-hidden="true">
        <defs>
          <filter id="rgb-aura-displacement">
            <feTurbulence
              ref={filterRef}
              type="fractalNoise"
              baseFrequency="0.02 0.02"
              numOctaves="3"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="35"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Top Left Logo */}
      <header
        ref={logoShellRef}
        className="fixed top-4 left-4 sm:top-8 sm:left-8 z-50 select-none"
      >
        <Link
          href="/"
          onClick={(e) => {
            if (!isDesktop) {
              if (pathname === '/') return;
              e.preventDefault();
              navigateTo('/');
              return;
            }
            navigateExperienceLink(e, '/');
          }}
          className="relative w-[60px] h-7 sm:w-24 sm:h-8 flex items-center pointer-events-auto transition-transform hover:scale-105 duration-300"
        >
          <Image src="/logo.svg" alt="Logo" fill priority className="object-contain object-left" />
        </Link>
      </header>



      {/* Mobile Top-Right Morphing Liquid Glass Blob Menu */}
      <div ref={mobileMenuRef} className="fixed top-3 right-4 z-50 select-none sm:hidden">
        <div
          className={`relative isolate ml-auto overflow-hidden border border-white/12 bg-[#08090e]/75 shadow-[0_18px_40px_rgba(0,0,0,0.55)] backdrop-blur-md transition-[width,height,border-radius,transform] duration-[340ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width,height,border-radius] ${
            mobileMenuOpen
              ? 'h-[212px] w-[216px] rounded-[22px]'
              : 'h-10 w-10 rounded-[13px] active:scale-95'
          }`}
        >

          {/* 3-line Hamburger Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-expanded={mobileMenuOpen}
            aria-label="Open navigation menu"
            className={`absolute inset-0 z-20 flex items-center justify-center transition-[opacity,transform] duration-200 ease-out ${
              mobileMenuOpen ? 'pointer-events-none opacity-0 scale-75 rotate-[-18deg]' : 'opacity-100 scale-100 rotate-0'
            }`}
          >
            <span className="flex flex-col items-end gap-[5px]">
              <span className="h-[1.5px] w-4 rounded-full bg-white/90" />
              <span className="h-[1.5px] w-3 rounded-full bg-white/70" />
              <span className="h-[1.5px] w-4 rounded-full bg-white/90" />
            </span>
          </button>

          {/* Expanded Menu Content */}
          <div
            className={`relative z-10 w-[216px] transition-[opacity,transform] ${
              mobileMenuOpen
                ? 'pointer-events-auto opacity-100 translate-y-0 duration-250 delay-75 ease-out'
                : 'pointer-events-none opacity-0 -translate-y-1.5 duration-150 ease-in'
            }`}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2.5">
              <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/55">
                Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-white/85 transition-colors active:bg-white/20"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <nav className="flex flex-col gap-1 p-2">
              {LINKS.map((link) => {
                const isActive = pathname === link.href || (link.href === '/project' && isDetailRoute);
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateTo(link.href);
                    }}
                    className={`flex items-center justify-between rounded-[13px] px-2.5 py-1.5 transition-colors duration-200 no-underline ${
                      isActive
                        ? 'bg-white/[0.10] text-white'
                        : 'text-white/85 active:bg-white/[0.08] hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <span className="text-xs font-medium uppercase tracking-[0.14em] text-white">
                      {link.label}
                    </span>
                    <span className="font-mono text-[10px] text-white/45">
                      {link.code}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* Desktop WebGL2 Apple Liquid Glass canvases (dock + Enter key) */}
      {isDesktop && (
        <>
          <canvas
            ref={desktopGlassCanvasRef}
            data-liquid-glass="dock"
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[49] hidden md:block h-full w-full"
          />

        </>
      )}

      {/* Bottom Liquid Glass Dock Navigation (matching MobileDock + cursor-tracked RGB aura) */}
      {isDesktop && (
        <div
          ref={dockShellRef}
          className="hidden md:block fixed bottom-0 left-1/2 -translate-x-1/2 z-50 select-none max-w-[96vw]"
        >
          <div
            ref={dockRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="group/notch relative flex items-center justify-center gap-2 sm:gap-3 px-3 sm:px-5 py-2.5 rounded-t-[22px] overflow-hidden bg-transparent"
          >
            <nav aria-label="Main navigation" className="relative z-10 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] flex items-center gap-1.5 sm:gap-2">
              {LINKS.map((link, idx) => {
                const isActive = pathname === link.href || (link.href === '/project' && isDetailRoute);
                return (
                  <Link
                    key={link.label}
                    ref={(el) => { linksRef.current[idx] = el; }}
                    href={link.href}
                    onClick={(e) => {
                      if (link.href === '/project') {
                        e.preventDefault();
                        handleEnterAction();
                      } else {
                        navigateExperienceLink(e, link.href);
                      }
                    }}
                    onMouseMove={(e) => handleLinkMouseMove(e, linksRef.current[idx])}
                    onMouseLeave={() => handleLinkMouseLeave(linksRef.current[idx])}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative overflow-hidden flex items-baseline gap-1.5 sm:gap-2 py-2 px-3.5 sm:py-2.5 sm:px-6 rounded-xl border transition-colors duration-300 no-underline cursor-pointer ${
                      isActive
                        ? 'border-white/25 bg-[#050507] shadow-[0_6px_18px_rgba(0,0,0,0.55)]'
                        : 'border-white/12 bg-[#0d0f16]/90 shadow-[0_4px_14px_rgba(0,0,0,0.4)] hover:border-white/22 hover:bg-[#141722]/95'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-4 z-0 mix-blend-screen opacity-90"
                        style={{
                          filter: 'url(#rgb-aura-displacement)',
                          background:
                            'radial-gradient(circle, rgba(239,68,68,0.55) 0%, rgba(16,185,129,0.45) 45%, rgba(37,99,235,0.45) 75%, transparent 100%)',
                        }}
                      />
                    )}
                    <span className={`relative z-10 text-[9px] sm:text-[10px] font-mono transition-colors ${isActive ? 'text-white/85' : 'text-white/55 group-hover:text-white/85'}`}>
                      {link.code}
                    </span>
                    <span className={`relative z-10 text-[11px] sm:text-xs font-sans uppercase tracking-wider sm:tracking-widest font-medium transition-colors ${isActive ? 'text-white' : 'text-white/85 group-hover:text-white'}`}>
                      {link.label}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}
      {/* ISO Enter Button */}
      {isDesktop && (
        <div ref={enterShellRef} className="fixed bottom-6 right-6 sm:bottom-8 sm:right-8 z-50 hidden sm:block select-none">
          <button
            ref={enterBtnRef}
            onClick={handleEnterAction}
            onMouseEnter={handleEnterButtonMouseEnter}
            onMouseLeave={handleEnterButtonMouseLeave}
            aria-label="Enter action"
            className="relative cursor-pointer group focus:outline-none origin-center"
          >
            <div className="relative w-[58px] h-[69px] sm:w-[92px] sm:h-[110px] filter drop-shadow-[0_15px_30px_rgba(0,0,0,0.65)]">


              <svg viewBox="0 0 92 110" fill="none" xmlns="http://www.w3.org/2000/svg" className="relative z-10 w-full h-full overflow-visible">
                <defs>
                  <clipPath id="btnClip" clipPathUnits="userSpaceOnUse">
                    <path d={isoPathD} />
                  </clipPath>
                </defs>

                <path
                  d={isoPathD}
                  className="stroke-white/30 group-hover:stroke-white/60 transition-colors duration-300"
                  strokeWidth="1.5"
                />
              </svg>

              <div className="absolute bottom-2.5 left-2.5 sm:bottom-3.5 sm:left-3.5 flex items-center gap-1.5 pointer-events-none z-20">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-white/90 group-hover:text-white transition-colors duration-300"
                >
                  <path d="M20 4v9a2 2 0 0 1-2 2H5" />
                  <path d="M9 18l-4-4 4-4" />
                </svg>
                <span className="text-[10px] sm:text-[11px] font-mono tracking-wider font-bold text-white/90 group-hover:text-white transition-colors duration-300">
                  Enter
                </span>
              </div>
            </div>
          </button>
        </div>
      )}
    </>
  );
}
