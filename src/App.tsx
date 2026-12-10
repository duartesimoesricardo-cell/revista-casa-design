import { useCallback, useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AboutView } from './components/AboutView';
import { AuthModal } from './components/AuthModal';
import { CookieBanner } from './components/CookieBanner';
import { EditionsView } from './components/EditionsView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LegalModal } from './components/LegalModal';
import type { AppPage, EditionsSubView, LegalTab, ReaderProfile } from './types';
import {
  applyAnalyticsConsent,
  getSavedCookieConsent,
  persistCookieConsent,
} from './utils/analytics';

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>('home');
  const [editionsSubView, setEditionsSubView] = useState<EditionsSubView>('archive');
  const [selectedEditionId, setSelectedEditionId] = useState<1 | 2 | 3>(3);

  const [reader, setReader] = useState<ReaderProfile | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [legalModalState, setLegalModalState] = useState<{ open: boolean; tab: LegalTab }>({
    open: false,
    tab: 'privacy',
  });

  const [cookieBannerVisible, setCookieBannerVisible] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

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
      .then((data: { authenticated?: boolean; reader?: ReaderProfile | null } | null) => {
        if (!active || !data) return;
        if (data.authenticated && data.reader) {
          setReader(data.reader);
        }
      })
      .catch(() => {
        // Session check failed silently; reader remains unauthenticated
      });

    return () => {
      active = false;
    };
  }, []);

  const handleNavigate = useCallback((page: AppPage) => {
    setCurrentPage(page);
    if (page === 'editions') {
      setEditionsSubView('archive');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleScrollToContact = useCallback(() => {
    const el = document.getElementById('contacto-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  const handleOpenEditionSummary = useCallback((editionId: 1 | 2 | 3) => {
    setSelectedEditionId(editionId);
    setCurrentPage('editions');
    setEditionsSubView('summary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleAuthSuccess = useCallback((newReader: ReaderProfile, token: string) => {
    setReader(newReader);
    setSessionToken(token);
    setAuthModalOpen(false);
    setCurrentPage('editions');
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
  }, [sessionToken]);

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
        onLogout={() => void handleLogout()}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col outline-none">
        {currentPage === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onOpenEditionSummary={handleOpenEditionSummary}
          />
        )}

        {currentPage === 'editions' && (
          <EditionsView
            subView={editionsSubView}
            selectedEditionId={selectedEditionId}
            isIdentified={Boolean(reader)}
            onChangeSubView={setEditionsSubView}
            onSelectEdition={setSelectedEditionId}
            onNavigate={handleNavigate}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentPage === 'about' && <AboutView onNavigate={handleNavigate} />}
      </main>

      <Footer
        onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onOpenLegal={(tab) => setLegalModalState({ open: true, tab })}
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

      <Analytics />
    </div>
  );
}
