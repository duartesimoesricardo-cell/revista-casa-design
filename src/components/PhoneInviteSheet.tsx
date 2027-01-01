import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, X } from 'lucide-react';
import type { ReaderProfile } from '../types';
import { formatDigitsToPhone, isValidBrazilianPhone } from '../utils/phoneMask';

interface PhoneInviteSheetProps {
  visible: boolean;
  sessionToken: string | null;
  onDismiss: () => void;
  onSaved: (updated: ReaderProfile, token?: string) => void;
}

export function PhoneInviteSheet({
  visible,
  sessionToken,
  onDismiss,
  onSaved,
}: PhoneInviteSheetProps) {
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
        savedTimerRef.current = null;
      }
    };
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
    onDismiss();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!isValidBrazilianPhone(phone)) {
      setFeedback({
        type: 'error',
        text: 'Informe um WhatsApp válido com DDD (10 ou 11 dígitos).',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/readers/complete-phone', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          phone,
          consentAccepted: true,
          marketingOptIn: true,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reader?: ReaderProfile;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.reader) {
        setFeedback({
          type: 'error',
          text: data.error || 'Não foi possível salvar seu WhatsApp agora.',
        });
        return;
      }

      setFeedback({
        type: 'success',
        text: 'Pronto! Você está na lista de acesso antecipado.',
      });
      const updatedReader = data.reader;
      const updatedToken = data.token;
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(() => {
        savedTimerRef.current = null;
        setPhone('');
        setFeedback(null);
        onSaved(updatedReader, updatedToken);
      }, 900);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Erro de conexão. Tente novamente em instantes.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="phone-invite-title"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-1.5rem)] max-w-lg sheet-slide-up"
    >
      <div className="bg-[#1C1917] text-[#F7F4ED] border border-[#8C6424]/45 rounded-2xl shadow-2xl p-5 sm:p-6 relative">
        <button
          type="button"
          onClick={handleDismiss}
          disabled={submitting}
          aria-label="Fechar convite de acesso antecipado"
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pr-7 space-y-1.5 mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E2B46A] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Acesso Antecipado</span>
          </p>
          <h2
            id="phone-invite-title"
            className="font-editorial text-xl sm:text-2xl font-bold leading-tight text-white"
          >
            Receba as novas edições antes de todo mundo
          </h2>
          <p className="text-xs text-stone-300 leading-relaxed">
            Deixe seu WhatsApp para receber o aviso em primeira mão assim que a próxima edição da
            Casa &amp; Design for publicada.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <label htmlFor="invite-whatsapp" className="sr-only">
              WhatsApp com DDD
            </label>
            <input
              id="invite-whatsapp"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={20}
              value={phone}
              onChange={(e) => {
                setPhone(formatDigitsToPhone(e.target.value));
                if (feedback) setFeedback(null);
              }}
              placeholder="(53) 99999-9999"
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#2A2522] border border-stone-600 text-base sm:text-sm text-white placeholder:text-stone-400 font-tabular focus:outline-none focus:border-[#E2B46A]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#B07E32] hover:bg-[#C6923F] disabled:opacity-60 text-white text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors"
            >
              {submitting ? 'Salvando...' : 'Quero ser avisado'}
            </button>
          </div>

          {feedback && (
            <p
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`text-xs flex items-center gap-2 ${
                feedback.type === 'success' ? 'text-emerald-300' : 'text-red-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <p className="text-[11px] text-stone-400 leading-snug">
              Ao enviar, você autoriza apenas avisos de lançamento pelo WhatsApp e pode cancelar
              quando quiser em Meu Perfil.
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={handleDismiss}
              className="text-[11px] font-medium text-stone-300 hover:text-white underline whitespace-nowrap shrink-0"
            >
              Agora não
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
