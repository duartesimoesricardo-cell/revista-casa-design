import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { LegalTab, ReaderProfile } from '../types';
import { isTrustedOAuthOrigin } from '../utils/oauthOrigin';
import { formatDigitsToPhone, isValidBrazilianPhone } from '../utils/phoneMask';

interface AuthModalProps {
  isOpen: boolean;
  isSuspended?: boolean;
  onClose: () => void;
  onSuccess: (reader: ReaderProfile, token?: string) => void;
  onOpenLegal: (tab: LegalTab) => void;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthModal({
  isOpen,
  isSuspended = false,
  onClose,
  onSuccess,
  onOpenLegal,
}: AuthModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const googleButtonRef = useRef<HTMLButtonElement | null>(null);
  const consentCheckboxRef = useRef<HTMLInputElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const onSuccessRef = useRef(onSuccess);

  onSuccessRef.current = onSuccess;

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const clearFinishTimer = () => {
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  };

  const fetchVerifiedSessionAndComplete = async () => {
    const res = await fetch('/api/auth/status', { credentials: 'include' });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      authenticated?: boolean;
      connected?: boolean;
      reader?: ReaderProfile | null;
      token?: string;
    };
    if ((data.authenticated || data.connected) && data.reader) {
      const reader = data.reader;
      const token = data.token ?? undefined;

      setFeedback({ type: 'success', text: 'Login com Google concluído!' });
      clearFinishTimer();
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        onSuccessRef.current(reader, token);
      }, 300);
      return true;
    }
    return false;
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as { type?: string; error?: string } | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setGoogleConnecting(false);
        void fetchVerifiedSessionAndComplete().then((ok) => {
          if (!ok) {
            setFeedback({
              type: 'error',
              text: 'Não foi possível confirmar sua sessão Google. Verifique se os cookies estão ativados.',
            });
          }
        });
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setGoogleConnecting(false);
        setFeedback({
          type: 'error',
          text: data.error || 'Não foi possível entrar com sua conta Google.',
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
      clearFinishTimer();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopPolling();
      clearFinishTimer();
      setGoogleConnecting(false);
      setFeedback(null);
      return;
    }
    if (isSuspended) {
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    googleButtonRef.current?.focus();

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
  }, [isOpen, isSuspended, onClose]);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setFeedback(null);
    if (!consent) {
      setFeedback({
        type: 'error',
        text: 'Marque a caixa aceitando a Política de Privacidade e os Termos de Uso antes de continuar com o Google.',
      });
      consentCheckboxRef.current?.focus();
      return;
    }
    setGoogleConnecting(true);

    try {
      const urlEndpoint = marketingOptIn
        ? '/api/auth/google/url?marketingOptIn=1'
        : '/api/auth/google/url';
      const res = await fetch(urlEndpoint, {
        credentials: 'include',
      });
      const data = (await res.json()) as { url?: string; error?: string };

      if (!res.ok || !data.url) {
        setGoogleConnecting(false);
        setFeedback({
          type: 'error',
          text: data.error || 'Login com Google indisponível no momento.',
        });
        return;
      }

      const popup = window.open(data.url, 'google_oauth_popup', 'width=520,height=660');
      if (!popup) {
        setGoogleConnecting(false);
        setFeedback({
          type: 'error',
          text: 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente.',
        });
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setGoogleConnecting(false);
        // Re-check server session in case COOP severed window.opener
        void fetchVerifiedSessionAndComplete().catch(() => {
          // Ignore transient close check error
        });
      }, 500);
    } catch {
      setGoogleConnecting(false);
      setFeedback({
        type: 'error',
        text: 'Falha de conexão ao iniciar o login com Google.',
      });
    }
  };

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
    const hasPhone = phone.replace(/\D/g, '').length > 0;
    if (hasPhone && !isValidBrazilianPhone(phone)) {
      setFeedback({
        type: 'error',
        text: 'Se informar o WhatsApp, digite um número válido com DDD (10 ou 11 dígitos).',
      });
      return;
    }
    if (!consent) {
      setFeedback({
        type: 'error',
        text: 'Marque a caixa de consentimento para continuar.',
      });
      consentCheckboxRef.current?.focus();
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
          marketingOptIn,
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
      clearFinishTimer();
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        onSuccessRef.current(reader, token);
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
        className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] max-w-md w-full p-6 sm:p-8 shadow-2xl relative max-h-[92vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar janela de identificação"
          className="absolute top-4 right-4 p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EBE6DF] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="text-center mb-5 space-y-1.5">
          <p className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#7D581B]">
            Leitor Digital
          </p>
          <h2 id="auth-modal-title" className="text-2xl font-bold font-editorial text-[#1C1917]">
            Acesso às Edições
          </h2>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Entre rapidamente com sua conta Google/Gmail ou informe seu nome (WhatsApp
            opcional).
          </p>
        </div>

        {/* Shared Required Terms/Privacy Consent & Optional Marketing */}
        <div className="space-y-2.5 mb-5 p-3.5 rounded-lg bg-[#F7F4ED] border border-[#E6DECB]">
          <label
            htmlFor="auth-consent"
            className="flex items-start gap-2.5 text-xs text-[#44403C] leading-relaxed cursor-pointer"
          >
            <input
              ref={consentCheckboxRef}
              id="auth-consent"
              type="checkbox"
              required
              aria-required="true"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                if (feedback) setFeedback(null);
              }}
              className="mt-0.5 w-4 h-4 rounded border-[#C9BEAA] accent-[#7D581B] shrink-0"
            />
            <span>
              Li e concordo com a{' '}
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
              </button>{' '}
              para liberação do meu acesso às edições digitais.
            </span>
          </label>

          <label
            htmlFor="auth-marketing"
            className="flex items-start gap-2.5 text-[11px] text-[#57534E] leading-relaxed cursor-pointer"
          >
            <input
              id="auth-marketing"
              type="checkbox"
              checked={marketingOptIn}
              onChange={(e) => setMarketingOptIn(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-[#C9BEAA] accent-[#7D581B] shrink-0"
            />
            <span>
              Quero receber avisos de novas edições e novidades por WhatsApp ou e-mail
              (opcional — pode cancelar quando quiser).
            </span>
          </label>
        </div>

        {/* Google Sign-In */}
        <div className="space-y-2.5">
          <button
            ref={googleButtonRef}
            type="button"
            onClick={() => void handleGoogleLogin()}
            disabled={googleConnecting || submitting}
            className="w-full py-3 px-4 bg-white hover:bg-[#F7F4ED] disabled:opacity-60 border border-[#D6CEBE] rounded-lg text-xs font-semibold text-[#1C1917] transition-colors flex items-center justify-center gap-2.5 shadow-sm"
          >
            <GoogleIcon />
            <span>
              {googleConnecting ? 'Conectando ao Google...' : 'Continuar com Google (Gmail)'}
            </span>
          </button>
        </div>

        <div className="relative my-5 flex items-center" aria-hidden="true">
          <div className="flex-1 border-t border-[#E6DECB]" />
          <span className="px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#78716C]">
            ou com seu nome
          </span>
          <div className="flex-1 border-t border-[#E6DECB]" />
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6CEBE] bg-[#F7F4ED] text-base sm:text-sm text-[#1C1917] focus:outline-none focus:border-[#7D581B]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-phone"
              className="block text-[11px] font-semibold uppercase tracking-wider text-[#7D581B] mb-1.5"
            >
              WhatsApp / Telefone (Opcional)
            </label>
            <input
              id="auth-phone"
              type="tel"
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
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6CEBE] bg-[#F7F4ED] text-base sm:text-sm text-[#1C1917] font-tabular focus:outline-none focus:border-[#7D581B]"
            />
            <p id="auth-phone-hint" className="text-[11px] text-[#57534E] mt-1">
              Opcional — se preencher, informe apenas DDD e número sem o +55.
            </p>
          </div>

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
            disabled={submitting || googleConnecting}
            className="w-full py-3 bg-[#1C1917] hover:bg-[#332E2A] disabled:opacity-60 text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors"
          >
            {submitting ? 'Validando acesso...' : 'Liberar Leitura'}
          </button>
        </form>
      </div>
    </div>
  );
}
