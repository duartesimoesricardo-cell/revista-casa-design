import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Phone, ShieldCheck, Trash2, User, X } from 'lucide-react';
import type { ReaderProfile } from '../types';
import { formatDigitsToPhone, isValidBrazilianPhone } from '../utils/phoneMask';

interface ProfileModalProps {
  isOpen: boolean;
  reader: ReaderProfile | null;
  sessionToken: string | null;
  onClose: () => void;
  onReaderUpdated: (updated: ReaderProfile, token?: string) => void;
  onAccountDeleted: () => void;
}

export function ProfileModal({
  isOpen,
  reader,
  sessionToken,
  onClose,
  onReaderUpdated,
  onAccountDeleted,
}: ProfileModalProps) {
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsFeedback, setPrefsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [newPhone, setNewPhone] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneFeedback, setPhoneFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [needsPhoneConfirm, setNeedsPhoneConfirm] = useState(false);
  const [confirmPhone, setConfirmPhone] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen || !reader) return;
    setMarketingOptIn(Boolean(reader.marketingOptIn));
    setPrefsFeedback(null);
    setNewPhone('');
    setPhoneFeedback(null);
    setConfirmDeleteOpen(false);
    setNeedsPhoneConfirm(false);
    setConfirmPhone('');
    setDeleteError(null);
    setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);
  }, [isOpen, reader]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting && !savingPrefs && !savingPhone) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, deleting, savingPrefs, savingPhone, onClose]);

  if (!isOpen || !reader) return null;

  const authHeaders = () => ({
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
  });

  const handleToggleMarketing = async () => {
    const nextValue = !marketingOptIn;
    setSavingPrefs(true);
    setPrefsFeedback(null);
    try {
      const res = await fetch('/api/readers/preferences', {
        method: 'PATCH',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({ marketingOptIn: nextValue }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reader?: ReaderProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.reader) {
        setPrefsFeedback({
          type: 'error',
          text: data.error || 'Não foi possível salvar sua preferência agora.',
        });
        return;
      }
      setMarketingOptIn(Boolean(data.reader.marketingOptIn));
      onReaderUpdated(data.reader, data.token);
      setPrefsFeedback({
        type: 'success',
        text: nextValue
          ? 'Recebimento de avisos de novas edições ativado.'
          : 'Recebimento de e-mails promocionais desativado.',
      });
    } catch {
      setPrefsFeedback({
        type: 'error',
        text: 'Erro de conexão ao salvar sua preferência.',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSaveOptionalPhone = async () => {
    setPhoneFeedback(null);
    if (!isValidBrazilianPhone(newPhone)) {
      setPhoneFeedback({
        type: 'error',
        text: 'Informe um número de WhatsApp válido com DDD (10 ou 11 dígitos).',
      });
      return;
    }

    setSavingPhone(true);
    try {
      const res = await fetch('/api/readers/complete-phone', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify({
          phone: newPhone,
          consentAccepted: true,
          marketingOptIn,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reader?: ReaderProfile;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.reader) {
        setPhoneFeedback({
          type: 'error',
          text: data.error || 'Não foi possível salvar seu WhatsApp agora.',
        });
        return;
      }
      setNewPhone('');
      onReaderUpdated(data.reader, data.token);
      setPhoneFeedback({
        type: 'success',
        text: 'WhatsApp salvo com sucesso!',
      });
    } catch {
      setPhoneFeedback({
        type: 'error',
        text: 'Erro de conexão ao salvar seu WhatsApp.',
      });
    } finally {
      setSavingPhone(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteError(null);
    if (needsPhoneConfirm && !isValidBrazilianPhone(confirmPhone)) {
      setDeleteError('Informe seu WhatsApp completo com DDD para confirmar a exclusão.');
      return;
    }

    setDeleting(true);
    try {
      const res = await fetch('/api/readers/me', {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(needsPhoneConfirm ? { confirmPhone } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        code?: string;
        error?: string;
      };
      if (!res.ok || !data.deleted) {
        if (data.code === 'CONFIRM_PHONE_REQUIRED') {
          setNeedsPhoneConfirm(true);
        }
        setDeleteError(data.error || 'Não foi possível excluir seus dados no momento.');
        return;
      }
      onAccountDeleted();
    } catch {
      setDeleteError('Erro de conexão ao excluir seus dados. Tente novamente.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-[#1C1917]/60 backdrop-blur-sm"
      onClick={() => {
        if (!deleting && !savingPrefs) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="w-full max-w-md bg-[#FBF9F5] border border-[#E6DECB] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-[#E6DECB]">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7D581B]">
              Conta &amp; Privacidade
            </p>
            <h2
              id="profile-modal-title"
              className="font-editorial text-2xl font-bold text-[#1C1917]"
            >
              Meu Perfil
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            disabled={deleting}
            aria-label="Fechar painel do perfil"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#EBE6DF] hover:text-[#1C1917] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Reader identity summary */}
          <div className="flex items-center gap-4 p-4 rounded-xl bg-[#F7F4ED] border border-[#E6DECB]">
            {reader.avatarUrl ? (
              <img
                src={reader.avatarUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-[#D6CEBE] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#EBE6DF] border border-[#D6CEBE] flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-[#7D581B]" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <p className="font-semibold text-sm text-[#1C1917] truncate">{reader.fullName}</p>
              {reader.email && (
                <p className="text-xs text-[#57534E] flex items-center gap-1.5 truncate">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#7D581B]" aria-hidden="true" />
                  <span className="truncate">{reader.email}</span>
                </p>
              )}
              {reader.phoneMasked && (
                <p className="text-xs text-[#57534E] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 shrink-0 text-[#7D581B]" aria-hidden="true" />
                  <span>{reader.phoneMasked}</span>
                </p>
              )}
            </div>
          </div>

          {!reader.phoneMasked && (
            <section className="space-y-2.5" aria-labelledby="profile-phone-heading">
              <h3
                id="profile-phone-heading"
                className="text-xs font-semibold uppercase tracking-widest text-[#7D581B] flex items-center gap-2"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>WhatsApp (Opcional)</span>
              </h3>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="tel"
                  inputMode="tel"
                  value={newPhone}
                  onChange={(e) => {
                    setNewPhone(formatDigitsToPhone(e.target.value));
                    if (phoneFeedback) setPhoneFeedback(null);
                  }}
                  placeholder="(53) 99999-9999"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#D6CEBE] bg-white text-base sm:text-sm text-[#1C1917] font-tabular focus:outline-none focus:border-[#7D581B]"
                />
                <button
                  type="button"
                  disabled={savingPhone || deleting}
                  onClick={() => void handleSaveOptionalPhone()}
                  className="px-4 py-2 rounded-lg bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] text-xs font-semibold uppercase tracking-wider disabled:opacity-60 transition-colors"
                >
                  {savingPhone ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
              {phoneFeedback && (
                <p
                  role={phoneFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`text-xs flex items-center gap-2 ${
                    phoneFeedback.type === 'success' ? 'text-[#3F6212]' : 'text-[#991B1B]'
                  }`}
                >
                  {phoneFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{phoneFeedback.text}</span>
                </p>
              )}
            </section>
          )}

          {/* Communication preferences */}
          <section className="space-y-3" aria-labelledby="profile-comms-heading">
            <h3
              id="profile-comms-heading"
              className="text-xs font-semibold uppercase tracking-widest text-[#7D581B] flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Comunicação &amp; E-mails</span>
            </h3>
            <label className="flex items-start gap-3 p-3.5 rounded-xl bg-white border border-[#E6DECB] cursor-pointer hover:border-[#D4B47B] transition-colors">
              <input
                type="checkbox"
                checked={marketingOptIn}
                disabled={savingPrefs || deleting}
                onChange={() => void handleToggleMarketing()}
                className="mt-0.5 h-4 w-4 accent-[#7D581B] rounded shrink-0"
              />
              <span className="text-xs text-[#44403C] leading-relaxed">
                <strong className="block text-[#1C1917] font-semibold">
                  Avisos de novas edições e novidades
                </strong>
                Desmarque para cancelar o recebimento de e-mails promocionais a qualquer momento
                sem excluir sua conta de leitura.
              </span>
            </label>

            {prefsFeedback && (
              <p
                role={prefsFeedback.type === 'error' ? 'alert' : 'status'}
                className={`text-xs flex items-center gap-2 ${
                  prefsFeedback.type === 'success' ? 'text-[#3F6212]' : 'text-[#991B1B]'
                }`}
              >
                {prefsFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{prefsFeedback.text}</span>
              </p>
            )}
          </section>

          {/* LGPD Self-service data deletion */}
          <section
            className="pt-5 border-t border-[#E6DECB] space-y-3"
            aria-labelledby="profile-lgpd-heading"
          >
            <h3
              id="profile-lgpd-heading"
              className="text-xs font-semibold uppercase tracking-widest text-[#991B1B]"
            >
              Exclusão de Dados (LGPD)
            </h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Você pode apagar permanentemente seu cadastro (nome, e-mail e WhatsApp) dos nossos
              servidores a qualquer momento. Essa ação encerra sua sessão imediatamente e não pode
              ser desfeita.
            </p>

            {!confirmDeleteOpen ? (
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setConfirmDeleteOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Excluir meus dados</span>
              </button>
            ) : (
              <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] space-y-3">
                <p className="text-xs font-semibold text-[#7F1D1D]">
                  Tem certeza que deseja excluir permanentemente seu cadastro?
                </p>

                {needsPhoneConfirm && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="confirm-delete-phone"
                      className="block text-[11px] font-medium text-[#7F1D1D]"
                    >
                      Confirme seu WhatsApp ({reader.phoneMasked || 'com DDD'})
                    </label>
                    <input
                      id="confirm-delete-phone"
                      type="tel"
                      inputMode="tel"
                      value={confirmPhone}
                      onChange={(e) => setConfirmPhone(formatDigitsToPhone(e.target.value))}
                      placeholder="(53) 99999-9999"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#FCA5A5] bg-white text-base sm:text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#991B1B]/40"
                    />
                  </div>
                )}

                {deleteError && (
                  <p role="alert" className="text-xs text-[#991B1B] flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{deleteError}</span>
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleConfirmDelete()}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-60"
                  >
                    {deleting ? 'Excluindo...' : 'Sim, excluir tudo'}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                      setConfirmDeleteOpen(false);
                      setNeedsPhoneConfirm(false);
                      setConfirmPhone('');
                      setDeleteError(null);
                    }}
                    className="py-2.5 px-4 rounded-lg border border-[#D6CEBE] bg-white hover:bg-[#F7F4ED] text-[#1C1917] text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-60"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
