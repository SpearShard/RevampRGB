'use client'
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import localFont from "next/font/local";
import LiquidGlassText from "./LiquidGlassText";

const panchangHeading = localFont({ src: "../fonts/Panchang-Bold.woff2", display: "swap" });
const GalleryShader = dynamic(() => import("./BgShader"), { ssr: false });

export default function LandingPage() {
    const sectionRef = useRef<HTMLDivElement>(null);
    const canvasContainerRef = useRef<HTMLDivElement>(null);
    const textGroupRef = useRef<HTMLDivElement>(null);
    const designPrismRef = useRef<HTMLSpanElement>(null);
    const researchPrismRef = useRef<HTMLSpanElement>(null);
    const intersectionsPrismRef = useRef<HTMLSpanElement>(null);
    const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 640px)");
        const sync = () => setIsDesktop(mq.matches);
        sync();
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    useEffect(() => {
        const section = sectionRef.current;
        if (!section) return;

        const handleMouseMove = (e: MouseEvent) => {
            const targets = [
                designPrismRef.current,
                researchPrismRef.current,
                intersectionsPrismRef.current,
            ];
            for (const el of targets) {
                if (!el) continue;
                const rect = el.getBoundingClientRect();
                if (rect.width <= 0) continue;
                const xPct = ((e.clientX - rect.left) / rect.width) * 100;
                gsap.to(el, {
                    '--prism-x': `${xPct}%`,
                    duration: 0.4,
                    ease: 'power2.out',
                });
            }
        };

        section.addEventListener('mousemove', handleMouseMove);
        return () => section.removeEventListener('mousemove', handleMouseMove);
    }, []);

    useEffect(() => {
        const isWaitingForLoader = Boolean(document.querySelector("[data-home-loader]")) && document.documentElement.dataset.rgbLoaderRevealed !== "true";
        const revealDuration = 2.5;
        const itemDuration = 1.6;

        const tl = gsap.timeline({
            defaults: { ease: "expo.out" },
            paused: isWaitingForLoader,
        });

        if (canvasContainerRef.current) {
            tl.fromTo(
                canvasContainerRef.current,
                { opacity: 0 },
                { opacity: 1, duration: revealDuration }
            );
        }

        if (textGroupRef.current) {
            const items = textGroupRef.current.querySelectorAll(".editorial-item");
            tl.fromTo(
                items,
                { opacity: 0, y: 30 },
                { opacity: 1, y: 0, duration: itemDuration, stagger: 0.1 },
                "-=1.6"
            );
        }

        const playReveal = () => tl.play(0);
        if (isWaitingForLoader) {
            window.addEventListener("home-loader:reveal", playReveal, { once: true });
        } else {
            playReveal();
        }

        const handleLeaveHome = () => {
            tl.kill();
            if (textGroupRef.current) {
                gsap.to(textGroupRef.current, {
                    opacity: 0,
                    y: -16,
                    duration: 0.4,
                    ease: "power2.inOut",
                });
            }
            if (canvasContainerRef.current) {
                gsap.to(canvasContainerRef.current, {
                    opacity: 0,
                    duration: 0.45,
                    ease: "power2.inOut",
                });
            }
        };

        const handleReturnHome = () => {
            if (textGroupRef.current) {
                gsap.killTweensOf(textGroupRef.current);
                gsap.to(textGroupRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", overwrite: "auto" });
            }
            if (canvasContainerRef.current) {
                gsap.killTweensOf(canvasContainerRef.current);
                gsap.to(canvasContainerRef.current, { opacity: 1, duration: 0.6, ease: "power3.out", overwrite: "auto" });
            }
        };
        const handleHomeActive = (e: Event) => {
            if ((e as CustomEvent<{ active?: boolean }>).detail?.active) handleReturnHome();
        };

        window.addEventListener("rgb:enter-project", handleLeaveHome);
        window.addEventListener("rgb:leave-project", handleReturnHome);
        window.addEventListener("rgb:home-active", handleHomeActive);

        return () => {
            window.removeEventListener("home-loader:reveal", playReveal);
            window.removeEventListener("rgb:enter-project", handleLeaveHome);
            window.removeEventListener("rgb:leave-project", handleReturnHome);
            window.removeEventListener("rgb:home-active", handleHomeActive);
            tl.kill();
        };
    }, []);

    return (
        <section 
            ref={sectionRef} 
            className="relative w-full h-screen min-h-[100svh] bg-[#060608] overflow-hidden flex items-center justify-center px-5 pt-20 pb-8 md:px-16 md:py-16 select-none"
        >

            {/* ABSOLUTE VIEWPORT RENDER ENGINE LAYER (FRACTAL IS MOUNTED PERSISTENTLY IN LAYOUT) */}
            <div 
                ref={canvasContainerRef} 
                className="fixed inset-0 w-full h-screen z-0 overflow-hidden pointer-events-none"
            >
                {isDesktop === true && <GalleryShader />}
            </div>

            {/* Stacked one below the other on the left-middle side (clear of the right-side fractal on desktop) */}
            <div 
                ref={textGroupRef}
                className="relative z-10 w-full max-w-[1600px] mx-auto flex flex-col items-start justify-center gap-5 md:gap-4 pointer-events-none px-2"
            >
                <div className="editorial-item will-change-transform">
                    <h1 className="m-0">
                        <span className="sm:hidden">
                            <LiquidGlassText
                                text="Design"
                                borderTint={[1.0, 0.24, 0.30]}
                                fallbackColorClass="text-[#ff2433]/30"
                                className="text-[11.5vw]"
                            />
                        </span>
                        <span
                            ref={designPrismRef}
                            className={`${panchangHeading.className} hidden sm:inline-block uppercase leading-[0.95] tracking-[-0.02em] text-[clamp(2.5rem,4.4vw,4.2rem)] will-change-[background-image]`}
                            style={{
                                ['--prism-x' as string]: '22%',
                                backgroundImage: 'linear-gradient(135deg, #ffffff calc(var(--prism-x) - 14%), #ff2433 var(--prism-x), #ffffff calc(var(--prism-x) + 14%))',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            Design
                        </span>
                    </h1>
                </div>

                <div className="editorial-item will-change-transform">
                    <h2 className="m-0">
                        <span className="sm:hidden">
                            <LiquidGlassText
                                text="Research"
                                borderTint={[0.20, 0.96, 0.44]}
                                fallbackColorClass="text-[#1ff261]/30"
                                className="text-[10vw]"
                            />
                        </span>
                        <span
                            ref={researchPrismRef}
                            className={`${panchangHeading.className} hidden sm:inline-block uppercase leading-[0.95] tracking-[-0.02em] text-[clamp(2.5rem,4.4vw,4.2rem)] will-change-[background-image]`}
                            style={{
                                ['--prism-x' as string]: '36%',
                                backgroundImage: 'linear-gradient(135deg, #ffffff calc(var(--prism-x) - 14%), #1ff261 var(--prism-x), #ffffff calc(var(--prism-x) + 14%))',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            Research
                        </span>
                    </h2>
                </div>

                <div className="editorial-item will-change-transform">
                    <h3 className="m-0">
                        <span className="sm:hidden">
                            <LiquidGlassText
                                text="Intersections"
                                borderTint={[0.22, 0.56, 1.0]}
                                fallbackColorClass="text-[#0056e6]/30"
                                className="text-[7.8vw]"
                            />
                        </span>
                        <span
                            ref={intersectionsPrismRef}
                            className={`${panchangHeading.className} hidden sm:inline-block uppercase leading-[0.95] tracking-[-0.02em] text-[clamp(2.5rem,4.4vw,4.2rem)] will-change-[background-image]`}
                            style={{
                                ['--prism-x' as string]: '52%',
                                backgroundImage: 'linear-gradient(135deg, #ffffff calc(var(--prism-x) - 14%), #0056e6 var(--prism-x), #ffffff calc(var(--prism-x) + 14%))',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            Intersections
                        </span>
                    </h3>
                </div>
            </div>
        </section>
    );
}
