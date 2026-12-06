"use client";

import Image from "next/image";
import localFont from "next/font/local";

const panchangDisplay = localFont({
  src: "../fonts/Panchang-Bold.woff2",
  display: "swap",
});

const MANIFESTO_PARAGRAPHS = [
  "RGB Design is a multidisciplinary studio where architecture, materials, systems and ideas intersect.",
  "We work across scales from material prototypes and spatial installations to urban research and systemic strategies. Disciplines are not boundaries here, they are tools, enabling us to move fluidly between computation and craft, speculation and construction, research and making.",
  "Experimentation is central to our process. We test. We simulate. We prototype. We refine. Each project becomes a laboratory : a space to challenge assumptions and develop novel approaches through iteration.",
  "For us, research is not separate from practice. It is embedded in it. Materials are studied as systems. Data becomes spatial logic. Context becomes catalyst.",
  "We design to discover and in discovering, we build.",
];

const EXPERTISE_PILLARS = [
  {
    idx: "01",
    title: "Material",
    desc: "From products and furniture to material systems, we prototype, fabricate and test ideas, exploring matter as performance, structure and experience.",
    img: "/icons/material.svg",
  },
  {
    idx: "02",
    title: "Systems",
    desc: "Using computational design and research, we transform complexity into clear design logic - across product, building and urban environments.",
    img: "/icons/computation.svg",
  },
  {
    idx: "03",
    title: "Space",
    desc: "From installations to buildings and urban interventions, we translate experimentation into spatial experiences that respond to people, place and climate.",
    img: "/icons/natural_intelligence.svg",
  },
];

export default function AboutPageSection() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-transparent font-sans text-[#e4e4ec] antialiased snap-y snap-mandatory scroll-smooth">
      <main className="relative z-10 flex w-full flex-col items-stretch">
        {/* Studio Manifesto */}
        <section className="relative flex min-h-screen w-full flex-shrink-0 snap-start flex-col justify-center border-b border-white/[0.06] px-8 py-32 lg:px-16">
          <div className="mx-auto w-full max-w-[1380px]">
            <p className="mb-6 text-[11px] font-medium uppercase tracking-[0.28em] text-white/45">
              About RGB Design
            </p>
            <h1
              className={`${panchangDisplay.className} max-w-[1160px] text-[clamp(1.9rem,3.6vw,3.4rem)] uppercase leading-[1.08] tracking-[-0.02em] text-white`}
            >
              {MANIFESTO_PARAGRAPHS[0]}
            </h1>

            <div className="mt-14 grid grid-cols-1 gap-8 border-t border-white/10 pt-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <p className="text-[16px] font-light leading-[1.75] text-white/75">
                  {MANIFESTO_PARAGRAPHS[1]}
                </p>
                <p className="text-[16px] font-light leading-[1.75] text-white/75">
                  {MANIFESTO_PARAGRAPHS[2]}
                </p>
              </div>
              <div className="space-y-6 lg:col-span-5 lg:col-start-8">
                <p className="text-[16px] font-light leading-[1.75] text-white/75">
                  {MANIFESTO_PARAGRAPHS[3]}
                </p>
                <p
                  className={`${panchangDisplay.className} border-l border-white/25 pl-5 text-base uppercase leading-snug tracking-[-0.01em] text-white`}
                >
                  {MANIFESTO_PARAGRAPHS[4]}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Our Expertise */}
        {EXPERTISE_PILLARS.map((item) => (
          <section
            key={item.idx}
            className="group relative flex h-screen w-full flex-shrink-0 snap-start flex-col justify-center overflow-hidden border-b border-white/[0.05] px-8 lg:px-16"
          >
            <div className="mx-auto grid w-full max-w-[1380px] grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="flex items-baseline gap-4 border-b border-white/10 pb-4">
                  <span className={`${panchangDisplay.className} text-xs tracking-[0.2em] text-white/40`}>
                    {item.idx}
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-[0.26em] text-white/50">
                    Our Expertise
                  </span>
                </div>

                <h2
                  className={`${panchangDisplay.className} text-[clamp(2.6rem,5.5vw,5rem)] uppercase leading-[0.95] tracking-[-0.02em] text-white transition-transform duration-700 group-hover:translate-x-2`}
                >
                  {item.title}
                </h2>
                <p className="max-w-xl text-lg font-light leading-[1.75] text-white/75">
                  {item.desc}
                </p>
              </div>

              <div className="pointer-events-none flex select-none justify-center lg:col-span-5 lg:justify-end">
                <div className="relative h-64 w-64 opacity-70 brightness-150 contrast-125 transition-all duration-1000 group-hover:rotate-6 group-hover:scale-105 group-hover:opacity-100 lg:h-[380px] lg:w-[380px]">
                  <Image
                    src={item.img}
                    alt={item.title}
                    fill
                    className="object-contain lg:object-right"
                    priority
                  />
                </div>
              </div>
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
