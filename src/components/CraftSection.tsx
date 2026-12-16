import { useState } from 'react';
import { WOOD_SPECIES } from '../data/furniture';
import type { SiteContent } from '../data/siteContent';

interface CraftSectionProps {
  siteContent: SiteContent;
}

export function CraftSection({ siteContent }: CraftSectionProps) {
  const [selectedWoodId, setSelectedWoodId] = useState(WOOD_SPECIES[0].id);
  const activeWood = WOOD_SPECIES.find((w) => w.id === selectedWoodId) ?? WOOD_SPECIES[0];

  return (
    <section id="craft" className="py-16 sm:py-24 border-t border-[#E4DFD6] bg-[#F2EFE9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Craftsmanship Process & Joinery Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-medium text-[#6B635B]">{siteContent.craftEyebrow}</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#191816] text-balance leading-tight">
              {siteContent.craftTitle}
            </h2>
            <p className="text-sm sm:text-base text-[#524C45] leading-relaxed">
              {siteContent.craftSubtitle}
            </p>

            {/* Architectural SVG Joinery Illustration */}
            <div className="pt-2">
              <div className="bg-white border border-[#E4DFD6] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-[#6B635B]">
                  <span>Схема зʼєднання</span>
                  <span>Шип-паз та ластівчин хвіст</span>
                </div>
                <svg
                  viewBox="0 0 360 110"
                  className="w-full h-24 stroke-[#191816] fill-none"
                  strokeWidth="1.25"
                  aria-label="Схема столярних зʼєднань шип-паз і ластівчин хвіст"
                >
                  {/* Left: Mortise and Tenon */}
                  <rect x="20" y="24" width="60" height="62" stroke="#6B635B" strokeDasharray="3 3" />
                  <path d="M80 42 H112 V68 H80" fill="#EFECE6" stroke="#191816" />
                  <rect x="112" y="24" width="38" height="62" fill="#F9F8F6" stroke="#191816" />
                  <rect x="122" y="42" width="18" height="26" stroke="#283D32" strokeWidth="1.5" />
                  <text x="20" y="102" className="fill-[#6B635B] stroke-none text-[10px]">
                    01. Шип-паз на клинах
                  </text>

                  {/* Right: Dovetail */}
                  <path
                    d="M210 24 H285 L278 40 L292 48 L278 58 L292 68 L278 78 L285 86 H210 Z"
                    fill="#EFECE6"
                    stroke="#191816"
                  />
                  <path
                    d="M292 24 H340 V86 H285 L278 78 L292 68 L278 58 L292 48 L278 40 L285 24 Z"
                    fill="#F9F8F6"
                    stroke="#283D32"
                  />
                  <text x="210" y="102" className="fill-[#6B635B] stroke-none text-[10px]">
                    02. Відкритий ластівчин хвіст
                  </text>
                </svg>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-8">
            <div className="divide-y divide-[#DFD9CE] border-y border-[#DFD9CE]">
              {siteContent.craftSteps.map((step) => (
                <div key={step.number} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-4 flex items-baseline gap-2.5">
                    <span className="text-sm font-semibold text-[#283D32] tabular-nums">
                      {step.number}
                    </span>
                    <h3 className="text-base font-semibold text-[#191816]">{step.title}</h3>
                  </div>
                  <p className="sm:col-span-8 text-sm text-[#524C45] leading-relaxed">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Attributable Testimonial adjacent to craft claims */}
            <figure className="bg-white border border-[#E4DFD6] rounded-lg p-6 sm:p-7 space-y-4">
              <blockquote className="font-display text-lg sm:text-xl text-[#191816] leading-relaxed">
                «{siteContent.testimonialQuote}»
              </blockquote>
              <figcaption className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F0ECE4] text-xs text-[#6B635B]">
                <div>
                  <span className="font-semibold text-[#191816]">{siteContent.testimonialAuthor}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{siteContent.testimonialRole}</span>
                </div>
                <span>{siteContent.testimonialPiece}</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Wood Species Explorer */}
        <div id="materials" className="pt-8 border-t border-[#DFD9CE] space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#6B635B]">{siteContent.materialsEyebrow}</p>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#191816]">
                {siteContent.materialsTitle}
              </h3>
            </div>

            <div
              role="tablist"
              aria-label="Вибір породи дерева"
              className="flex flex-wrap items-center gap-1.5 p-1 bg-[#E7E2D8] rounded-lg"
            >
              {WOOD_SPECIES.map((wood) => {
                const isActive = wood.id === activeWood.id;
                return (
                  <button
                    key={wood.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedWoodId(wood.id)}
                    className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#191816] shadow-xs'
                        : 'text-[#524C45] hover:text-[#191816]'
                    }`}
                  >
                    {wood.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Wood Detail Panel */}
          <div className="bg-white border border-[#E4DFD6] rounded-lg p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-4">
              <div
                className="aspect-[4/3] rounded-md border border-black/10 relative overflow-hidden p-4 flex items-end"
                style={{ backgroundColor: activeWood.toneHex }}
              >
                <svg
                  viewBox="0 0 240 160"
                  className="absolute inset-0 w-full h-full opacity-35"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0,25 C60,18 140,35 240,22 M0,55 C80,48 160,65 240,50 M0,88 C70,80 150,98 240,85 M0,122 C90,115 170,132 240,118"
                    fill="none"
                    stroke={activeWood.grainHex}
                    strokeWidth="2.5"
                  />
                </svg>
                <span className="relative z-10 text-xs font-medium text-white bg-black/45 px-2.5 py-1 rounded-sm">
                  {activeWood.origin}
                </span>
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              <div className="space-y-1">
                <h4 className="font-display text-2xl font-semibold text-[#191816]">
                  {activeWood.name}
                </h4>
                <p className="text-xs text-[#6B635B] tabular-nums">
                  Твердість: {activeWood.hardness}
                </p>
              </div>

              <p className="text-sm sm:text-base text-[#524C45] leading-relaxed">
                {activeWood.character}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#F0ECE4] text-xs sm:text-sm">
                <div>
                  <span className="block text-[#6B635B] mb-0.5">Найкраще підходить для</span>
                  <span className="font-medium text-[#191816]">{activeWood.bestFor}</span>
                </div>
                <div>
                  <span className="block text-[#6B635B] mb-0.5">Догляд у домі</span>
                  <span className="font-medium text-[#191816]">{activeWood.careTip}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
