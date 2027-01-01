import { MAGAZINE_EDITIONS } from '../data/editions';
import type { AppPage, EditionsSubView } from '../types';

export const DEFAULT_SITE_URL = 'https://revistacasaedesign.com.br';

export interface AppRouteState {
  page: AppPage;
  subView: EditionsSubView;
  editionId: 1 | 2 | 3;
}

export interface SeoMetadata {
  title: string;
  description: string;
  canonical: string;
  ogType: 'website' | 'article';
  robots: 'index, follow' | 'noindex, nofollow';
  jsonLd: Record<string, unknown>;
}

export function getPublicSiteOrigin(): string {
  const fromEnv =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_SITE_URL === 'string' &&
    import.meta.env.VITE_SITE_URL.trim();

  if (fromEnv) {
    return fromEnv.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }

  return DEFAULT_SITE_URL;
}

export function buildAppPath(
  page: AppPage,
  subView: EditionsSubView = 'archive',
  editionId: 1 | 2 | 3 = 3,
): string {
  if (page === 'about') return '/quem-somos';
  if (page === 'editions') {
    const slug = `edicao-0${editionId}`;
    if (subView === 'summary') return `/edicoes/${slug}`;
    if (subView === 'reader') return `/edicoes/${slug}/ler`;
    return '/edicoes';
  }
  return '/';
}

export function parseAppRoute(pathname: string): AppRouteState {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';

  if (clean === '/quem-somos' || clean === '/about') {
    return { page: 'about', subView: 'archive', editionId: 3 };
  }

  if (clean === '/edicoes' || clean === '/editions') {
    return { page: 'editions', subView: 'archive', editionId: 3 };
  }

  const readerMatch = clean.match(/^\/edicoes\/edicao-0?([123])\/ler$/i);
  if (readerMatch) {
    return {
      page: 'editions',
      subView: 'reader',
      editionId: Number(readerMatch[1]) as 1 | 2 | 3,
    };
  }

  const summaryMatch = clean.match(/^\/edicoes\/edicao-0?([123])$/i);
  if (summaryMatch) {
    return {
      page: 'editions',
      subView: 'summary',
      editionId: Number(summaryMatch[1]) as 1 | 2 | 3,
    };
  }

  return { page: 'home', subView: 'archive', editionId: 3 };
}

export function getSeoMetadataForRoute(
  route: AppRouteState,
  siteOrigin: string = DEFAULT_SITE_URL,
): SeoMetadata {
  const origin = siteOrigin.replace(/\/+$/, '');
  const path = buildAppPath(route.page, route.subView, route.editionId);
  const canonical = `${origin}${path === '/' ? '/' : path}`;

  const orgSchema = {
    '@type': 'Organization',
    name: 'Revista Casa & Design',
    url: `${origin}/`,
    sameAs: ['https://instagram.com/revistacasaedesignoficial'],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Pelotas',
      addressRegion: 'RS',
      addressCountry: 'BR',
    },
  };

  if (route.page === 'about') {
    return {
      title: 'Quem Somos — Revista Casa & Design',
      description:
        'Conheça a Revista Casa & Design, publicação nascida em Pelotas em 2026 dedicada à arquitetura, design, patrimônio e estilo de vida no Sul.',
      canonical,
      ogType: 'website',
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: 'Quem Somos — Revista Casa & Design',
        url: canonical,
        publisher: orgSchema,
      },
    };
  }

  if (route.page === 'editions') {
    const edition = MAGAZINE_EDITIONS[route.editionId];

    if (route.subView === 'reader') {
      return {
        title: `Leitor ${edition.numberLabel} — Casa & Design`,
        description: `Leitura digital interativa da ${edition.title} da Revista Casa & Design.`,
        canonical: `${origin}/edicoes/edicao-0${edition.id}`,
        ogType: 'article',
        robots: 'noindex, nofollow',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `Leitor ${edition.numberLabel} — Casa & Design`,
          url: canonical,
        },
      };
    }

    if (route.subView === 'summary') {
      const titles: Record<1 | 2 | 3, string> = {
        3: 'Edição 03: Lançamento — Casa & Design',
        2: 'Edição 02: Setembro 2026 — Casa & Design',
        1: 'Edição 01: Inaugural — Casa & Design',
      };
      return {
        title: titles[edition.id],
        description: edition.description.slice(0, 158),
        canonical,
        ogType: 'article',
        robots: 'index, follow',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'PublicationIssue',
          issueNumber: String(edition.id).padStart(2, '0'),
          name: edition.title,
          description: edition.description,
          url: canonical,
          isPartOf: {
            '@type': 'Periodical',
            name: 'Revista Casa & Design',
            url: `${origin}/`,
          },
          publisher: orgSchema,
        },
      };
    }

    return {
      title: 'Edições — Revista Casa & Design',
      description:
        'Explore o arquivo digital da Revista Casa & Design com edições de arquitetura, interiores, patrimônio histórico e design no Sul do Brasil.',
      canonical,
      ogType: 'website',
      robots: 'index, follow',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Edições — Revista Casa & Design',
        url: canonical,
        publisher: orgSchema,
      },
    };
  }

  return {
    title: 'Casa & Design — Revista de Arquitetura e Design',
    description:
      'Revista digital de arquitetura, design de interiores e estilo de vida em Pelotas e Rio Grande. Leia gratuitamente nossas edições.',
    canonical,
    ogType: 'website',
    robots: 'index, follow',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Periodical',
      name: 'Revista Casa & Design',
      url: `${origin}/`,
      description:
        'Revista digital de arquitetura, design de interiores e estilo de vida em Pelotas e Rio Grande.',
      inLanguage: 'pt-BR',
      publisher: orgSchema,
    },
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyClientSeo(route: AppRouteState): void {
  if (typeof document === 'undefined') return;
  const siteOrigin = getPublicSiteOrigin();
  const meta = getSeoMetadataForRoute(route, siteOrigin);

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);
  upsertCanonical(meta.canonical);

  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', meta.canonical);
  upsertMeta('property', 'og:site_name', 'Casa & Design');

  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);

  let script = document.getElementById('seo-jsonld');
  if (!script) {
    script = document.createElement('script');
    script.id = 'seo-jsonld';
    script.setAttribute('type', 'application/ld+json');
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(meta.jsonLd);
}
