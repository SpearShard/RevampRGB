'use client'
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import LiquidGlassText from "./LiquidGlassText";

const GalleryShader = dynamic(() => import("./BgShader"), { ssr: false });

export default function LandingPage() {
    const sectionRef = useRef<HTMLDivElement>(null);
    const canvasContainerRef = useRef<HTMLDivElement>(null);
    const textGroupRef = useRef<HTMLDivElement>(null);
    const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

    useEffect(() => {
        const mq = window.matchMedia("(min-width: 640px)");
        const sync = () => setIsDesktop(mq.matches);
        sync();
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    useEffect(() => {
        const isWaitingForLoader = Boolean(document.querySelector("[data-home-loader]")) && document.documentElement.dataset.rgbLoaderRevealed !== "true";
        const revealDuration = 2.5;
        const lineDuration = 1.8;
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
            const lines = textGroupRef.current.querySelectorAll(".editorial-line");
            const items = textGroupRef.current.querySelectorAll(".editorial-item");

            tl.fromTo(
                lines,
                { scaleX: 0 },
                { scaleX: 1, transformOrigin: "left center", duration: lineDuration, stagger: 0.15 },
                "-=1.8"
            );

            tl.fromTo(
                items,
                { opacity: 0, y: 30 },
                { opacity: 1, y: 0, duration: itemDuration, stagger: 0.1 },
                "-=1.4"
            );
        }

        const playReveal = () => tl.play(0);
        if (isWaitingForLoader) {
            window.addEventListener("home-loader:reveal", playReveal, { once: true });
        } else {
            playReveal();
        }

        const handleEnterProject = () => {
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
                gsap.to(textGroupRef.current, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out", overwrite: "auto" });
            }
            if (canvasContainerRef.current) {
                gsap.to(canvasContainerRef.current, { opacity: 1, duration: 0.6, ease: "power3.out", overwrite: "auto" });
            }
        };
        const handleHomeActive = (e: Event) => {
            if ((e as CustomEvent<{ active?: boolean }>).detail?.active) handleReturnHome();
        };

        window.addEventListener("rgb:enter-project", handleEnterProject);
        window.addEventListener("rgb:leave-project", handleReturnHome);
        window.addEventListener("rgb:home-active", handleHomeActive);

        return () => {
            window.removeEventListener("home-loader:reveal", playReveal);
            window.removeEventListener("rgb:enter-project", handleEnterProject);
            window.removeEventListener("rgb:leave-project", handleReturnHome);
            window.removeEventListener("rgb:home-active", handleHomeActive);
            tl.kill();
        };
    }, []);

    return (
        <section 
            ref={sectionRef} 
            className="relative w-full h-screen min-h-[100svh] bg-[#060608] overflow-hidden flex items-center justify-center px-5 pt-20 pb-8 md:p-16 select-none"
        >

            {/* ABSOLUTE VIEWPORT RENDER ENGINE LAYER (FRACTAL IS MOUNTED PERSISTENTLY IN LAYOUT) */}
            <div 
                ref={canvasContainerRef} 
                className="fixed inset-0 w-full h-screen z-0 overflow-hidden pointer-events-none"
            >
                {isDesktop === true && <GalleryShader />}
            </div>

            {/* ARCHITECTURAL LAYOUT: Tightly grouped on mobile, full-bleed triad on desktop */}
            <div 
                ref={textGroupRef}
                className="relative z-10 w-full max-w-[1600px] h-auto md:h-full md:max-h-[600px] mx-auto flex flex-col justify-center gap-6 md:justify-between md:gap-0 pointer-events-none"
            >
                
                {/* ZONE 01: Design (Red border tint) */}
                <div className="w-full flex flex-col gap-4">
                    <div className="w-full grid grid-cols-1 md:grid-cols-4 gap-6 px-2">
                        <div className="editorial-item md:col-span-3 flex flex-col gap-1 will-change-transform">
                            <h1 className="m-0">
                                <LiquidGlassText
                                    text="Design"
                                    borderTint={[1.0, 0.24, 0.30]}
                                    fallbackColorClass="text-[#ff2433]/30"
                                    className="text-[11.5vw] md:text-[clamp(2.8rem,5.2vw,4.8rem)]"
                                />
                            </h1>
                        </div>
                    </div>
                </div>

                {/* ZONE 02: Research (Green border tint) */}
                <div className="w-full grid grid-cols-1 md:grid-cols-4 gap-6 px-2 md:my-auto">
                    <div className="editorial-item md:col-start-2 md:col-span-3 flex flex-col gap-4 will-change-transform">
                        <h2 className="m-0">
                            <LiquidGlassText
                                text="Research"
                                borderTint={[0.20, 0.96, 0.44]}
                                fallbackColorClass="text-[#1ff261]/30"
                                className="text-[10vw] md:text-[clamp(2.5rem,4.6vw,4.3rem)]"
                            />
                        </h2>
                    </div>
                </div>

                {/* ZONE 03: Intersections (Blue border tint) */}
                <div className="w-full flex flex-col gap-4">
                    <div className="w-full grid grid-cols-1 md:grid-cols-4 gap-6 px-2 items-end">
                        <div className="editorial-item md:col-start-2 md:col-span-3 text-left md:text-right will-change-transform">
                            <h3 className="m-0">
                                <LiquidGlassText
                                    text="Intersections"
                                    borderTint={[0.22, 0.56, 1.0]}
                                    fallbackColorClass="text-[#0056e6]/30"
                                    className="text-[7.8vw] md:text-[clamp(2.1rem,3.8vw,3.5rem)]"
                                />
                            </h3>
                        </div>
                    </div>
                    <div className="editorial-line hidden md:block w-full h-[1px] bg-white/20 will-change-transform" />
                </div>

            </div>
        </section>
    );
}
