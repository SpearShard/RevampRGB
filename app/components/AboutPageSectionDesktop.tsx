"use client";

import Image from "next/image";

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
    accent: "#ff2433",
    borderHover: "group-hover:border-[#ff2433]/35",
  },
  {
    idx: "02",
    title: "Systems",
    desc: "Using computational design and research, we transform complexity into clear design logic - across product, building and urban environments.",
    img: "/icons/computation.svg",
    accent: "#1ff261",
    borderHover: "group-hover:border-[#1ff261]/35",
  },
  {
    idx: "03",
    title: "Space",
    desc: "From installations to buildings and urban interventions, we translate experimentation into spatial experiences that respond to people, place and climate.",
    img: "/icons/natural_intelligence.svg",
    accent: "#0056e6",
    borderHover: "group-hover:border-[#0056e6]/35",
  },
];

export default function AboutPageSection() {
  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-transparent font-sans text-[#e4e4ec] antialiased snap-y snap-mandatory scroll-smooth">
      <main className="relative z-10 flex w-full flex-col items-stretch">
        {/* Studio Manifesto Section (Before Our Expertise) */}
        <section className="relative flex min-h-screen w-full flex-shrink-0 snap-start flex-col justify-center border-b border-white/[0.04] px-6 py-28 md:px-12 lg:px-16">
          <div className="mx-auto grid w-full max-w-[1380px] grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-[#ff2433]" />
                <span className="h-2 w-2 rounded-full bg-[#1ff261]" />
                <span className="h-2 w-2 rounded-full bg-[#0056e6]" />
                <span className="ml-1 text-[11px] font-medium uppercase tracking-[0.24em] text-white/50">
                  About RGB Design
                </span>
              </div>
              <h1 className="mt-5 text-[clamp(2.2rem,4.2vw,3.8rem)] font-light leading-[1.06] tracking-[-0.03em] text-white">
                {MANIFESTO_PARAGRAPHS[0]}
              </h1>
            </div>

            <div className="space-y-6 lg:col-span-6 lg:col-start-7">
              {MANIFESTO_PARAGRAPHS.slice(1).map((paragraph, idx) => (
                <p
                  key={idx}
                  className={
                    idx === MANIFESTO_PARAGRAPHS.length - 2
                      ? "border-l-2 border-white/25 pl-5 text-lg font-normal leading-relaxed text-white md:text-xl"
                      : "text-base font-light leading-relaxed text-white/72 md:text-[17px]"
                  }
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </section>

        {/* Our Expertise */}
        {EXPERTISE_PILLARS.map((item) => (
          <section
            key={item.idx}
            className="group relative flex h-screen w-full flex-shrink-0 snap-start flex-col justify-between overflow-hidden border-b border-white/[0.03] p-6 md:p-12 lg:p-16"
          >
            <div className="relative z-10 my-auto grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="max-w-2xl space-y-6 lg:col-span-7">
                <div className="flex items-center gap-3">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: item.accent }}
                  />
                  <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-white/50">
                    Our Expertise · {item.idx} / 03
                  </span>
                </div>

                <div className={`space-y-4 rounded-2xl border border-white/[0.06] bg-[#07070c]/55 p-6 backdrop-blur-md transition-colors duration-500 ${item.borderHover}`}>
                  <h2 className="text-4xl font-light uppercase leading-[0.95] tracking-tight text-white transition-transform duration-700 group-hover:translate-x-2 md:text-6xl lg:text-7xl">
                    {item.title}
                  </h2>
                  <p className="text-base font-light leading-relaxed text-white/75 md:text-lg">
                    {item.desc}
                  </p>
                </div>
              </div>

              <div className="pointer-events-none flex select-none justify-center lg:col-span-5 lg:justify-end">
                <div className="relative h-56 w-56 opacity-70 brightness-150 contrast-125 transition-all duration-1000 group-hover:rotate-6 group-hover:scale-105 group-hover:opacity-100 sm:h-72 sm:w-72 md:h-[360px] md:w-[360px] lg:h-[420px] lg:w-[420px]">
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
