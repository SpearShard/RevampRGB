'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';

const STEPS = ['QUESTION', 'COMPUTE', 'ITERATE', 'DESIGN'] as const;

function HairlineChevron() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 28 14"
            fill="none"
            className="mx-2 inline-block h-[0.55em] w-[1.15em] shrink-0 align-middle opacity-55 md:mx-3"
        >
            <path
                d="M1 7H26M26 7L20.5 1.5M26 7L20.5 12.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

export default function PrismInteriorSection() {
    const containerRef = useRef<HTMLDivElement>(null);
    const headlineRef = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        const container = containerRef.current;
        const headline = headlineRef.current;
        if (!container || !headline) return;

        const ctx = gsap.context(() => {
            const handleMouseMove = (e: MouseEvent) => {
                const rect = headline.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const xPct = (x / rect.width) * 100;
                const yPct = (y / rect.height) * 100;

                gsap.to(headline, {
                    '--prism-x': `${xPct}%`,
                    '--prism-y': `${yPct}%`,
                    duration: 0.4,
                    ease: 'power2.out'
                });
            };

            const isTouch = window.matchMedia('(hover: none)').matches || window.innerWidth < 640;
            if (isTouch) {
                gsap.fromTo(headline, { '--prism-x': '15%' }, { '--prism-x': '85%', duration: 5, repeat: -1, yoyo: true, ease: 'sine.inOut' });
            }
            container.addEventListener('mousemove', handleMouseMove);
            return () => container.removeEventListener('mousemove', handleMouseMove);
        }, containerRef);

        return () => ctx.revert();
    }, []);

    return (
        <section 
            ref={containerRef} 
            className="relative w-full min-h-screen text-[#ffffff] flex flex-col justify-center py-24 px-6 sm:px-16 lg:px-28 overflow-hidden select-none antialiased"
        >
            <div className="relative w-full max-w-[1500px] mx-auto flex flex-col space-y-20 md:space-y-24 z-10">
                
                {/* THE PRISM HEADLINE TRACKER */}
                <div className="w-full max-w-[1380px]">
                    <h2 
                        ref={headlineRef}
                        className="flex flex-wrap items-center gap-y-2 text-[clamp(1.65rem,4.1vw,3.55rem)] font-extrabold leading-[1.12] tracking-tighter uppercase transition-shadow duration-300 will-change-[background-image]"
                        style={{
                            ['--prism-x' as string]: '20%',
                            ['--prism-y' as string]: '20%',
                            backgroundColor: '#ffffff',
                            backgroundImage: 'linear-gradient(135deg, transparent calc(var(--prism-x) - 4%), #ff003c calc(var(--prism-x) - 2%), #00ff66 var(--prism-x), #0066ff calc(var(--prism-x) + 2%), transparent calc(var(--prism-x) + 4%))',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            backgroundBlendMode: 'difference',
                            backgroundSize: '150% 150%'
                        }}
                    >
                        {STEPS.map((step, i) => (
                            <span key={step} className="inline-flex items-center whitespace-nowrap">
                                <span>{step}</span>
                                {i < STEPS.length - 1 && <HairlineChevron />}
                            </span>
                        ))}
                    </h2>
                </div>

                {/* THE NARRATIVE CONTENT FRAME */}
                <div className="w-full flex flex-col md:flex-row items-start justify-between gap-12 pt-12 border-t border-white/5">
                    <div className="md:w-1/2 max-w-md">
                        <p className="text-xl sm:text-2xl font-light text-white/90 leading-relaxed tracking-wide">
                            We explore ideas through research, computation and material experimentation - testing, refining and rethinking until they evolve into tangible form.
                        </p>
                    </div>

                    <div className="md:w-5/12 max-w-sm space-y-8 self-end">
                        <p className="text-sm font-light text-white/50 leading-relaxed tracking-wider">
                            From installations to urban systems, our work bridges architecture, material intelligence, and computational thinking - shaping solutions that respond to people, place and climate.
                        </p>

                        <div className="pt-2">
                            <Link 
                                href="/about" 
                                className="group inline-flex items-center space-x-4 text-xs font-medium tracking-[0.3em] uppercase text-white/50 hover:text-white transition-colors duration-300"
                            >
                                <span>[ View Portfolios ]</span>
                                <span className="text-[10px] transform transition-transform duration-300 group-hover:translate-x-1">→</span>
                            </Link>
                        </div>
                    </div>
                </div>

            </div>
        </section>
    );
}
