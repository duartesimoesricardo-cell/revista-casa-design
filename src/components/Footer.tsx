import { Instagram, Mail, Phone } from 'lucide-react';
import type { LegalTab } from '../types';
import { Amp } from './Ampersand';

interface FooterProps {
  onOpenLegal: (tab: LegalTab) => void;
}

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer className="bg-[#1C1917] text-[#F7F4ED] border-t border-[#E6DECB]/20 py-12 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-start text-center md:text-left">
        <div className="space-y-2.5">
          <h2 className="font-editorial text-2xl font-bold tracking-tight text-white">
            Casa <Amp className="text-[#D49E56] font-normal" />{' '}
            <span className="text-[#D49E56]">Design</span>
          </h2>
          <p className="text-xs text-stone-300 leading-relaxed max-w-xs mx-auto md:mx-0">
            Arquitetura, design e estilo de vida em uma plataforma editorial de excelência.
          </p>
          <div className="text-[11px] text-stone-300 space-y-1 pt-1">
            <p>
              <strong className="text-stone-100">Publicação:</strong> Revista Casa <Amp /> Design
              (Editorial Digital)
            </p>
            <p>
              <strong className="text-stone-100">Atuação:</strong> Pelotas e Rio Grande · RS, Brasil
            </p>
            <p className="text-stone-400">
              Conteúdo protegido pela Lei de Direitos Autorais (Lei nº 9.610/1998).
            </p>
          </div>
        </div>

        <div className="space-y-2 text-xs text-stone-200">
          <p className="font-semibold text-[#E2B46A] uppercase tracking-widest text-[11px] mb-2">
            Contato Comercial <Amp /> LGPD
          </p>
          <p>
            <a
              href="https://instagram.com/revistacasaedesignoficial"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 hover:text-[#E2B46A] transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-[#E2B46A]" aria-hidden="true" />
              <span>@revistacasaedesignoficial</span>
            </a>
          </p>
          <p>
            <a
              href="mailto:comercial@revistacasaedesign.com.br"
              className="inline-flex items-center gap-2 hover:text-[#E2B46A] transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[#E2B46A]" aria-hidden="true" />
              <span>comercial@revistacasaedesign.com.br</span>
            </a>
          </p>
          <p>
            <a
              href="tel:53999992907"
              className="inline-flex items-center gap-2 hover:text-[#E2B46A] transition-colors font-tabular"
            >
              <Phone className="w-3.5 h-3.5 text-[#E2B46A]" aria-hidden="true" />
              <span>(53) 99999-2907</span>
            </a>
          </p>
        </div>

        <div className="text-xs text-stone-300 md:text-right space-y-3">
          <div>
            <p>© 2026 Casa <Amp /> Design.</p>
            <p className="mt-0.5 text-stone-300">Todos os direitos reservados.</p>
          </div>
          <nav
            aria-label="Documentos legais e preferências"
            className="flex flex-wrap justify-center md:justify-end gap-x-4 gap-y-2"
          >
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="text-[#F3DBB3] hover:underline whitespace-nowrap"
            >
              Política de Privacidade
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('cookies')}
              className="text-[#F3DBB3] hover:underline whitespace-nowrap"
            >
              Preferências de Cookies
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="text-[#F3DBB3] hover:underline whitespace-nowrap"
            >
              Termos de Uso
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('refund')}
              className="text-[#F3DBB3] hover:underline whitespace-nowrap"
            >
              Reembolso
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('rights')}
              className="text-[#F3DBB3] hover:underline whitespace-nowrap"
            >
              Direitos <Amp /> Acessibilidade
            </button>
          </nav>
        </div>
      </div>
    </footer>
  );
}
