import { useState } from 'react';
import { LogOut, Menu, User, X } from 'lucide-react';
import logoImg from '../assets/media/logo.png';
import type { AppPage, ReaderProfile } from '../types';
import { Amp } from './Ampersand';

interface HeaderProps {
  currentPage: AppPage;
  reader: ReaderProfile | null;
  onNavigate: (page: AppPage) => void;
  onScrollToContact: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
}

export function Header({
  currentPage,
  reader,
  onNavigate,
  onScrollToContact,
  onOpenAuth,
  onOpenProfile,
  onLogout,
}: HeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: AppPage; label: string; href: string }[] = [
    { id: 'home', label: 'Início', href: '/' },
    { id: 'editions', label: 'Edições', href: '/edicoes' },
    { id: 'about', label: 'Quem Somos', href: '/quem-somos' },
  ];

  const handleMobileNav = (action: () => void) => {
    setMobileMenuOpen(false);
    action();
  };

  return (
    <header className="sticky top-0 z-50 bg-[#F7F4ED]/95 backdrop-blur-md border-b border-[#E6DECB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark / Logo */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
          className="flex items-center whitespace-nowrap shrink-0 group"
          aria-label="Página inicial da Revista Casa & Design"
        >
          {!logoFailed ? (
            <img
              src={logoImg}
              alt="Casa & Design"
              width={640}
              height={320}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-10 sm:h-12 w-auto max-w-[145px] sm:max-w-[200px] object-contain block"
            />
          ) : (
            <span className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
              Casa <Amp className="text-[#8C6424] font-normal" /> Design
            </span>
          )}
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 text-xs font-semibold tracking-widest uppercase text-[#57534E]"
        >
          {navItems.map((item) => {
            const isActive = currentPage === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#7D581B] border-[#7D581B]'
                    : 'border-transparent hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href="#contacto-section"
            onClick={(e) => {
              e.preventDefault();
              onScrollToContact();
            }}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#1C1917] transition-colors"
          >
            Contato
          </a>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {reader ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenProfile}
                className="hidden sm:flex items-center gap-2 max-w-[210px] px-2 py-1 rounded-lg hover:bg-[#EBE6DF] transition-colors"
                title="Meu perfil e privacidade"
                aria-label="Abrir meu perfil e privacidade"
              >
                {reader.avatarUrl ? (
                  <img
                    src={reader.avatarUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border border-[#D6CEBE] shrink-0"
                  />
                ) : (
                  <User className="w-4 h-4 text-[#7D581B] shrink-0" aria-hidden="true" />
                )}
                <span className="text-xs font-medium text-[#57534E] truncate">
                  {reader.fullName}
                </span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-3.5 py-2 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sair</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Identificar-se</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-[#1C1917] hover:bg-[#EBE6DF] transition-colors"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-main-nav"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible mobile navigation drawer (keeps sticky bar compact) */}
      {mobileMenuOpen && (
        <nav
          id="mobile-main-nav"
          aria-label="Navegação móvel"
          className="md:hidden border-t border-[#E6DECB] bg-[#F7F4ED] px-4 py-3 flex flex-col gap-1"
        >
          {navItems.map((item) => {
            const isActive = currentPage === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleMobileNav(() => onNavigate(item.id));
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`text-left px-3 py-2.5 rounded-lg text-xs font-semibold tracking-widest uppercase transition-colors ${
                  isActive
                    ? 'bg-[#EBE6DF] text-[#7D581B]'
                    : 'text-[#57534E] hover:bg-[#EBE6DF]/60 hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href="#contacto-section"
            onClick={(e) => {
              e.preventDefault();
              handleMobileNav(onScrollToContact);
            }}
            className="text-left px-3 py-2.5 rounded-lg text-xs font-semibold tracking-widest uppercase text-[#57534E] hover:bg-[#EBE6DF]/60 hover:text-[#1C1917] transition-colors"
          >
            Contato
          </a>
          {reader && (
            <button
              type="button"
              onClick={() => handleMobileNav(onOpenProfile)}
              className="text-left px-3 py-2.5 rounded-lg text-xs font-semibold tracking-widest uppercase text-[#7D581B] hover:bg-[#EBE6DF]/60 transition-colors flex items-center gap-2"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>Meu Perfil e Privacidade</span>
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
