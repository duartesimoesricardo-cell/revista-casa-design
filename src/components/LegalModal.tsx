import { useEffect, useState } from 'react';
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
  privacy: 'Política de Privacidade',
  cookies: 'Política de Cookies e Terceiros',
  terms: 'Termos de Uso',
  refund: 'Política de Reembolso',
};

const TABS: { id: LegalTab; label: string }[] = [
  { id: 'privacy', label: 'Privacidade' },
  { id: 'cookies', label: 'Cookies' },
  { id: 'terms', label: 'Termos de Uso' },
  { id: 'refund', label: 'Reembolso' },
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

  useEffect(() => {
    setAnalyticsDraft(analyticsEnabled);
  }, [analyticsEnabled, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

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
      <div className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[88vh] overflow-y-auto space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela de documentos legais"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EBE6DF] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7D581B]">
            Transparência, Privacidade e Condições
          </p>
          <h2
            id="legal-modal-title"
            className="text-2xl font-bold font-editorial text-[#1C1917] mt-1"
          >
            {TAB_TITLES[activeTab]}
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Seções legais"
          className="flex flex-wrap gap-2 border-b border-[#E6DECB] pb-3 text-xs font-semibold"
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectTab(tab.id)}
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
          <div className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed">
            <p>
              <strong className="text-[#1C1917]">1. Dados coletados (minimização):</strong>{' '}
              Solicitamos apenas seu nome completo e número de telefone no formulário de
              identificação, sem exigir campos excedentes.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Finalidade e base legal:</strong> Utilizamos os
              dados para liberar a leitura das edições digitais e enviar avisos sobre novas edições
              e novidades da <strong>Casa <Amp /> Design</strong> mediante seu consentimento.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Armazenamento e segurança:</strong> Os
              registros são validados em nosso servidor e armazenados de forma protegida no banco de
              dados (Supabase), utilizando sessão assinada em cookie seguro (<code className="font-tabular">HttpOnly</code>).
              Não vendemos seus dados a terceiros.
            </p>
            <p>
              <strong className="text-[#1C1917]">4. Seus direitos (LGPD):</strong> Você pode
              solicitar acesso, correção, revogação de consentimento ou exclusão dos seus dados pelo
              e-mail{' '}
              <a
                href="mailto:comercial@revistacasaedesign.com.br"
                className="text-[#7D581B] font-semibold underline"
              >
                comercial@revistacasaedesign.com.br
              </a>{' '}
              ou telefone{' '}
              <a href="tel:53999992907" className="text-[#7D581B] font-semibold underline">
                (53) 99999-2907
              </a>
              .
            </p>
          </div>
        )}

        {activeTab === 'cookies' && (
          <div className="space-y-4 text-xs sm:text-sm text-[#44403C] leading-relaxed">
            <p>
              <strong className="text-[#1C1917]">1. O que usamos:</strong> Utilizamos cookie de
              sessão estritamente necessário para manter sua identificação de leitura e
              armazenamento local apenas para lembrar sua escolha de privacidade. Cookies de medição
              (Google Analytics) só são carregados após sua autorização expressa.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Links e serviços externos:</strong> Links
              externos (como o Instagram oficial) direcionam para plataformas com políticas
              próprias.
            </p>
            <div className="p-4 rounded-lg bg-[#F7F4ED] border border-[#E6DECB] space-y-3">
              <p className="font-semibold text-[#1C1917]">Preferência de Analytics (Medição)</p>
              <label className="flex items-center gap-2.5 text-xs text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={analyticsDraft}
                  onChange={(e) => setAnalyticsDraft(e.target.checked)}
                  className="rounded border-[#C9BEAA] accent-[#7D581B]"
                />
                <span>Permitir cookies de medição de audiência (Google Analytics)</span>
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
                  className="px-4 py-2 bg-[#8C6424] hover:bg-[#75521B] text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors"
                >
                  Aceitar Tudo
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'terms' && (
          <div className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed">
            <p>
              <strong className="text-[#1C1917]">1. Direitos autorais:</strong> Todos os textos,
              projetos fotográficos, layouts, marcas e edições publicados na{' '}
              <strong>Casa <Amp /> Design</strong> são protegidos por direitos autorais e de
              propriedade intelectual.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Uso adequado da plataforma:</strong> O leitor
              compromete-se a fornecer informações verídicas no cadastro e a utilizar o leitor
              digital exclusivamente para leitura pessoal e consulta editorial.
            </p>
            <p>
              <strong className="text-[#1C1917]">3. Disponibilidade:</strong> Trabalhamos para
              manter a disponibilidade contínua do site, podendo atualizar edições e conteúdos sem
              aviso prévio.
            </p>
          </div>
        )}

        {activeTab === 'refund' && (
          <div className="space-y-3 text-xs sm:text-sm text-[#44403C] leading-relaxed">
            <p>
              <strong className="text-[#1C1917]">1. Acesso às edições digitais:</strong> As edições
              digitais disponibilizadas nesta plataforma são gratuitas mediante identificação, não
              havendo cobrança direta no leitor online.
            </p>
            <p>
              <strong className="text-[#1C1917]">2. Contratos comerciais e anúncios:</strong> Em
              contratações comerciais, anúncios ou exemplares impressos acordados com nossa equipe,
              as condições de cancelamento e reembolso são formalizadas em proposta comercial.
            </p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
