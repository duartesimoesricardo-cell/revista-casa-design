import { useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import edicao01Thumb from '../assets/media/edicao-01-thumb.jpg';
import edicao02Thumb from '../assets/media/edicao-02-thumb.jpg';
import edicao03Thumb from '../assets/media/edicao-03-thumb.jpg';
import heroDesktop from '../assets/media/hero-desktop.jpg';
import heroMobile from '../assets/media/hero-mobile.jpg';
import { ORDERED_EDITIONS } from '../data/editions';
import type { AppPage } from '../types';
import { Amp } from './Ampersand';
import { ContactSection } from './ContactSection';

const EDITION_THUMBS: Record<1 | 2 | 3, string> = {
  1: edicao01Thumb,
  2: edicao02Thumb,
  3: edicao03Thumb,
};

interface HomeViewProps {
  onNavigate: (page: AppPage) => void;
  onOpenEditionSummary: (editionId: 1 | 2 | 3) => void;
}

export function HomeView({ onNavigate, onOpenEditionSummary }: HomeViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);

  const scrollToContact = () => {
    const el = document.getElementById('contacto-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Full Banner Branco — Topo (abaixo do cabeçalho) */}
      <section
        aria-label="Full banner comercial"
        className="w-full bg-white border-b border-[#E6DECB] shadow-[0_6px_22px_-12px_rgba(28,25,23,0.14)]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 md:py-4 min-h-[144px] md:min-h-[104px] flex flex-col md:flex-row items-center justify-center md:justify-between gap-3.5 md:gap-6 text-center md:text-left">
          <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-5">
            <div className="inline-flex items-center justify-center md:justify-start gap-2.5">
              <span className="h-5 w-1 rounded-full bg-[#7D581B] hidden md:block" aria-hidden="true" />
              <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.24em] font-semibold text-[#7D581B]">
                Full Banner · Vitrine Editorial
              </span>
            </div>

            <div className="space-y-0.5">
              <p className="text-base sm:text-lg lg:text-xl font-bold font-editorial text-[#1C1917] leading-snug">
                Destaque sua marca na <span className="text-[#7D581B]">Casa <Amp /> Design</span>
              </p>
              <p className="text-xs text-[#57534E] leading-relaxed">
                Espaço publicitário premium para arquitetura, decoração e empreendimentos no Sul do RS.
              </p>
            </div>
          </div>

          <a
            href="#contacto-section"
            onClick={(e) => {
              e.preventDefault();
              scrollToContact();
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1C1917] hover:bg-[#332E2A] text-white rounded-lg text-[11px] sm:text-xs font-semibold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0"
          >
            <span>Anunciar Aqui</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Hero Section — Quadrada no mobile, panorâmica no desktop */}
      <section
        id="inicio"
        className="relative w-full aspect-square md:aspect-auto md:min-h-[64vh] lg:min-h-[68vh] flex items-center justify-center text-center px-4 sm:px-8 py-6 md:py-20 overflow-hidden bg-[#1C1917]"
      >
        {!heroFailed ? (
          <img
            src={heroDesktop}
            srcSet={`${heroMobile} 960w, ${heroDesktop} 1920w`}
            sizes="100vw"
            width={1920}
            height={1280}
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

        <div className="relative z-20 max-w-3xl mx-auto space-y-3 sm:space-y-6 text-white">
          <p className="text-[10px] sm:text-xs uppercase tracking-[0.22em] sm:tracking-[0.28em] font-semibold text-[#F3DBB3]">
            Arquitetura <span aria-hidden="true">·</span> Design{' '}
            <span aria-hidden="true">·</span> Estilo de Vida
          </p>

          <h1 className="text-2xl sm:text-5xl lg:text-6xl font-bold font-editorial leading-[1.12] text-[#FDFBF7] text-balance">
            Um olhar sofisticado, atual e atemporal sobre o morar
          </h1>

          <p className="text-xs sm:text-base text-stone-200 leading-relaxed max-w-2xl mx-auto">
            A <strong className="font-semibold text-white">Casa <Amp /> Design</strong> reúne
            arquitetura, design e estilo de vida em uma plataforma editorial de excelência. Explore
            as nossas edições e inspire-se.
          </p>

          <div className="pt-1 sm:pt-3 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
            <a
              href="/edicoes"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('editions');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-7 sm:py-3.5 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-[11px] sm:text-xs font-semibold tracking-wider uppercase transition-colors shadow-lg whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Ir para as Edições</span>
            </a>
            <a
              href="/quem-somos"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('about');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-6 sm:py-3.5 bg-white/10 hover:bg-white/20 text-white border border-white/30 rounded-lg text-[11px] sm:text-xs font-semibold tracking-wider uppercase transition-colors backdrop-blur-sm whitespace-nowrap shrink-0"
            >
              <span>Quem Somos</span>
            </a>
          </div>
        </div>
      </section>

      {/* Circular Editions Strip — inspirado em galeria editorial com destaque colorido e acesso direto ao sumário */}
      <section
        aria-labelledby="home-editions-heading"
        className="max-w-7xl mx-auto px-4 sm:px-8 pt-16 pb-10 w-full"
      >
        <div className="relative flex items-start justify-center gap-6 sm:gap-12 md:gap-16 lg:gap-20 flex-wrap sm:flex-nowrap">
          {/* Connecting hairline behind the circles */}
          <div
            aria-hidden="true"
            className="hidden sm:block absolute left-0 right-0 top-[4.5rem] md:top-[5rem] h-px bg-[#D8CEBC]"
          />

          {ORDERED_EDITIONS.map((edition) => {
            const isFeatured = Boolean(edition.featured);
            return (
              <a
                key={edition.id}
                href={`/edicoes/edicao-0${edition.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenEditionSummary(edition.id);
                }}
                aria-label={`Abrir sumário da ${edition.title}`}
                className="group relative z-10 flex flex-col items-center text-center focus:outline-none shrink-0"
              >
                <span
                  className={`block w-28 h-28 sm:w-36 sm:h-36 md:w-40 md:h-40 rounded-full overflow-hidden p-1 bg-[#F7F4ED] transition-transform duration-300 group-hover:scale-105 group-focus-visible:scale-105 ${
                    isFeatured
                      ? 'ring-2 ring-[#8C6424]/70 shadow-[0_14px_30px_-14px_rgba(140,100,36,0.45)]'
                      : 'ring-1 ring-[#D8CEBC] group-hover:ring-[#8C6424]/60 shadow-[0_10px_24px_-14px_rgba(28,25,23,0.3)]'
                  }`}
                >
                  <img
                    src={EDITION_THUMBS[edition.id]}
                    width={480}
                    height={480}
                    loading="lazy"
                    alt={`Capa da ${edition.title}`}
                    className={`w-full h-full object-cover rounded-full transition-all duration-500 ${
                      isFeatured
                        ? 'grayscale-0'
                        : 'grayscale contrast-[1.06] group-hover:grayscale-0 group-focus-visible:grayscale-0'
                    }`}
                  />
                </span>

                <span
                  className={`mt-4 text-xs sm:text-[13px] font-bold uppercase tracking-[0.16em] transition-colors ${
                    isFeatured
                      ? 'text-[#1C1917] group-hover:text-[#7D581B]'
                      : 'text-[#44403C] group-hover:text-[#7D581B]'
                  }`}
                >
                  {edition.numberLabel}
                </span>
                <span className="mt-1 text-[11px] text-[#78716C] group-hover:text-[#57534E] transition-colors">
                  {edition.dateLabel}
                </span>
              </a>
            );
          })}
        </div>

        {/* Centered Editorial Title flanked by hairlines */}
        <div className="mt-12 sm:mt-14 flex items-center justify-center gap-4 sm:gap-7 max-w-2xl mx-auto">
          <span aria-hidden="true" className="h-px flex-1 bg-[#D8CEBC]" />
          <h2
            id="home-editions-heading"
            className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[#57534E] whitespace-nowrap"
          >
            Nossas <span className="text-[#1C1917]">Edições</span>
          </h2>
          <span aria-hidden="true" className="h-px flex-1 bg-[#D8CEBC]" />
        </div>

        <p className="mt-3 text-center text-xs sm:text-sm text-[#57534E] max-w-lg mx-auto">
          Clique em uma capa para abrir diretamente o sumário e iniciar a leitura gratuita.
        </p>

        <div className="mt-5 flex justify-center">
          <a
            href="/edicoes"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('editions');
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#7D581B] hover:text-[#1C1917] transition-colors"
          >
            <span>Ver arquivo completo</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </section>

      <ContactSection />
    </div>
  );
}
