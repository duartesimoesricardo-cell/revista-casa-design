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
      aria-label="Aviso de cookies"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md bg-[#FBF9F5] border border-[#D6CEBE] rounded-xl p-5 shadow-xl z-[120] space-y-3"
    >
      <div className="space-y-1">
        <h2 className="text-sm font-bold font-editorial text-[#1C1917]">Aviso de Cookies</h2>
        <p className="text-xs text-[#57534E] leading-relaxed">
          Usamos um cookie essencial para manter sua sessão de leitura e, apenas com sua permissão,
          cookies de medição de audiência.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onAcceptAll}
          className="px-3.5 py-2 bg-[#8C6424] hover:bg-[#75521B] text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Aceitar tudo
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
          className="px-2.5 py-2 text-[#57534E] hover:text-[#1C1917] underline text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Configurar
        </button>
      </div>
    </div>
  );
}
