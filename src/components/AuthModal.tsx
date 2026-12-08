import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { LegalTab, ReaderProfile } from '../types';
import { formatDigitsToPhone, isValidBrazilianPhone } from '../utils/phoneMask';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (reader: ReaderProfile, token: string) => void;
  onOpenLegal: (tab: LegalTab) => void;
}

export function AuthModal({ isOpen, onClose, onSuccess, onOpenLegal }: AuthModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    fullNameInputRef.current?.focus();

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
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

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePhoneKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Backspace') return;
    const input = e.currentTarget;
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? 0;

    if (start === 0 && end === phone.length) {
      e.preventDefault();
      setPhone('');
      return;
    }

    if (start === end && start > 0) {
      const charBefore = phone[start - 1];
      if (/\D/.test(charBefore)) {
        e.preventDefault();
        let pos = start - 1;
        while (pos > 0 && /\D/.test(phone[pos - 1])) {
          pos -= 1;
        }
        if (pos > 0) {
          const updated = phone.slice(0, pos - 1) + phone.slice(start);
          setPhone(formatDigitsToPhone(updated));
        } else {
          setPhone('');
        }
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedName = fullName.replace(/\s+/g, ' ').trim();
    if (trimmedName.length < 2) {
      setFeedback({ type: 'error', text: 'Informe seu nome completo.' });
      fullNameInputRef.current?.focus();
      return;
    }
    if (!isValidBrazilianPhone(phone)) {
      setFeedback({ type: 'error', text: 'Informe um telefone válido com DDD (10 ou 11 dígitos).' });
      return;
    }
    if (!consent) {
      setFeedback({
        type: 'error',
        text: 'Marque a caixa de consentimento para continuar.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/readers/identify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
        body: JSON.stringify({
          fullName: trimmedName,
          phone,
          consentAccepted: consent,
        }),
      });

      const data = (await res.json()) as {
        reader?: ReaderProfile;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.reader || !data.token) {
        setFeedback({
          type: 'error',
          text: data.error || 'Não foi possível concluir a identificação.',
        });
        return;
      }

      setFeedback({ type: 'success', text: 'Acesso autorizado!' });
      const reader = data.reader;
      const token = data.token;
      setTimeout(() => {
        onSuccess(reader, token);
      }, 450);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Falha de conexão ao validar seu acesso. Tente novamente.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const hasError = feedback?.type === 'error';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 bg-black/55 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] max-w-md w-full p-6 sm:p-8 shadow-2xl relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela de identificação"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EBE6DF] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="text-center mb-6 space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#7D581B]">
            Leitor Digital
          </p>
          <h2 id="auth-modal-title" className="text-2xl font-bold font-editorial text-[#1C1917]">
            Acesso às Edições
          </h2>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Solicitamos apenas seu nome e telefone para liberar a leitura e enviar avisos de novas
            edições.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="auth-fullname"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#7D581B] mb-1.5"
            >
              Nome Completo
            </label>
            <input
              ref={fullNameInputRef}
              id="auth-fullname"
              type="text"
              required
              aria-required="true"
              aria-invalid={hasError ? 'true' : undefined}
              aria-describedby={feedback ? 'auth-feedback' : undefined}
              autoComplete="name"
              maxLength={120}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder="O seu nome completo"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6CEBE] bg-[#F7F4ED] text-sm text-[#1C1917] focus:outline-none focus:border-[#7D581B]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-phone"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#7D581B] mb-1.5"
            >
              WhatsApp / Telefone (DDD + Número)
            </label>
            <input
              id="auth-phone"
              type="tel"
              required
              aria-required="true"
              aria-invalid={hasError ? 'true' : undefined}
              aria-describedby={feedback ? 'auth-phone-hint auth-feedback' : 'auth-phone-hint'}
              autoComplete="tel-national"
              maxLength={20}
              value={phone}
              onChange={(e) => {
                setPhone(formatDigitsToPhone(e.target.value));
                if (feedback) setFeedback(null);
              }}
              onKeyDown={handlePhoneKeyDown}
              placeholder="(53) 99999-9999"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6CEBE] bg-[#F7F4ED] text-sm text-[#1C1917] font-tabular focus:outline-none focus:border-[#7D581B]"
            />
            <p id="auth-phone-hint" className="text-[11px] text-[#57534E] mt-1">
              Informe apenas o DDD e o número, sem o +55 (ex.: (53) 99999-9999).
            </p>
          </div>

          <label
            htmlFor="auth-consent"
            className="flex items-start gap-2.5 text-xs text-[#44403C] leading-relaxed cursor-pointer"
          >
            <input
              id="auth-consent"
              type="checkbox"
              required
              aria-required="true"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                if (feedback) setFeedback(null);
              }}
              className="mt-1 w-4 h-4 rounded border-[#C9BEAA] accent-[#7D581B] shrink-0"
            />
            <span>
              Concordo com o tratamento dos meus dados para liberação de leitura e novidades
              conforme a{' '}
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="text-[#7D581B] font-semibold underline hover:text-[#1C1917]"
              >
                Política de Privacidade
              </button>{' '}
              e os{' '}
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="text-[#7D581B] font-semibold underline hover:text-[#1C1917]"
              >
                Termos de Uso
              </button>
              .
            </span>
          </label>

          {feedback && (
            <div
              id="auth-feedback"
              role="status"
              aria-live="polite"
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${
                feedback.type === 'error'
                  ? 'bg-red-50 text-red-800 border border-red-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-60 text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors"
          >
            {submitting ? 'Validando acesso...' : 'Liberar Leitura e Receber Novidades'}
          </button>
        </form>
      </div>
    </div>
  );
}
