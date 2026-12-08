import { Instagram, Mail, Phone } from 'lucide-react';
import { Amp } from './Ampersand';

interface ContactSectionProps {
  compact?: boolean;
}

export function ContactSection({ compact = false }: ContactSectionProps) {
  return (
    <section
      id="contacto-section"
      aria-labelledby="contact-heading"
      className={compact ? 'w-full pt-6 pb-8' : 'max-w-5xl mx-auto px-4 sm:px-6 py-14 w-full'}
    >
      <div
        className={`bg-[#FBF9F5] border border-[#E6DECB] rounded-xl text-center space-y-4 ${
          compact ? 'p-6' : 'p-8 sm:p-10 max-w-2xl mx-auto'
        }`}
      >
        <p className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#7D581B]">
          Comercial <Amp /> Editorial
        </p>
        <h2
          id="contact-heading"
          className="text-xl sm:text-2xl font-bold font-editorial text-[#1C1917]"
        >
          Canais Oficiais <Amp /> Anúncios
        </h2>
        <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed max-w-lg mx-auto">
          Interessado em divulgar o seu projeto ou marca na nossa plataforma editorial? Entre em
          contato conosco através dos nossos canais:
        </p>

        <div className="pt-2 border-t border-[#E6DECB] flex flex-col sm:flex-row flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs font-medium text-[#1C1917]">
          <a
            href="https://instagram.com/revistacasaedesignoficial"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 hover:text-[#7D581B] transition-colors py-1"
          >
            <Instagram className="w-4 h-4 text-[#7D581B]" aria-hidden="true" />
            <span>@revistacasaedesignoficial</span>
          </a>
          <a
            href="mailto:comercial@revistacasaedesign.com.br"
            className="inline-flex items-center gap-2 hover:text-[#7D581B] transition-colors py-1"
          >
            <Mail className="w-4 h-4 text-[#7D581B]" aria-hidden="true" />
            <span>comercial@revistacasaedesign.com.br</span>
          </a>
          <a
            href="tel:53999992907"
            className="inline-flex items-center gap-2 hover:text-[#7D581B] transition-colors py-1 font-tabular"
          >
            <Phone className="w-4 h-4 text-[#7D581B]" aria-hidden="true" />
            <span>(53) 99999-2907</span>
          </a>
        </div>
      </div>
    </section>
  );
}
