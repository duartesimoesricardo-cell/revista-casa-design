import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AuthModal } from './components/AuthModal';
import { CookieBanner } from './components/CookieBanner';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LegalModal } from './components/LegalModal';
import { PhoneInviteSheet } from './components/PhoneInviteSheet';
import { ProfileModal } from './components/ProfileModal';
import type { AppPage, EditionsSubView, LegalTab, ReaderProfile } from './types';
import {
  applyAnalyticsConsent,
  getSavedCookieConsent,
  persistCookieConsent,
} from './utils/analytics';
import { applyClientSeo, buildAppPath, parseAppRoute } from './utils/seo';

const EditionsView = lazy(() =>
  import('./components/EditionsView').then((mod) => ({ default: mod.EditionsView })),
);

function getInitialRoute() {
  if (typeof window === 'undefined') {
    return { page: 'home' as AppPage, subView: 'archive' as EditionsSubView, editionId: 3 as const };
  }
  return parseAppRoute(window.location.pathname);
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [currentPage, setCurrentPage] = useState<AppPage>(initialRoute.page);
  const [editionsSubView, setEditionsSubView] = useState<EditionsSubView>(initialRoute.subView);
  const [selectedEditionId, setSelectedEditionId] = useState<1 | 2 | 3>(initialRoute.editionId);

  const [reader, setReader] = useState<ReaderProfile | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [accountDeletedNotice, setAccountDeletedNotice] = useState(false);
  const deletedNoticeTimerRef = useRef<number | null>(null);
  const [phoneInviteDismissed, setPhoneInviteDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem('cd_phone_invite_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [legalModalState, setLegalModalState] = useState<{ open: boolean; tab: LegalTab }>({
    open: false,
    tab: 'privacy',
  });

  const [cookieBannerVisible, setCookieBannerVisible] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  const syncBrowserUrl = useCallback(
    (page: AppPage, subView: EditionsSubView, editionId: 1 | 2 | 3) => {
      const nextPath = buildAppPath(page, subView, editionId);
      if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
        window.history.pushState(null, '', nextPath);
      }
    },
    [],
  );

  // Sync SEO metadata & structured data whenever the active route changes
  useEffect(() => {
    applyClientSeo({
      page: currentPage,
      subView: editionsSubView,
      editionId: selectedEditionId,
    });
  }, [currentPage, editionsSubView, selectedEditionId]);

  // Handle browser Back / Forward navigation cleanly
  useEffect(() => {
    const handlePopState = () => {
      const route = parseAppRoute(window.location.pathname);
      setCurrentPage(route.page);
      setEditionsSubView(route.subView);
      setSelectedEditionId(route.editionId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Restore cookie consent and server-verified reader session on mount
  useEffect(() => {
    const savedConsent = getSavedCookieConsent();
    if (!savedConsent) {
      setCookieBannerVisible(true);
      setAnalyticsEnabled(false);
    } else {
      setCookieBannerVisible(false);
      setAnalyticsEnabled(savedConsent.analytics);
      applyAnalyticsConsent(savedConsent.analytics);
    }

    let active = true;
    fetch('/api/readers/session', {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            reader?: ReaderProfile | null;
            token?: string;
          } | null,
        ) => {
          if (!active || !data) return;
          if (data.authenticated && data.reader) {
            setReader(data.reader);
            if (data.token) setSessionToken(data.token);
          }
        },
      )
      .catch(() => {
        // Session check failed silently; reader remains unauthenticated
      });

    return () => {
      active = false;
    };
  }, []);

  const handleNavigate = useCallback(
    (page: AppPage) => {
      const nextSubView: EditionsSubView = 'archive';
      setCurrentPage(page);
      setEditionsSubView(nextSubView);
      syncBrowserUrl(page, nextSubView, selectedEditionId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [selectedEditionId, syncBrowserUrl],
  );

  const handleScrollToContact = useCallback(() => {
    const el = document.getElementById('contacto-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleOpenEditionSummary = useCallback(
    (editionId: 1 | 2 | 3) => {
      setSelectedEditionId(editionId);
      setCurrentPage('editions');
      setEditionsSubView('summary');
      syncBrowserUrl('editions', 'summary', editionId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncBrowserUrl],
  );

  const handleChangeSubView = useCallback(
    (view: EditionsSubView) => {
      setEditionsSubView(view);
      syncBrowserUrl('editions', view, selectedEditionId);
    },
    [selectedEditionId, syncBrowserUrl],
  );

  const handleSelectEdition = useCallback(
    (id: 1 | 2 | 3) => {
      setSelectedEditionId(id);
      if (currentPage === 'editions' && editionsSubView !== 'archive') {
        syncBrowserUrl('editions', editionsSubView, id);
      }
    },
    [currentPage, editionsSubView, syncBrowserUrl],
  );

  const handleAuthSuccess = useCallback(
    (newReader: ReaderProfile, token?: string) => {
      setReader(newReader);
      setSessionToken(token ?? null);
      setAuthModalOpen(false);
      // Show the slide-up early-access invite on fresh login if reader has no WhatsApp saved yet
      if (!newReader.phoneMasked) {
        setPhoneInviteDismissed(false);
        try {
          window.sessionStorage.removeItem('cd_phone_invite_dismissed');
        } catch {
          // Ignore storage errors
        }
      }
      setCurrentPage('editions');
      syncBrowserUrl('editions', editionsSubView, selectedEditionId);
    },
    [editionsSubView, selectedEditionId, syncBrowserUrl],
  );

  const handleDismissPhoneInvite = useCallback(() => {
    setPhoneInviteDismissed(true);
    try {
      window.sessionStorage.setItem('cd_phone_invite_dismissed', '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    return () => {
      if (deletedNoticeTimerRef.current !== null) {
        window.clearTimeout(deletedNoticeTimerRef.current);
        deletedNoticeTimerRef.current = null;
      }
    };
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/readers/logout', {
        method: 'POST',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
        },
        credentials: 'include',
      });
    } catch {
      // Clear local memory state regardless
    }
    setReader(null);
    setSessionToken(null);
    setProfileModalOpen(false);
  }, [sessionToken]);

  const handleReaderUpdated = useCallback((updated: ReaderProfile, token?: string) => {
    setReader(updated);
    if (token) setSessionToken(token);
  }, []);

  const handleAccountDeleted = useCallback(() => {
    setReader(null);
    setSessionToken(null);
    setProfileModalOpen(false);
    setAccountDeletedNotice(true);
    if (deletedNoticeTimerRef.current !== null) {
      window.clearTimeout(deletedNoticeTimerRef.current);
    }
    deletedNoticeTimerRef.current = window.setTimeout(() => {
      deletedNoticeTimerRef.current = null;
      setAccountDeletedNotice(false);
    }, 6000);
  }, []);

  const handleAcceptAllCookies = useCallback(() => {
    persistCookieConsent(true);
    setAnalyticsEnabled(true);
    setCookieBannerVisible(false);
  }, []);

  const handleRejectNonEssentialCookies = useCallback(() => {
    persistCookieConsent(false);
    setAnalyticsEnabled(false);
    setCookieBannerVisible(false);
  }, []);

  const handleSaveCustomCookies = useCallback((allowed: boolean) => {
    persistCookieConsent(allowed);
    setAnalyticsEnabled(allowed);
    setCookieBannerVisible(false);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4ED] text-[#1C1917]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[250] focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-[#1C1917] focus:text-[#F7F4ED] focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Pular para o conteúdo principal
      </a>

      <Header
        currentPage={currentPage}
        reader={reader}
        onNavigate={handleNavigate}
        onScrollToContact={handleScrollToContact}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onLogout={() => void handleLogout()}
      />

      {accountDeletedNotice && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[220] max-w-md w-[calc(100%-2rem)] px-4 py-3 rounded-xl bg-[#1C1917] text-[#F7F4ED] text-xs font-medium shadow-xl flex items-center justify-between gap-3"
        >
          <span>Seus dados foram excluídos permanentemente dos nossos servidores.</span>
          <button
            type="button"
            onClick={() => setAccountDeletedNotice(false)}
            className="text-[#F3DBB3] hover:underline shrink-0"
          >
            Fechar
          </button>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col outline-none">
        {currentPage === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onOpenEditionSummary={handleOpenEditionSummary}
          />
        )}

        {currentPage === 'editions' && (
          <Suspense
            fallback={
              <section className="max-w-5xl mx-auto px-4 sm:px-8 py-12 w-full">
                <h1 className="text-3xl font-bold font-editorial text-[#1C1917]">
                  Edições Disponíveis
                </h1>
                <p className="text-sm text-[#57534E] mt-2">
                  Carregando arquivo digital da Revista Casa &amp; Design...
                </p>
              </section>
            }
          >
            <EditionsView
              subView={editionsSubView}
              selectedEditionId={selectedEditionId}
              isIdentified={Boolean(reader)}
              onChangeSubView={handleChangeSubView}
              onSelectEdition={handleSelectEdition}
              onNavigate={handleNavigate}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          </Suspense>
        )}

        {currentPage === 'about' && <AboutView onNavigate={handleNavigate} />}
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
      />

      <AuthModal
        isOpen={authModalOpen}
        isSuspended={legalModalState.open}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
      />

      <PhoneInviteSheet
        visible={
          Boolean(reader) &&
          !reader?.phoneMasked &&
          !phoneInviteDismissed &&
          !authModalOpen &&
          !profileModalOpen &&
          !cookieBannerVisible &&
          !legalModalState.open
        }
        sessionToken={sessionToken}
        onDismiss={handleDismissPhoneInvite}
        onSaved={(updated, token) => {
          handleReaderUpdated(updated, token);
          handleDismissPhoneInvite();
        }}
      />

      <ProfileModal
        isOpen={profileModalOpen}
        reader={reader}
        sessionToken={sessionToken}
        onClose={() => setProfileModalOpen(false)}
        onReaderUpdated={handleReaderUpdated}
        onAccountDeleted={handleAccountDeleted}
      />

      <LegalModal
        isOpen={legalModalState.open}
        activeTab={legalModalState.tab}
        analyticsEnabled={analyticsEnabled}
        onSelectTab={(tab) => setLegalModalState({ open: true, tab })}
        onSavePreferences={handleSaveCustomCookies}
        onAcceptAll={handleAcceptAllCookies}
        onClose={() => setLegalModalState((prev) => ({ ...prev, open: false }))}
      />

      <CookieBanner
        visible={cookieBannerVisible}
        onAcceptAll={handleAcceptAllCookies}
        onRejectNonEssential={handleRejectNonEssentialCookies}
        onConfigure={() => setLegalModalState({ open: true, tab: 'cookies' })}
      />
    </div>
  );
}
