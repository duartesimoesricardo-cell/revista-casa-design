import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { X } from 'lucide-react';
import type { LegalTab } from '../types';
import { ANALYTICS_MEASUREMENT_ID } from '../utils/analytics';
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
              <strong>Revista Casa <Amp /> Design</strong> ([RAZÃO SOCIAL] · CNPJ: [INSERIR CNPJ] ·
              Endereço: [INSERIR ENDEREÇO COMPLETO], Pelotas/RS, Brasil).
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Minimização de Dados:</strong> Coletamos apenas
              os dados necessários para identificação do leitor: nome completo e telefone com DDD no
              formulário, ou nome, e-mail verificado, foto de perfil e telefone (etapa posterior)
              caso opte pelo login com Google/Gmail. Não solicitamos CPF, endereço residencial ou
              dados sensíveis.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Finalidade e Base Legal (LGPD):</strong> Nos
              termos da Lei nº 13.709/2018 (LGPD), tratamos dados pessoais para: (a) liberar e
              manter o acesso gratuito às edições digitais (execução/atendimento da solicitação do
              leitor); (b) enviar avisos de novas edições e novidades somente mediante consentimento
              livre, destacado e opcional (Art. 7º, I), revogável a qualquer momento; e (c) medir
              audiência de forma agregada apenas após autorização expressa de cookies analíticos.
            </p>
            <p>
              <strong className="text-[#1C1917]">4. Operadores e Compartilhamento:</strong> Não
              vendemos dados pessoais. Para operar a plataforma, compartilhamos apenas o estritamente
              necessário com provedores técnicos: <strong>Supabase</strong> (armazenamento em banco
              de dados), <strong>Google LLC</strong> (login Google OAuth 2.0, fontes web e Google
              Analytics 4 mediante opt-in) e <strong>provedor de hospedagem/CDN</strong> (entrega
              segura do site e logs técnicos). Alguns desses serviços podem processar dados fora do
              Brasil, com salvaguardas contratuais nos termos do Art. 33 da LGPD.
            </p>
            <p>
              <strong className="text-[#1C1917]">5. Retenção e Segurança:</strong> Os dados são
              validados no servidor, vinculados a sessão assinada (<code className="font-tabular">HttpOnly</code>
              ) e protegidos por criptografia em trânsito (HTTPS). Mantemos o registro enquanto o
              acesso estiver ativo ou até solicitação de exclusão pelo titular (salvo obrigações
              legais de guarda).
            </p>
            <p>
              <strong className="text-[#1C1917]">6. Direitos do Titular e Encarregado (DPO):</strong>{' '}
              Para confirmar, corrigir, exportar, revogar o consentimento ou solicitar exclusão dos
              seus dados (Art. 18 da LGPD), contate [NOME DO ENCARREGADO/DPO] em{' '}
              <a
                href="mailto:comercial@revistacasaedesign.com.br"
                className="text-[#7D581B] font-semibold underline"
              >
                comercial@revistacasaedesign.com.br
              </a>{' '}
              ou{' '}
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
              (<code className="font-tabular">HttpOnly</code>, <code className="font-tabular">Secure</code>, validade de até 30 dias) para manter sua identificação ativa, o cookie temporário{' '}
              <code className="font-tabular">oauth_state_nonce</code> (<code className="font-tabular">HttpOnly</code>, 10 minutos) para segurança do login Google e o registro local{' '}
              <code className="font-tabular">casa_design_cookie_consent_v1</code> para lembrar sua
              escolha de privacidade.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Cookies Analíticos (Opt-in):</strong> O Google
              Analytics 4 (<code className="font-tabular">{ANALYTICS_MEASUREMENT_ID}</code>, cookies{' '}
              <code className="font-tabular">_ga</code> e <code className="font-tabular">_ga_*</code>)
              opera com Consent Mode v2 (negado por padrão),{' '}
              <code className="font-tabular">anonymize_ip: true</code> e sinais publicitários
              desativados. O script só é carregado após permissão expressa e, ao revogar, os cookies
              analíticos são removidos.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Terceiros e Recursos Externos:</strong> Não
              utilizamos Meta Pixel, mapas de calor, chat de terceiros ou rastreadores de
              publicidade comportamental. O carregamento de fontes web (Google Fonts) e links
              externos (como Instagram) seguem as políticas dos respectivos provedores.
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
                    onSavePreferences(false);
                    onClose();
                  }}
                  className="px-4 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Apenas Essenciais
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAcceptAll();
                    onClose();
                  }}
                  className="px-4 py-2 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Aceitar Todos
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
              <strong className="text-[#1C1917]">2. Uso Adequado e Colaborações (UGC):</strong> O
              site não possui upload público de arquivos nem comentários abertos. O leitor
              compromete-se a informar dados verdadeiros na identificação e a não realizar extração
              automatizada ou uso indevido. Materiais enviados por e-mail ou canais oficiais por
              parceiros, arquitetos e leitores (fotos, textos, releases) devem ser de autoria ou
              licenciamento legítimo do remetente, que responde integralmente por eventuais
              reclamações de terceiros ([REVISÃO JURÍDICA: extensão da licença de uso editorial]).
            </p>
            <p>
              <strong className="text-[#1C1917]">
                3. Notificação e Remoção (Notice-and-Takedown):
              </strong>{' '}
              Titulares que identifiquem uso não autorizado de imagem, texto ou obra protegida podem
              solicitar análise e retirada enviando notificação para{' '}
              <a
                href="mailto:comercial@revistacasaedesign.com.br?subject=%5BRemo%C3%A7%C3%A3o%20%2F%20Direitos%20Autorais%5D%20Casa%20%26%20Design"
                className="text-[#7D581B] font-semibold underline"
              >
                comercial@revistacasaedesign.com.br
              </a>{' '}
              contendo: identificação do solicitante, indicação da edição/página exata, comprovação
              de titularidade e pedido objetivo. Prazo estimado de resposta: [INSERIR PRAZO — ex.:
              5 dias úteis].
            </p>
            <p>
              <strong className="text-[#1C1917]">4. Responsabilidade Editorial e Anúncios:</strong>{' '}
              As matérias têm caráter informativo e curatorial, não substituindo consultoria técnica
              de arquitetura ou engenharia. Produtos, serviços e ofertas divulgados por parceiros e
              anunciantes são de responsabilidade exclusiva dos respectivos anunciantes.
            </p>
            <p>
              <strong className="text-[#1C1917]">5. Legislação Aplicável e Foro:</strong> Estes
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
              identificação do leitor. Atualmente não há planos pagos, checkout online ou assinatura
              recorrente no site.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Contratações Comerciais e Anúncios:</strong>{' '}
              Espaços publicitários, publieditoriais e encomendas de exemplares impressos tratados
              diretamente com nossa equipe têm prazos de veiculação, cancelamento e reembolso
              formalizados em proposta comercial específica ([REVISÃO JURÍDICA: inserir regra de
              cancelamento/multa]).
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
            <p>
              <strong className="text-[#1C1917]">4. Futuras Assinaturas Digitais:</strong> Caso a
              plataforma venha a oferecer planos pagos, serão informados claramente antes do
              pagamento: valor total, periodicidade, eventuais taxas/impostos, regras de renovação
              automática, política de reembolso e caminho simples de cancelamento.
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
              adicional ou remoção de conteúdo/imagem, utilize o botão abaixo para acionar nosso
              procedimento de análise e remoção.
            </p>
            <div className="pt-1 pb-1">
              <a
                href="mailto:comercial@revistacasaedesign.com.br?subject=%5BDen%C3%BAncia%20%2F%20Remo%C3%A7%C3%A3o%20de%20Conte%C3%BAdo%5D%20Casa%20%26%20Design&body=Ol%C3%A1%2C%0A%0AGostaria%20de%20solicitar%20revis%C3%A3o%2C%20cr%C3%A9dito%20ou%20remo%C3%A7%C3%A3o%20de%20conte%C3%BAdo.%0A-%20Edi%C3%A7%C3%A3o%20%2F%20P%C3%A1gina%3A%20%0A-%20Motivo%20(direitos%20autorais%20%2F%20imagem%20%2F%20outro)%3A%20%0A-%20Comprova%C3%A7%C3%A3o%20ou%20detalhes%3A%20"
                className="inline-flex items-center px-4 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold transition-colors"
              >
                Denunciar conteúdo ou solicitar remoção
              </a>
            </div>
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
              Casa <Amp /> Design · [RAZÃO SOCIAL] · CNPJ: [INSERIR CNPJ] · [INSERIR ENDEREÇO
              COMPLETO], Pelotas e Rio Grande · RS, Brasil · Atendimento:{' '}
              <span className="font-tabular">(53) 99999-2907</span> ·{' '}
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
