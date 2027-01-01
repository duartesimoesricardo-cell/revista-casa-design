export type AppPage = 'home' | 'editions' | 'about';
export type EditionsSubView = 'archive' | 'summary' | 'reader';
export type ReadingMode = 'spread' | 'single';
export type LegalTab = 'privacy' | 'cookies' | 'terms' | 'refund' | 'rights';

export interface ReaderProfile {
  fullName: string;
  phoneMasked?: string;
  email?: string;
  avatarUrl?: string;
  authProvider?: 'phone' | 'google';
  needsPhone?: boolean;
  marketingOptIn?: boolean;
}

export interface EditionHighlight {
  title: string;
  subtitle: string;
  page: number;
}

export interface EditionInfo {
  id: 1 | 2 | 3;
  numberLabel: string;
  dateLabel: string;
  title: string;
  shortTitle: string;
  description: string;
  pdfUrl: string;
  featured?: boolean;
  defaultPageCount: number;
  highlights: EditionHighlight[];
}
