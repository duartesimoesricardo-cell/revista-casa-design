import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { AppPage } from '../types';
import { ContactSection } from './ContactSection';

interface AboutViewProps {
  onNavigate: (page: AppPage) => void;
}

export function AboutView({ onNavigate }: AboutViewProps) {
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <div id="page-about" className="relative flex-1 overflow-hidden bg-[#F7F4ED]">
      {/* Architectural 64% photo / 36% warm alabaster split */}
      <div className="absolute inset-0 z-0 pointer-events-none flex" aria-hidden="true">
        <div className="w-full md:w-[64%] h-full relative bg-[#292524]">
          {!photoFailed ? (
            <img
              src="/assets/aistudio/fundo-revista_6381fdb2.webp"
              alt=""
              referrerPolicy="no-referrer"
              decoding="async"
              onLoad={() => setPhotoLoaded(true)}
              onError={() => setPhotoFailed(true)}
              className={`w-full h-full object-cover object-center transition-opacity duration-500 ${
                photoLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#2B2623] via-[#1F1C19] to-[#3A2E20] flex items-center justify-center">
              <svg
                className="w-4/5 h-4/5 opacity-20"
                viewBox="0 0 800 900"
                fill="none"
                preserveAspectRatio="xMidYMid meet"
              >
                <rect x="80" y="80" width="640" height="740" stroke="#E6DECB" strokeWidth="1" />
                <line x1="80" y1="300" x2="720" y2="300" stroke="#D49E56" strokeWidth="1" />
                <line x1="400" y1="80" x2="400" y2="820" stroke="#E6DECB" strokeWidth="0.8" />
                <circle cx="400" cy="520" r="140" stroke="#D49E56" strokeWidth="1" />
              </svg>
            </div>
          )}
          {/* Mobile legibility scrim */}
          <div className="md:hidden absolute inset-0 bg-[#F7F4ED]/88" />
        </div>
        <div className="hidden md:block w-[36%] h-full bg-[#F7F4ED] shrink-0" />
      </div>

      {/* Content Zone (36% right column on desktop, full width on mobile) */}
      <div className="relative z-10 w-full md:w-[36%] md:ml-[64%] px-4 sm:px-8 pt-10 pb-8">
        <section id="institucional" className="space-y-6">
          <div className="border-b border-[#E6DECB] pb-4">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-4 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Voltar ao Início</span>
            </button>
          </div>

          <article className="space-y-4 max-w-prose">
            <p className="text-xs uppercase tracking-[0.22em] font-semibold text-[#7D581B]">
              Quem Somos
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-editorial text-[#1C1917] leading-snug text-balance">
              Mais do que espaços, histórias que merecem ser contadas.
            </h1>

            <p className="text-sm text-[#44403C] leading-relaxed first-letter:text-5xl first-letter:font-editorial first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-0.5 first-letter:text-[#7D581B]">
              A Revista <strong className="font-semibold text-[#1C1917]">Casa &amp; Design</strong>{' '}
              nasceu em Pelotas, em 2026, com o propósito de valorizar a arquitetura, o design, os
              interiores, a construção civil e o mercado imobiliário, dando visibilidade aos talentos,
              às ideias e às iniciativas que transformam o Sul do Brasil.
            </p>

            <p className="text-sm text-[#44403C] leading-relaxed">
              Com curadoria própria e um olhar contemporâneo, conectamos profissionais, marcas,
              projetos e pessoas que compartilham uma mesma visão: a de que a arquitetura e o design
              são capazes de transformar não apenas espaços, mas também experiências e modos de viver.
            </p>

            <p className="text-sm text-[#44403C] leading-relaxed">
              Nossas páginas percorrem diferentes universos, da arquitetura autoral ao patrimônio
              histórico, da inovação à gastronomia, das tendências às histórias de quem empreende e
              constrói o futuro da nossa região.
            </p>

            <p className="text-sm text-[#44403C] leading-relaxed">
              Com edições bimestrais, distribuição gratuita e direcionada, presença digital e
              experiências presenciais, a{' '}
              <strong className="font-semibold text-[#1C1917]">Casa &amp; Design</strong> se
              consolida como uma plataforma de conteúdo, relacionamento e conexão entre
              profissionais, marcas e um público que valoriza qualidade, estética e autenticidade.
            </p>

            <p className="text-sm text-[#44403C] leading-relaxed">
              Nascemos em Pelotas e ampliamos nossas fronteiras, chegando a Rio Grande e
              fortalecendo nossa presença na região Sul.
            </p>

            <p className="text-sm text-[#44403C] leading-relaxed">
              Acreditamos no potencial de quem cria aqui, na riqueza da nossa identidade e na
              importância de contar histórias locais com a relevância que elas merecem.
            </p>

            <p className="text-xs font-semibold uppercase tracking-wider text-[#7D581B] pt-3 border-t border-[#E6DECB]">
              Casa &amp; Design — Um olhar sobre o que construímos, criamos e vivemos.
            </p>
          </article>
        </section>

        <ContactSection compact />
      </div>
    </div>
  );
}
