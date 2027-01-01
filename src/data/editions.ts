import type { EditionInfo } from '../types';

export const MAGAZINE_EDITIONS: Record<1 | 2 | 3, EditionInfo> = {
  3: {
    id: 3,
    numberLabel: 'Edição 03',
    dateLabel: 'Novembro 2026',
    title: 'Edição 03 · Especial de Lançamento',
    shortTitle: 'Especial de Lançamento',
    description:
      'A nova edição chega em destaque com projetos autorais, matérias exclusivas, tendências de arquitetura e design de interiores no Sul do Brasil.',
    pdfUrl: '/assets/aistudio/edicao3_1d2bfcb7.pdf',
    featured: true,
    defaultPageCount: 8,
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
  2: {
    id: 2,
    numberLabel: 'Edição 02',
    dateLabel: 'Setembro 2026',
    title: 'Edição 02 · Setembro 2026',
    shortTitle: 'Setembro 2026',
    description:
      'CASACOR RS, Charqueada Santa Rita, Casa Yller e intervenções urbanas de grande relevância cultural e arquitetônica.',
    pdfUrl: '/assets/aistudio/edicao2_e905ca28.pdf',
    defaultPageCount: 8,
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
  1: {
    id: 1,
    numberLabel: 'Edição 01',
    dateLabel: 'Julho 2026',
    title: 'Edição 01 · Inaugural',
    shortTitle: 'Edição Inaugural',
    description:
      'Milão, Modernismo, Theatro Sete de Abril e os novos horizontes da arquitetura contemporânea.',
    pdfUrl: '/assets/aistudio/edicao1_cbe4a6c3.pdf',
    defaultPageCount: 8,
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
};

export const ORDERED_EDITIONS: EditionInfo[] = [
  MAGAZINE_EDITIONS[3],
  MAGAZINE_EDITIONS[2],
  MAGAZINE_EDITIONS[1],
];
