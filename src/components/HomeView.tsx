import { useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import aboutDesktop from '../assets/media/about-desktop.jpg';
import aboutMobile from '../assets/media/about-mobile.jpg';
import heroDesktop from '../assets/media/hero-desktop.jpg';
import heroMobile from '../assets/media/hero-mobile.jpg';
import { ORDERED_EDITIONS } from '../data/editions';
import type { AppPage } from '../types';
import { Amp } from './Ampersand';
import { ContactSection } from './ContactSection';

interface HomeViewProps {
  onNavigate: (page: AppPage) => void;
  onOpenEditionSummary: (editionId: 1 | 2 | 3) => void;
}

export function HomeView({ onNavigate, onOpenEditionSummary }: HomeViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const [spotlightFailed, setSpotlightFailed] = useState(false);

  const featuredEdition = ORDERED_EDITIONS[0];

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section
        id="inicio"
        className="relative w-full min-h-[74vh] flex items-center justify-center text-center px-4 sm:px-8 py-20 overflow-hidden bg-[#1C1917]"
      >
        {!heroFailed ? (
          <img
            src={heroDesktop}
            srcSet={`${heroMobile} 960w, ${heroDesktop} 1920w`}
            sizes="100vw"
            alt="Residência contemporânea em concreto aparente e madeira retratada na Casa & Design"
            referrerPolicy="no-referrer"
            fetchPriority="high"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-[center_42%] brightness-[0.76] contrast-[1.04]"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#292524] via-[#1C1917] to-[#2B2115]"
          />
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/75 z-10"
        />

        <div className="relative z-20 max-w-3xl mx-auto space-y-6 text-white">
          <p className="text-xs uppercase tracking-[0.28em] font-semibold text-[#F3DBB3]">
            Arquitetura <span aria-hidden="true">·</span> Design{' '}
            <span aria-hidden="true">·</span> Estilo de Vida
          </p>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-bold font-editorial leading-[1.12] text-[#FDFBF7] text-balance">
            Um olhar sofisticado, atual e atemporal sobre o morar
          </h1>

          <p className="text-sm sm:text-base text-stone-200 leading-relaxed max-w-2xl mx-auto">
            A <strong className="font-semibold text-white">Casa <Amp /> Design</strong> reúne
            arquitetura, design e estilo de vida em uma plataforma editorial de excelência. Explore
            as nossas edições e inspire-se.
          </p>

          <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('editions')}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#8C6424] hover:bg-[#75521B] text-white rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors shadow-lg whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Ir para as Edições</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="inline-flex items-center gap-2 px-6 py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/30 rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors backdrop-blur-sm whitespace-nowrap shrink-0"
            >
              <span>Quem Somos</span>
            </button>
          </div>
        </div>
      </section>

      {/* Curatorial Editorial Highlight Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-14 pb-4 w-full">
        <div className="border-y border-[#E6DECB] py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4">
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E6DECB] bg-[#EBE6DF]">
              {!spotlightFailed ? (
                <img
                  src={aboutDesktop}
                  srcSet={`${aboutMobile} 900w, ${aboutDesktop} 1440w`}
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  alt="Residência com revestimento em pedra natural e madeira à beira do lago"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setSpotlightFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-[#EBE6DF]" aria-hidden="true" />
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs uppercase tracking-[0.22em] font-semibold text-[#7D581B]">
              {featuredEdition.numberLabel} <span aria-hidden="true">·</span>{' '}
              {featuredEdition.dateLabel}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold font-editorial text-[#1C1917] text-balance">
              {featuredEdition.shortTitle}
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed">
              {featuredEdition.description}
            </p>
          </div>

          <div className="lg:col-span-3 flex flex-col sm:flex-row lg:justify-end gap-3">
            <button
              type="button"
              onClick={() => onOpenEditionSummary(featuredEdition.id)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0"
            >
              <span>Ler Edição 03</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <ContactSection />
    </div>
  );
}
