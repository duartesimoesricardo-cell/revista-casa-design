import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { X } from 'lucide-react';
import type { LegalTab } from '../types';
import { Amp } from './Ampersand';

interface LegalModalProps {
  isOpen: boolean;
  activeTab: LegalTab;
  analyticsEnabled: boolean;
  onSelectTab: (tab: LegalTab) => void;
  onSavePreferences: (analyticsAllowed: boolean) => void;
  onAcceptAll: () => void;
  onClose: () => void;
}

const TAB_TITLES: Record<LegalTab, string> = {
  privacy: 'Política de Privacidade (LGPD)',
  cookies: 'Política de Cookies e Terceiros',
  terms: 'Termos de Uso e Legislação Local',
  refund: 'Política de Reembolso (CDC)',
  rights: 'Direito de Imagem e Acessibilidade',
};

const TABS: { id: LegalTab; label: string }[] = [
  { id: 'privacy', label: 'Privacidade' },
  { id: 'cookies', label: 'Cookies' },
  { id: 'terms', label: 'Termos de Uso' },
  { id: 'refund', label: 'Reembolso' },
  { id: 'rights', label: 'Direitos e Acessibilidade' },
];

export function LegalModal({
  isOpen,
  activeTab,
  analyticsEnabled,
  onSelectTab,
  onSavePreferences,
  onAcceptAll,
  onClose,
}: LegalModalProps) {
  const [analyticsDraft, setAnalyticsDraft] = useState(analyticsEnabled);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setAnalyticsDraft(analyticsEnabled);
  }, [analyticsEnabled, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      previousFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  const handleTabKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIndex =
      e.key === 'ArrowRight' ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    onSelectTab(TABS[nextIndex].id);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[88vh] overflow-y-auto space-y-5"
      >
        <button
          ref={closeButtonRef}
          type="button"
          onClick={onClose}
          aria-label="Fechar janela de documentos legais"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EBE6DF] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7D581B]">
            Transparência, Privacidade <Amp /> Condições
          </p>
          <h2
            id="legal-modal-title"
            className="text-2xl font-bold font-editorial text-[#1C1917] mt-1 pr-8"
          >
            {TAB_TITLES[activeTab]}
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Seções legais e de acessibilidade"
          className="flex flex-wrap gap-2 border-b border-[#E6DECB] pb-3 text-xs font-semibold"
        >
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`legal-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`legal-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onSelectTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`px-3.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-[#1C1917] text-[#F7F4ED]'
                    : 'bg-[#EBE6DF] text-[#1C1917] hover:bg-[#DDD5C7]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'privacy' && (
          <div
            id="legal-panel-privacy"
            role="tabpanel"
            aria-labelledby="legal-tab-privacy"
            className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed"
          >
            <p>
              <strong className="text-[#1C1917]">1. Controlador e Publicação:</strong> Esta
              plataforma é mantida pela publicação editorial{' '}
              <strong>Revista Casa <Amp /> Design</strong>, com atuação em Pelotas e Rio Grande ·
              RS, Brasil.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Minimização de Dados:</strong> Coletamos apenas
              o estritamente necessário no formulário de identificação do leitor: nome completo e
              número de telefone com DDD, sem solicitar CPF, endereço ou dados sensíveis.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Finalidade e Base Legal (LGPD):</strong> Nos
              termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018), os dados são tratados
              para liberar o acesso gratuito às edições digitais e enviar avisos de novas edições
              mediante consentimento expresso.
            </p>
            <p>
              <strong className="text-[#1C1917]">4. Armazenamento, Retenção e Segurança:</strong> Os
              dados são validados pelo servidor, armazenados em infraestrutura protegida (Supabase)
              e vinculados a cookie de sessão assinado (<code className="font-tabular">HttpOnly</code>
              ). Mantemos o registro somente enquanto houver interesse no acesso ou até solicitação
              de exclusão. Nunca comercializamos dados com terceiros.
            </p>
            <p>
              <strong className="text-[#1C1917]">5. Direitos do Titular e Encarregado (DPO):</strong>{' '}
              Para confirmar, corrigir, exportar, revogar o consentimento ou solicitar a exclusão
              definitiva dos seus dados (Art. 18 da LGPD), escreva para{' '}
              <a
                href="mailto:comercial@revistacasaedesign.com.br"
                className="text-[#7D581B] font-semibold underline"
              >
                comercial@revistacasaedesign.com.br
              </a>{' '}
              ou ligue para{' '}
              <a href="tel:53999992907" className="text-[#7D581B] font-semibold underline">
                (53) 99999-2907
              </a>
              .
            </p>
          </div>
        )}

        {activeTab === 'cookies' && (
          <div
            id="legal-panel-cookies"
            role="tabpanel"
            aria-labelledby="legal-tab-cookies"
            className="space-y-4 text-xs sm:text-sm text-[#44403C] leading-relaxed"
          >
            <p>
              <strong className="text-[#1C1917]">1. Cookies Estritamente Necessários:</strong>{' '}
              Utilizamos o cookie de sessão <code className="font-tabular">cd_reader_session</code>{' '}
              (<code className="font-tabular">HttpOnly</code>, <code className="font-tabular">Secure</code>) apenas para manter sua identificação ativa durante a leitura, além de registro local (<code className="font-tabular">casa_design_cookie_consent_v1</code>) para lembrar sua escolha de privacidade.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Cookies Analíticos (Opt-in):</strong> O Google
              Analytics (<code className="font-tabular">G-RBHP2H96KJ</code>) opera com{' '}
              <code className="font-tabular">anonymize_ip: true</code> e sinais publicitários
              bloqueados, sendo carregado exclusivamente após sua permissão expressa.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Recursos e Links de Terceiros:</strong> Não
              incorporamos players ocultos nem rastreadores comerciais de terceiros. Links externos
              (como o perfil oficial no Instagram) e carregamento de fontes web seguem as políticas
              de privacidade dos respectivos provedores.
            </p>
            <div className="p-4 rounded-lg bg-[#F7F4ED] border border-[#E6DECB] space-y-3">
              <p className="font-semibold text-[#1C1917]">Preferências de Cookies e Analytics</p>
              <label
                htmlFor="legal-analytics-toggle"
                className="flex items-center gap-2.5 text-xs text-[#1C1917] cursor-pointer"
              >
                <input
                  id="legal-analytics-toggle"
                  type="checkbox"
                  checked={analyticsDraft}
                  onChange={(e) => setAnalyticsDraft(e.target.checked)}
                  className="w-4 h-4 rounded border-[#C9BEAA] accent-[#7D581B]"
                />
                <span>Permitir cookies analíticos de audiência (Google Analytics)</span>
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSavePreferences(analyticsDraft);
                    onClose();
                  }}
                  className="px-4 py-2 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Salvar Preferências
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAcceptAll();
                    onClose();
                  }}
                  className="px-4 py-2 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Aceitar Todos os Cookies
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'terms' && (
          <div
            id="legal-panel-terms"
            role="tabpanel"
            aria-labelledby="legal-tab-terms"
            className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed"
          >
            <p>
              <strong className="text-[#1C1917]">1. Propriedade Intelectual:</strong> Todo o
              conteúdo editorial, textos, diagramação, marcas e edições da{' '}
              <strong>Casa <Amp /> Design</strong> são protegidos pela Lei de Direitos Autorais
              (Lei nº 9.610/1998), sendo vedada a reprodução comercial ou redistribuição sem
              autorização prévia por escrito.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Uso Adequado da Plataforma:</strong> O leitor
              compromete-se a informar dados verdadeiros na identificação e a utilizar o leitor
              digital exclusivamente para consulta pessoal e leitura editorial, sem tentativa de
              automação abusiva ou extração indevida.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Responsabilidade Editorial e Anúncios:</strong>{' '}
              As matérias têm caráter informativo e curatorial, não substituindo consultoria técnica
              de arquitetura ou engenharia. Produtos, serviços e ofertas divulgados por parceiros e
              anunciantes são de responsabilidade exclusiva dos respectivos anunciantes.
            </p>
            <p>
              <strong className="text-[#1C1917]">4. Legislação Aplicável e Foro:</strong> Estes
              termos são regidos pelas leis da República Federativa do Brasil, incluindo o Marco
              Civil da Internet (Lei nº 12.965/2014), elegendo-se o foro da Comarca de Pelotas/RS,
              salvo disposições legais em favor do consumidor.
            </p>
          </div>
        )}

        {activeTab === 'refund' && (
          <div
            id="legal-panel-refund"
            role="tabpanel"
            aria-labelledby="legal-tab-refund"
            className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed"
          >
            <p>
              <strong className="text-[#1C1917]">1. Leitura Digital Gratuita:</strong> O acesso às
              edições digitais disponibilizadas nesta plataforma é integralmente gratuito mediante
              identificação do leitor, não existindo cobrança online ou assinatura recorrente no
              site.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Contratações Comerciais e Anúncios:</strong>{' '}
              Espaços publicitários, publieditoriais e encomendas de exemplares impressos tratados
              diretamente com nossa equipe têm prazos de veiculação, cancelamento e reembolso
              formalizados em proposta comercial específica.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Código de Defesa do Consumidor (CDC):</strong>{' '}
              Em eventual contratação realizada à distância, respeita-se integralmente o direito de
              arrependimento no prazo de 7 (sete) dias corridos (Art. 49 da Lei nº 8.078/1990),
              podendo a solicitação ser feita pelo e-mail{' '}
              <a
                href="mailto:comercial@revistacasaedesign.com.br"
                className="text-[#7D581B] font-semibold underline"
              >
                comercial@revistacasaedesign.com.br
              </a>
              .
            </p>
          </div>
        )}

        {activeTab === 'rights' && (
          <div
            id="legal-panel-rights"
            role="tabpanel"
            aria-labelledby="legal-tab-rights"
            className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed"
          >
            <p>
              <strong className="text-[#1C1917]">1. Direito das Imagens e Créditos:</strong> Todas
              as fotografias de arquitetura, interiores e retratos exibidos na{' '}
              <strong>Casa <Amp /> Design</strong> contam com autorização editorial dos
              responsáveis ou licenciamento correspondente. Caso identifique necessidade de crédito
              adicional ou remoção de imagem, entre em contato pelo e-mail oficial para atendimento
              imediato.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Transparência e Integridade:</strong> Não
              publicamos avaliações fictícias, depoimentos fabricados ou métricas artificiais. Todo
              o conteúdo editorial e comercial é identificado com clareza.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Compromisso com Acessibilidade:</strong>{' '}
              Seguimos as diretrizes WCAG 2.1 e a Lei Brasileira de Inclusão (Lei nº 13.146/2015),
              oferecendo atalho para o conteúdo principal, navegação integral por teclado,
              descrições alternativas em imagens e páginas e contraste legível em toda a interface.
            </p>
            <p>
              <strong className="text-[#1C1917]">4. Identificação Institucional:</strong> Revista
              Casa <Amp /> Design · Plataforma Editorial Digital · Pelotas e Rio Grande · RS, Brasil ·
              Atendimento: <span className="font-tabular">(53) 99999-2907</span> ·{' '}
              <a
                href="mailto:comercial@revistacasaedesign.com.br"
                className="text-[#7D581B] font-semibold underline"
              >
                comercial@revistacasaedesign.com.br
              </a>
              .
            </p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors"
          >
            Fechar Documento
          </button>
        </div>
      </div>
    </div>
  );
}
