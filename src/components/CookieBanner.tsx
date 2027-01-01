interface CookieBannerProps {
  visible: boolean;
  onAcceptAll: () => void;
  onRejectNonEssential: () => void;
  onConfigure: () => void;
}

export function CookieBanner({
  visible,
  onAcceptAll,
  onRejectNonEssential,
  onConfigure,
}: CookieBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Aviso de cookies e privacidade"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md bg-[#FBF9F5] border border-[#D6CEBE] rounded-xl p-5 shadow-xl z-[120] space-y-3"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-bold font-editorial text-[#1C1917]">Aviso de Cookies</h2>
        <p className="text-xs text-[#44403C] leading-relaxed">
          Usamos cookies essenciais para manter sua sessão de leitura e, somente se você autorizar,
          o Google Analytics para medição de audiência (bloqueado até sua escolha). Você pode
          alterar ou revogar sua permissão a qualquer momento no rodapé.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onAcceptAll}
          className="px-3.5 py-2 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Aceitar todos
        </button>
        <button
          type="button"
          onClick={onRejectNonEssential}
          className="px-3.5 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Apenas essenciais
        </button>
        <button
          type="button"
          onClick={onConfigure}
          className="px-2.5 py-2 text-[#44403C] hover:text-[#1C1917] underline text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Configurar cookies
        </button>
      </div>
    </div>
  );
}
