import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const DEFAULT_SITE_URL = 'https://revistacasaedesign.com.br';
const rawSiteUrl = (process.env.VITE_SITE_URL || '').trim();
const SITE_URL =
  rawSiteUrl && rawSiteUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(rawSiteUrl)
    ? rawSiteUrl.replace(/\/+$/, '')
    : DEFAULT_SITE_URL;

function findHashedAsset(prefix) {
  const assetsDir = path.join(DIST_DIR, 'assets');
  if (!fs.existsSync(assetsDir)) return null;
  const match = fs.readdirSync(assetsDir).find((file) => file.startsWith(prefix));
  return match ? `/assets/${match}` : null;
}

const heroDesktopUrl = findHashedAsset('hero-desktop') || '/favicon.jpg';
const aboutDesktopUrl = findHashedAsset('about-desktop') || heroDesktopUrl;
const logoUrl = findHashedAsset('logo') || '/favicon.jpg';
const editionThumbUrls = {
  1: findHashedAsset('edicao-01-thumb') || aboutDesktopUrl,
  2: findHashedAsset('edicao-02-thumb') || aboutDesktopUrl,
  3: findHashedAsset('edicao-03-thumb') || aboutDesktopUrl,
};

const EDITIONS = [
  {
    id: 3,
    slug: 'edicao-03',
    numberLabel: 'Edição 03',
    dateLabel: 'Novembro 2026',
    title: 'Edição 03 · Especial de Lançamento',
    seoTitle: 'Edição 03: Lançamento — Casa & Design',
    shortTitle: 'Especial de Lançamento',
    description:
      'A nova edição chega em destaque com projetos autorais, matérias exclusivas, tendências de arquitetura e design de interiores no Sul do Brasil.',
    highlights: [
      {
        title: 'Capa e Matéria Especial de Lançamento',
        subtitle: 'Arquitetura contemporânea dialogando com a luz natural e materiais brutos',
        page: 1,
      },
      {
        title: 'Projetos Autorais de Arquitetura e Interiores',
        subtitle: 'Residências e espaços comerciais concebidos no eixo Pelotas–Rio Grande',
        page: 2,
      },
      {
        title: 'Tendências, Materiais e Iluminação',
        subtitle: 'Pedra natural, marcenaria de precisão e conforto luminotécnico',
        page: 4,
      },
      {
        title: 'Entrevistas e Destaques da Temporada',
        subtitle: 'Perfis de escritórios, curadoria e agenda cultural da região Sul',
        page: 6,
      },
    ],
  },
  {
    id: 2,
    slug: 'edicao-02',
    numberLabel: 'Edição 02',
    dateLabel: 'Setembro 2026',
    title: 'Edição 02 · Setembro 2026',
    seoTitle: 'Edição 02: Setembro 2026 — Casa & Design',
    shortTitle: 'Setembro 2026',
    description:
      'CASACOR RS, Charqueada Santa Rita, Casa Yller e intervenções urbanas de grande relevância cultural e arquitetônica.',
    highlights: [
      {
        title: 'Cobertura Completa CASACOR RS',
        subtitle: 'Os ambientes, conceitos espaciais e escolhas de mobiliário da mostra',
        page: 1,
      },
      {
        title: 'Charqueada Santa Rita: História e Preservação',
        subtitle: 'Memória construtiva e restauro no patrimônio histórico pelotense',
        page: 2,
      },
      {
        title: 'Projeto Casa Yller: Inovação e Conforto',
        subtitle: 'Integração entre paisagem, eficiência térmica e desenho limpo',
        page: 4,
      },
      {
        title: 'Expediente e Direção Editorial',
        subtitle: 'Créditos, parceiros institucionais e notas da redação',
        page: 6,
      },
    ],
  },
  {
    id: 1,
    slug: 'edicao-01',
    numberLabel: 'Edição 01',
    dateLabel: 'Julho 2026',
    title: 'Edição 01 · Inaugural',
    seoTitle: 'Edição 01: Inaugural — Casa & Design',
    shortTitle: 'Edição Inaugural',
    description:
      'Milão, Modernismo, Theatro Sete de Abril e os novos horizontes da arquitetura contemporânea.',
    highlights: [
      {
        title: 'Especial Milão: Tendências Internacionais de Design',
        subtitle: 'Leituras da Semana de Design e o retorno às formas essenciais',
        page: 1,
      },
      {
        title: 'Modernismo na Arquitetura Contemporânea',
        subtitle: 'Permanências, proporções e legado no desenho urbano gaúcho',
        page: 2,
      },
      {
        title: 'Restauração do Theatro Sete de Abril',
        subtitle: 'Técnica, acústica e preservação de um marco histórico de Pelotas',
        page: 4,
      },
      {
        title: 'Entrevistas Exclusivas com Arquitetos de Destaque',
        subtitle: 'Diálogos sobre ofício, cidade e o futuro do morar',
        page: 6,
      },
    ],
  },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function orgSchema() {
  return {
    '@type': 'Organization',
    name: 'Revista Casa & Design',
    url: `${SITE_URL}/`,
    sameAs: ['https://instagram.com/revistacasaedesignoficial'],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Pelotas',
      addressRegion: 'RS',
      addressCountry: 'BR',
    },
  };
}

function sharedShell(mainHtml) {
  return `<div class="min-h-screen flex flex-col bg-[#F7F4ED] text-[#1C1917]">
  <header class="sticky top-0 z-50 bg-[#F7F4ED]/95 backdrop-blur-md border-b border-[#E6DECB]">
    <div class="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-4">
      <a href="/" aria-label="Página inicial da Revista Casa &amp; Design" class="flex items-center whitespace-nowrap shrink-0">
        <img src="${logoUrl}" alt="Casa &amp; Design" width="640" height="320" class="h-10 sm:h-12 w-auto max-w-[145px] sm:max-w-[200px] object-contain block" />
      </a>
      <nav aria-label="Navegação principal" class="hidden md:flex items-center gap-7 text-xs font-semibold tracking-widest uppercase text-[#57534E]">
        <a href="/">Início</a>
        <a href="/edicoes">Edições</a>
        <a href="/quem-somos">Quem Somos</a>
        <a href="#contacto-section">Contato</a>
      </nav>
      <a href="/edicoes" class="px-4 py-2 bg-[#1C1917] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase whitespace-nowrap shrink-0">Ler Edições</a>
    </div>
  </header>
  <main id="main-content" class="flex-1 flex flex-col">
    ${mainHtml}
  </main>
  <footer id="contacto-section" class="bg-[#1C1917] text-[#F7F4ED] border-t border-[#E6DECB]/20 py-12 px-4 sm:px-8">
    <div class="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-start text-center md:text-left">
      <div class="space-y-2">
        <h2 class="font-editorial text-2xl font-bold text-white">Casa &amp; <span class="text-[#D49E56]">Design</span></h2>
        <p class="text-xs text-stone-300 leading-relaxed">Arquitetura, design e estilo de vida em uma plataforma editorial de excelência. Pelotas e Rio Grande · RS, Brasil.</p>
      </div>
      <div class="space-y-2 text-xs text-stone-200">
        <p class="font-semibold text-[#E2B46A] uppercase tracking-widest text-[11px]">Contato Comercial &amp; LGPD</p>
        <p><a href="https://instagram.com/revistacasaedesignoficial" rel="noopener noreferrer">@revistacasaedesignoficial</a></p>
        <p><a href="mailto:comercial@revistacasaedesign.com.br">comercial@revistacasaedesign.com.br</a></p>
        <p><a href="tel:53999992907">(53) 99999-2907</a></p>
      </div>
      <nav aria-label="Navegação institucional" class="text-xs text-stone-300 md:text-right space-y-2">
        <p>© 2026 Casa &amp; Design. Todos os direitos reservados.</p>
        <div class="flex flex-wrap justify-center md:justify-end gap-x-4 gap-y-2 text-[#F3DBB3]">
          <a href="/">Início</a>
          <a href="/edicoes">Edições</a>
          <a href="/quem-somos">Quem Somos</a>
        </div>
      </nav>
    </div>
  </footer>
</div>`;
}

function renderHomeMain() {
  const circlesHtml = EDITIONS.map((ed, idx) => {
    const thumb = editionThumbUrls[ed.id] || aboutDesktopUrl;
    const isFeatured = idx === 0;
    return `<a href="/edicoes/${ed.slug}" aria-label="Abrir sumário da ${escapeHtml(ed.title)}" class="flex flex-col items-center text-center shrink-0">
          <span class="block w-28 h-28 sm:w-36 sm:h-36 md:w-40 md:h-40 rounded-full overflow-hidden p-1 bg-[#F7F4ED] ${
            isFeatured ? 'ring-2 ring-[#8C6424]/70' : 'ring-1 ring-[#D8CEBC]'
          }">
            <img src="${thumb}" alt="Capa da ${escapeHtml(ed.title)}" width="480" height="480" loading="lazy" class="w-full h-full object-cover rounded-full ${
              isFeatured ? '' : 'grayscale contrast-[1.06]'
            }" />
          </span>
          <span class="mt-4 text-xs sm:text-[13px] font-bold uppercase tracking-[0.16em] text-[#1C1917]">${ed.numberLabel}</span>
          <span class="mt-1 text-[11px] text-[#78716C]">${ed.dateLabel}</span>
        </a>`;
  }).join('\n');

  return `<section aria-label="Full banner comercial" class="w-full bg-white border-b border-[#E6DECB]">
      <div class="max-w-7xl mx-auto px-4 sm:px-8 py-5 min-h-[144px] md:min-h-[104px] flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <p class="text-[11px] uppercase tracking-[0.24em] font-semibold text-[#7D581B]">Full Banner · Vitrine Editorial</p>
          <p class="text-lg font-bold font-editorial text-[#1C1917]">Destaque sua marca na Casa &amp; Design</p>
          <p class="text-xs text-[#57534E]">Espaço publicitário premium para arquitetura, decoração e empreendimentos no Sul do RS.</p>
        </div>
        <a href="#contacto-section" class="px-5 py-2.5 bg-[#1C1917] text-white rounded-lg text-xs font-semibold uppercase tracking-wider">Anunciar Aqui</a>
      </div>
    </section>
    <section id="inicio" class="relative w-full aspect-square md:aspect-auto md:min-h-[64vh] flex items-center justify-center text-center px-4 sm:px-8 py-16 bg-[#1C1917] overflow-hidden">
      <img src="${heroDesktopUrl}" alt="Residência contemporânea em concreto aparente e madeira retratada na Casa &amp; Design" width="1920" height="1280" class="absolute inset-0 w-full h-full object-cover brightness-[0.76]" />
      <div class="relative z-20 max-w-3xl mx-auto space-y-5 text-white">
        <p class="text-xs uppercase tracking-[0.28em] font-semibold text-[#F3DBB3]">Arquitetura · Design · Estilo de Vida</p>
        <h1 class="text-3xl sm:text-5xl lg:text-6xl font-bold font-editorial leading-[1.12]">Um olhar sofisticado, atual e atemporal sobre o morar</h1>
        <p class="text-sm sm:text-base text-stone-200 leading-relaxed max-w-2xl mx-auto">A Casa &amp; Design reúne arquitetura, design e estilo de vida em uma plataforma editorial de excelência. Explore as nossas edições e inspire-se.</p>
        <div class="flex flex-wrap items-center justify-center gap-3">
          <a href="/edicoes" class="px-6 py-3 bg-[#7D581B] text-white rounded-lg text-xs font-semibold uppercase tracking-wider">Ir para as Edições</a>
          <a href="/quem-somos" class="px-6 py-3 bg-white/10 text-white border border-white/30 rounded-lg text-xs font-semibold uppercase tracking-wider">Quem Somos</a>
        </div>
      </div>
    </section>
    <section aria-labelledby="home-editions-heading" class="max-w-7xl mx-auto px-4 sm:px-8 pt-16 pb-10 w-full">
      <div class="flex items-start justify-center gap-6 sm:gap-12 md:gap-16 flex-wrap">${circlesHtml}</div>
      <h2 id="home-editions-heading" class="mt-12 text-center font-editorial text-2xl sm:text-3xl font-bold text-[#1C1917]">Nossas Edições</h2>
      <p class="mt-3 text-center text-xs sm:text-sm text-[#57534E]">Clique em uma capa para abrir diretamente o sumário e iniciar a leitura gratuita.</p>
    </section>`;
}

function renderEditionsArchiveMain() {
  const cards = EDITIONS.map(
    (ed) => `<article class="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] p-6 space-y-3">
      <p class="text-xs font-semibold uppercase tracking-widest text-[#7D581B]">${ed.numberLabel} · ${ed.dateLabel}</p>
      <h2 class="text-2xl font-bold font-editorial text-[#1C1917]">${escapeHtml(ed.title)}</h2>
      <p class="text-sm text-[#57534E] leading-relaxed">${escapeHtml(ed.description)}</p>
      <a href="/edicoes/${ed.slug}" class="inline-flex px-5 py-2.5 bg-[#1C1917] text-[#F7F4ED] rounded-lg text-xs font-semibold uppercase tracking-wider">Ver Sumário e Ler</a>
    </article>`,
  ).join('\n');

  return `<section class="max-w-5xl mx-auto px-4 sm:px-8 py-12 w-full space-y-8">
    <a href="/" class="inline-flex px-4 py-2 bg-[#EBE6DF] text-[#1C1917] rounded-lg text-xs font-semibold">Voltar ao Início</a>
    <div class="text-center space-y-2.5 max-w-2xl mx-auto">
      <p class="text-xs uppercase tracking-[0.22em] font-semibold text-[#7D581B]">Arquivo Digital</p>
      <h1 class="text-3xl sm:text-4xl font-bold font-editorial text-[#1C1917]">Edições Disponíveis</h1>
      <p class="text-sm text-[#57534E]">Explore o nosso arquivo e selecione a edição desejada para ver o sumário e iniciar a leitura.</p>
    </div>
    <div class="space-y-6">${cards}</div>
  </section>`;
}

function renderEditionSummaryMain(edition) {
  const items = edition.highlights
    .map(
      (item, idx) => `<li class="py-3 border-b border-[#E6DECB]">
      <h3 class="text-sm font-semibold text-[#1C1917]">${String(idx + 1).padStart(2, '0')}. ${escapeHtml(item.title)}</h3>
      <p class="text-xs text-[#57534E]">${escapeHtml(item.subtitle)} (Pág. ${String(item.page).padStart(2, '0')})</p>
    </li>`,
    )
    .join('\n');

  return `<section class="max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full">
    <article class="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] p-6 sm:p-10 space-y-6">
      <a href="/edicoes" class="inline-flex px-4 py-2 bg-[#EBE6DF] text-[#1C1917] rounded-lg text-xs font-semibold">Voltar às Edições</a>
      <p class="text-xs uppercase font-semibold tracking-widest text-[#7D581B]">${edition.numberLabel} · ${edition.dateLabel}</p>
      <h1 class="text-2xl sm:text-3xl font-bold font-editorial text-[#1C1917]">${escapeHtml(edition.title)}</h1>
      <p class="text-sm text-[#57534E] leading-relaxed">${escapeHtml(edition.description)}</p>
      <div>
        <h2 class="text-xs font-semibold uppercase tracking-widest text-[#7D581B] mb-3">Sumário &amp; Destaques da Edição</h2>
        <ol>${items}</ol>
      </div>
      <a href="/edicoes/${edition.slug}/ler" rel="nofollow" class="inline-flex px-6 py-3 bg-[#7D581B] text-white rounded-lg text-xs font-semibold uppercase tracking-wider">Iniciar Leitura</a>
    </article>
  </section>`;
}

function renderAboutMain() {
  return `<section class="max-w-4xl mx-auto px-4 sm:px-8 py-12 w-full space-y-6">
    <a href="/" class="inline-flex px-4 py-2 bg-[#EBE6DF] text-[#1C1917] rounded-lg text-xs font-semibold">Voltar ao Início</a>
    <article class="space-y-4">
      <p class="text-xs uppercase tracking-[0.22em] font-semibold text-[#7D581B]">Quem Somos</p>
      <h1 class="text-2xl sm:text-3xl font-bold font-editorial text-[#1C1917] leading-snug">Mais do que espaços, histórias que merecem ser contadas.</h1>
      <p class="text-sm text-[#44403C] leading-relaxed">A Revista Casa &amp; Design nasceu em Pelotas, em 2026, com o propósito de valorizar a arquitetura, o design, os interiores, a construção civil e o mercado imobiliário, dando visibilidade aos talentos, às ideias e às iniciativas que transformam o Sul do Brasil.</p>
      <p class="text-sm text-[#44403C] leading-relaxed">Com curadoria própria e um olhar contemporâneo, conectamos profissionais, marcas, projetos e pessoas que compartilham uma mesma visão: a de que a arquitetura e o design são capazes de transformar não apenas espaços, mas também experiências e modos de viver.</p>
      <p class="text-sm text-[#44403C] leading-relaxed">Com edições bimestrais, distribuição gratuita e direcionada, presença digital e experiências presenciais, a Casa &amp; Design consolida sua presença em Pelotas e Rio Grande na região Sul.</p>
      <img src="${aboutDesktopUrl}" alt="Residência com revestimento em pedra natural e madeira" width="1440" height="2160" loading="lazy" class="w-full max-w-md rounded-xl object-cover" />
    </article>
  </section>`;
}

function renderRouteHtml(template, route) {
  const canonical = `${SITE_URL}${route.path === '/' ? '/' : route.path}`;
  const ogImage = `${SITE_URL}${heroDesktopUrl}`;
  const headTags = [
    `<title>${escapeHtml(route.title)}</title>`,
    `<meta name="description" content="${escapeHtml(route.description)}" />`,
    `<meta name="robots" content="${route.robots}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta property="og:type" content="${route.ogType}" />`,
    `<meta property="og:title" content="${escapeHtml(route.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(route.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:site_name" content="Casa &amp; Design" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(route.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(route.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
    `<script id="seo-jsonld" type="application/ld+json">${JSON.stringify(route.jsonLd).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ');

  const headPattern = /<!-- SEO_HEAD_START -->[\s\S]*?<!-- SEO_HEAD_END -->/;
  const rootPattern = /<!-- PRERENDER_ROOT_START -->[\s\S]*?<!-- PRERENDER_ROOT_END -->/;
  if (!headPattern.test(template)) {
    throw new Error('[prerender] Missing SEO_HEAD_START/END markers in dist/index.html');
  }
  if (!rootPattern.test(template)) {
    throw new Error('[prerender] Missing PRERENDER_ROOT_START/END markers in dist/index.html');
  }

  let html = template;
  html = html.replace(
    headPattern,
    `<!-- SEO_HEAD_START -->\n    ${headTags}\n    <!-- SEO_HEAD_END -->`,
  );
  html = html.replace(
    rootPattern,
    `<!-- PRERENDER_ROOT_START -->\n    <div id="root">${sharedShell(route.mainHtml)}</div>\n    <!-- PRERENDER_ROOT_END -->`,
  );
  return html;
}

const routes = [
  {
    outFile: path.join(DIST_DIR, 'index.html'),
    path: '/',
    title: 'Casa & Design — Revista de Arquitetura e Design',
    description:
      'Revista digital de arquitetura, design de interiores e estilo de vida em Pelotas e Rio Grande. Leia gratuitamente nossas edições.',
    robots: 'index, follow',
    ogType: 'website',
    mainHtml: renderHomeMain(),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Periodical',
      name: 'Revista Casa & Design',
      url: `${SITE_URL}/`,
      description:
        'Revista digital de arquitetura, design de interiores e estilo de vida em Pelotas e Rio Grande.',
      inLanguage: 'pt-BR',
      publisher: orgSchema(),
    },
  },
  {
    outFile: path.join(DIST_DIR, 'edicoes', 'index.html'),
    path: '/edicoes',
    title: 'Edições — Revista Casa & Design',
    description:
      'Explore o arquivo digital da Revista Casa & Design com edições de arquitetura, interiores, patrimônio histórico e design no Sul do Brasil.',
    robots: 'index, follow',
    ogType: 'website',
    mainHtml: renderEditionsArchiveMain(),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Edições — Revista Casa & Design',
      url: `${SITE_URL}/edicoes`,
      publisher: orgSchema(),
    },
  },
  {
    outFile: path.join(DIST_DIR, 'quem-somos', 'index.html'),
    path: '/quem-somos',
    title: 'Quem Somos — Revista Casa & Design',
    description:
      'Conheça a Revista Casa & Design, publicação nascida em Pelotas em 2026 dedicada à arquitetura, design, patrimônio e estilo de vida no Sul.',
    robots: 'index, follow',
    ogType: 'website',
    mainHtml: renderAboutMain(),
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'Quem Somos — Revista Casa & Design',
      url: `${SITE_URL}/quem-somos`,
      publisher: orgSchema(),
    },
  },
  ...EDITIONS.flatMap((edition) => [
    {
      outFile: path.join(DIST_DIR, 'edicoes', edition.slug, 'index.html'),
      path: `/edicoes/${edition.slug}`,
      title: edition.seoTitle,
      description: edition.description.slice(0, 158),
      robots: 'index, follow',
      ogType: 'article',
      mainHtml: renderEditionSummaryMain(edition),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'PublicationIssue',
        issueNumber: String(edition.id).padStart(2, '0'),
        name: edition.title,
        description: edition.description,
        url: `${SITE_URL}/edicoes/${edition.slug}`,
        isPartOf: {
          '@type': 'Periodical',
          name: 'Revista Casa & Design',
          url: `${SITE_URL}/`,
        },
        publisher: orgSchema(),
      },
    },
    {
      outFile: path.join(DIST_DIR, 'edicoes', edition.slug, 'ler', 'index.html'),
      path: `/edicoes/${edition.slug}/ler`,
      title: `Leitor ${edition.numberLabel} — Casa & Design`,
      description: `Leitura digital interativa da ${edition.title} da Revista Casa & Design.`,
      robots: 'noindex, nofollow',
      ogType: 'article',
      mainHtml: renderEditionSummaryMain(edition),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: `Leitor ${edition.numberLabel} — Casa & Design`,
        url: `${SITE_URL}/edicoes/${edition.slug}/ler`,
      },
    },
  ]),
];

const templatePath = path.join(DIST_DIR, 'index.html');
if (!fs.existsSync(templatePath)) {
  console.error('[prerender] dist/index.html not found. Run vite build first.');
  process.exit(1);
}
const baseTemplate = fs.readFileSync(templatePath, 'utf8');

for (const route of routes) {
  fs.mkdirSync(path.dirname(route.outFile), { recursive: true });
  fs.writeFileSync(route.outFile, renderRouteHtml(baseTemplate, route), 'utf8');
}

const sitemapUrls = [
  { loc: `${SITE_URL}/`, changefreq: 'weekly', priority: '1.0' },
  { loc: `${SITE_URL}/edicoes`, changefreq: 'monthly', priority: '0.9' },
  { loc: `${SITE_URL}/edicoes/edicao-03`, changefreq: 'monthly', priority: '0.9' },
  { loc: `${SITE_URL}/edicoes/edicao-02`, changefreq: 'monthly', priority: '0.8' },
  { loc: `${SITE_URL}/edicoes/edicao-01`, changefreq: 'monthly', priority: '0.8' },
  { loc: `${SITE_URL}/quem-somos`, changefreq: 'yearly', priority: '0.7' },
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

const robotsTxt = `User-agent: *
Allow: /
Allow: /edicoes
Allow: /quem-somos

Disallow: /api/
Disallow: /auth/
Disallow: /edicoes/*/ler

Sitemap: ${SITE_URL}/sitemap.xml
`;
fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');

console.log(`[prerender] Generated ${routes.length} static HTML routes, sitemap.xml, and robots.txt for ${SITE_URL}`);
