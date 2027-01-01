import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
} from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Expand,
  FileText,
  List,
  Lock,
  ZoomIn,
} from 'lucide-react';
import { MAGAZINE_EDITIONS, ORDERED_EDITIONS } from '../data/editions';
import type {
  AppPage,
  EditionsSubView,
  EditionInfo,
  ReadingMode,
} from '../types';
import { renderEditionPageToCanvas } from '../utils/pdfEngine';
import { Amp } from './Ampersand';
import { ContactSection } from './ContactSection';
import { ZoomModal } from './ZoomModal';

interface EditionsViewProps {
  subView: EditionsSubView;
  selectedEditionId: 1 | 2 | 3;
  isIdentified: boolean;
  onChangeSubView: (view: EditionsSubView) => void;
  onSelectEdition: (id: 1 | 2 | 3) => void;
  onNavigate: (page: AppPage) => void;
  onOpenAuth: () => void;
}

function CoverThumbnail({ edition }: { edition: EditionInfo }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const thumbScale = typeof window !== 'undefined' && window.innerWidth < 768 ? 0.38 : 0.55;
    renderEditionPageToCanvas(edition.id, 1, canvas, thumbScale)
      .then(() => {
        if (active) setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [edition.id]);

  return (
    <div
      className={`mx-auto sm:mx-0 bg-[#EBE6DF] rounded-lg border border-[#E6DECB] relative overflow-hidden shrink-0 flex items-center justify-center ${
        edition.featured ? 'w-48 h-64 sm:w-52 sm:h-72' : 'w-40 h-56 sm:w-44 sm:h-60'
      }`}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Prévia da capa da ${edition.title}`}
        className="w-full h-full object-contain rounded-lg"
      />
      {!loaded && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F7F4ED] text-[#7D581B] text-xs font-medium">
          <span>Carregando capa...</span>
        </div>
      )}
    </div>
  );
}

export function EditionsView({
  subView,
  selectedEditionId,
  isIdentified,
  onChangeSubView,
  onSelectEdition,
  onNavigate,
  onOpenAuth,
}: EditionsViewProps) {
  const edition = MAGAZINE_EDITIONS[selectedEditionId];

  const [totalPages, setTotalPages] = useState(edition.defaultPageCount);
  const [readingMode, setReadingMode] = useState<ReadingMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'single' : 'spread',
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [currentLeftPage, setCurrentLeftPage] = useState(1);
  const [isFlipping, setIsFlipping] = useState(false);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [usingEditorialPreview, setUsingEditorialPreview] = useState(false);

  const [zoomState, setZoomState] = useState<{
    open: boolean;
    mode: 'page' | 'frame';
    page: number;
  }>({ open: false, mode: 'page', page: 1 });

  const summaryCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasLeftRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRightRef = useRef<HTMLCanvasElement | null>(null);
  const singleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const singleContainerRef = useRef<HTMLDivElement | null>(null);
  const spreadContainerRef = useRef<HTMLDivElement | null>(null);
  const leftWrapperRef = useRef<HTMLDivElement | null>(null);
  const rightWrapperRef = useRef<HTMLDivElement | null>(null);
  const animLeafRef = useRef<HTMLDivElement | null>(null);
  const leafFrontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const leafBackCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const touchStartXRef = useRef(0);
  const flipTimeoutRef = useRef<number | null>(null);

  const clearFlipTimer = useCallback(() => {
    if (flipTimeoutRef.current !== null) {
      window.clearTimeout(flipTimeoutRef.current);
      flipTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearFlipTimer();
  }, [clearFlipTimer]);

  // Reset per-edition reading state cleanly whenever the selected edition changes
  useEffect(() => {
    clearFlipTimer();
    setIsFlipping(false);
    setTotalPages(MAGAZINE_EDITIONS[selectedEditionId].defaultPageCount);
    setCurrentPage(1);
    setCurrentLeftPage(1);
    setUsingEditorialPreview(false);
  }, [selectedEditionId, clearFlipTimer]);

  const currentRightPage =
    currentLeftPage === 1 ? 1 : Math.min(currentLeftPage + 1, totalPages);

  // Render summary cover when entering summary view
  useEffect(() => {
    if (subView !== 'summary') return;
    const canvas = summaryCanvasRef.current;
    if (!canvas) return;
    let active = true;

    renderEditionPageToCanvas(selectedEditionId, 1, canvas, 0.65).then((loaded) => {
      if (!active) return;
      setTotalPages(loaded.totalPages);
      setUsingEditorialPreview(loaded.isFallback);
    });

    return () => {
      active = false;
    };
  }, [subView, selectedEditionId]);

  const drawReaderStatic = useCallback(
    async (leftP: number, singleP: number, mode: ReadingMode) => {
      if (!isIdentified) return;
      setIsRenderingPage(true);

      try {
        if (mode === 'spread') {
          if (leftP === 1) {
            if (canvasRightRef.current) {
              const loaded = await renderEditionPageToCanvas(
                selectedEditionId,
                1,
                canvasRightRef.current,
                1.35,
              );
              setTotalPages(loaded.totalPages);
              setUsingEditorialPreview(loaded.isFallback);
            }
          } else {
            const rightP = Math.min(leftP + 1, totalPages);
            if (canvasLeftRef.current) {
              const loaded = await renderEditionPageToCanvas(
                selectedEditionId,
                leftP,
                canvasLeftRef.current,
                1.35,
              );
              setTotalPages(loaded.totalPages);
              setUsingEditorialPreview(loaded.isFallback);
            }
            if (leftP < totalPages && canvasRightRef.current) {
              await renderEditionPageToCanvas(
                selectedEditionId,
                rightP,
                canvasRightRef.current,
                1.35,
              );
            }
          }
        } else if (singleCanvasRef.current) {
          const scale = typeof window !== 'undefined' && window.innerWidth < 768 ? 1.25 : 1.5;
          const loaded = await renderEditionPageToCanvas(
            selectedEditionId,
            singleP,
            singleCanvasRef.current,
            scale,
          );
          setTotalPages(loaded.totalPages);
          setUsingEditorialPreview(loaded.isFallback);
        }
      } finally {
        setIsRenderingPage(false);
      }
    },
    [isIdentified, selectedEditionId, totalPages],
  );

  useEffect(() => {
    if (subView !== 'reader' || !isIdentified || isFlipping) return;
    void drawReaderStatic(currentLeftPage, currentPage, readingMode);
  }, [subView, isIdentified, isFlipping, currentLeftPage, currentPage, readingMode, drawReaderStatic]);

  const runSpreadFlip = useCallback(
    async (direction: 'next' | 'prev') => {
      if (isFlipping || !isIdentified) return;
      const spreadEl = spreadContainerRef.current;
      const leftEl = leftWrapperRef.current;
      const rightEl = rightWrapperRef.current;
      const leafEl = animLeafRef.current;
      const leafFront = leafFrontCanvasRef.current;
      const leafBack = leafBackCanvasRef.current;
      const canvasL = canvasLeftRef.current;
      const canvasR = canvasRightRef.current;

      if (!spreadEl || !leftEl || !rightEl || !leafEl || !leafFront || !leafBack || !canvasL || !canvasR) {
        return;
      }

      const refWrapper = currentLeftPage === 1 || currentLeftPage < totalPages ? rightEl : leftEl;
      const rect = refWrapper.getBoundingClientRect();
      const stageRect = spreadEl.getBoundingClientRect();

      setIsFlipping(true);
      leafEl.style.width = `${rect.width}px`;
      leafEl.style.height = `${rect.height}px`;
      leafEl.style.top = `${rect.top - stageRect.top}px`;

      if (direction === 'next') {
        const oldRight = currentRightPage;
        const newLeft = currentLeftPage === 1 ? 2 : currentLeftPage + 2;
        const newRight = Math.min(newLeft + 1, totalPages);

        await renderEditionPageToCanvas(selectedEditionId, oldRight, leafFront, 1.35);
        await renderEditionPageToCanvas(selectedEditionId, newLeft, leafBack, 1.35);

        leafEl.style.transition = 'none';
        leafEl.style.left = `${rect.left - stageRect.left}px`;
        leafEl.style.transformOrigin = 'left center';
        leafEl.style.transform = 'rotateY(0deg)';
        leafEl.classList.remove('hidden');

        if (newLeft < totalPages) {
          await renderEditionPageToCanvas(selectedEditionId, newRight, canvasR, 1.35);
        }

        void leafEl.offsetWidth;
        leafEl.style.transition = 'transform 0.52s cubic-bezier(0.645, 0.045, 0.355, 1.000)';
        leafEl.style.transform = 'rotateY(-180deg)';

        clearFlipTimer();
        flipTimeoutRef.current = window.setTimeout(() => {
          flipTimeoutRef.current = null;
          setCurrentLeftPage(newLeft);
          setCurrentPage(newLeft);
          leafEl.classList.add('hidden');
          setIsFlipping(false);
        }, 540);
      } else {
        const oldLeft = currentLeftPage;
        const newLeft = currentLeftPage <= 2 ? 1 : currentLeftPage - 2;
        const newRight = newLeft === 1 ? 1 : newLeft + 1;

        await renderEditionPageToCanvas(selectedEditionId, oldLeft, leafBack, 1.35);
        await renderEditionPageToCanvas(selectedEditionId, newRight, leafFront, 1.35);

        const leftRect = leftEl.getBoundingClientRect();
        leafEl.style.transition = 'none';
        leafEl.style.left = `${leftRect.right - stageRect.left}px`;
        leafEl.style.transformOrigin = 'left center';
        leafEl.style.transform = 'rotateY(-180deg)';
        leafEl.classList.remove('hidden');

        if (newLeft > 1) {
          await renderEditionPageToCanvas(selectedEditionId, newLeft, canvasL, 1.35);
        }

        void leafEl.offsetWidth;
        leafEl.style.transition = 'transform 0.52s cubic-bezier(0.645, 0.045, 0.355, 1.000)';
        leafEl.style.transform = 'rotateY(0deg)';

        clearFlipTimer();
        flipTimeoutRef.current = window.setTimeout(() => {
          flipTimeoutRef.current = null;
          setCurrentLeftPage(newLeft);
          setCurrentPage(newLeft);
          leafEl.classList.add('hidden');
          setIsFlipping(false);
        }, 540);
      }
    },
    [isFlipping, isIdentified, currentLeftPage, currentRightPage, totalPages, selectedEditionId, clearFlipTimer],
  );

  const runSingleFlip = useCallback(
    (direction: 'next' | 'prev', targetPage: number) => {
      if (isFlipping || !isIdentified) return;
      const el = singleContainerRef.current;
      setIsFlipping(true);
      if (el) {
        el.style.transform =
          direction === 'next' ? 'rotateY(-65deg) scale(0.96)' : 'rotateY(65deg) scale(0.96)';
        el.style.opacity = '0.3';
      }
      clearFlipTimer();
      flipTimeoutRef.current = window.setTimeout(() => {
        flipTimeoutRef.current = null;
        setCurrentPage(targetPage);
        if (el) {
          el.style.transform = 'rotateY(0deg) scale(1)';
          el.style.opacity = '1';
        }
        setIsFlipping(false);
      }, 170);
    },
    [isFlipping, isIdentified, clearFlipTimer],
  );

  const handleNext = useCallback(() => {
    if (isFlipping || !isIdentified) return;
    if (readingMode === 'spread') {
      if (currentRightPage < totalPages) {
        void runSpreadFlip('next');
      }
    } else if (currentPage < totalPages) {
      runSingleFlip('next', currentPage + 1);
    }
  }, [
    isFlipping,
    isIdentified,
    readingMode,
    currentRightPage,
    totalPages,
    currentPage,
    runSpreadFlip,
    runSingleFlip,
  ]);

  const handlePrev = useCallback(() => {
    if (isFlipping || !isIdentified) return;
    if (readingMode === 'spread') {
      if (currentLeftPage > 1) {
        void runSpreadFlip('prev');
      }
    } else if (currentPage > 1) {
      runSingleFlip('prev', currentPage - 1);
    }
  }, [
    isFlipping,
    isIdentified,
    readingMode,
    currentLeftPage,
    currentPage,
    runSpreadFlip,
    runSingleFlip,
  ]);

  // Keyboard navigation when reader is open (and zoom modal closed)
  useEffect(() => {
    if (subView !== 'reader' || !isIdentified || zoomState.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subView, isIdentified, zoomState.open, handleNext, handlePrev]);

  const handleOpenSummary = (id: 1 | 2 | 3) => {
    onSelectEdition(id);
    onChangeSubView('summary');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartReading = (startPage = 1) => {
    const mode: ReadingMode =
      typeof window !== 'undefined' && window.innerWidth < 768 ? 'single' : readingMode;
    setReadingMode(mode);
    const clamped = Math.max(1, Math.min(startPage, totalPages));
    const syncedLeft = clamped === 1 ? 1 : clamped % 2 === 0 ? clamped : clamped - 1;
    setCurrentPage(clamped);
    setCurrentLeftPage(syncedLeft);
    onChangeSubView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(targetPage, totalPages));
    const syncedLeft = clamped === 1 ? 1 : clamped % 2 === 0 ? clamped : clamped - 1;
    setCurrentPage(clamped);
    setCurrentLeftPage(syncedLeft);
  };

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.changedTouches[0].screenX;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const touchEndX = e.changedTouches[0].screenX;
    if (touchEndX < touchStartXRef.current - 50) handleNext();
    if (touchEndX > touchStartXRef.current + 50) handlePrev();
  };

  const leadEdition = ORDERED_EDITIONS[0];
  const secondaryEditions = ORDERED_EDITIONS.slice(1);

  return (
    <div className="flex-1 flex flex-col">
      {/* SUBVIEW 1: ARQUIVO DIGITAL */}
      {subView === 'archive' && (
        <section id="editions-section" className="max-w-7xl mx-auto px-4 sm:px-8 py-12 w-full">
          <div className="mb-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('home');
              }}
              className="px-4 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Voltar ao Início</span>
            </a>
          </div>

          <div className="mb-12 text-center space-y-2.5 max-w-2xl mx-auto">
            <p className="text-xs uppercase tracking-[0.22em] font-semibold text-[#7D581B]">
              Arquivo Digital
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold font-editorial text-[#1C1917] text-balance">
              Edições Disponíveis
            </h1>
            <p className="text-sm text-[#57534E]">
              Explore o nosso arquivo e selecione a edição desejada para ver o sumário e iniciar a
              leitura.
            </p>
          </div>

          <div className="max-w-5xl mx-auto space-y-8">
            {/* Lead Story: Edição 03 */}
            <article className="bg-[#FBF9F5] rounded-xl border border-[#AE843E] p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row gap-6 sm:gap-8 items-center sm:items-stretch">
              <CoverThumbnail edition={leadEdition} />

              <div className="flex-1 flex flex-col justify-between text-center sm:text-left">
                <div className="space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#7D581B]">
                    {leadEdition.numberLabel} <span aria-hidden="true">·</span> Destaque de Lançamento{' '}
                    <span aria-hidden="true">·</span> {leadEdition.dateLabel}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold font-editorial text-[#1C1917] text-balance">
                    {leadEdition.title}
                  </h2>
                  <p className="text-sm text-[#57534E] leading-relaxed">
                    {leadEdition.description}
                  </p>
                </div>

                <div className="pt-6">
                  <a
                    href={`/edicoes/edicao-0${leadEdition.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      handleOpenSummary(leadEdition.id);
                    }}
                    className="w-full sm:w-auto px-6 py-3.5 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <List className="w-4 h-4" aria-hidden="true" />
                    <span>Ver Sumário <Amp /> Ler Edição 03</span>
                  </a>
                </div>
              </div>
            </article>

            {/* Secondary Grid: Edições Anteriores */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {secondaryEditions.map((ed) => (
                <article
                  key={ed.id}
                  className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] p-6 flex flex-col sm:flex-row gap-6 items-center sm:items-stretch"
                >
                  <CoverThumbnail edition={ed} />
                  <div className="flex-1 flex flex-col justify-between text-center sm:text-left">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-[#7D581B]">
                        {ed.numberLabel} <span aria-hidden="true">·</span> {ed.dateLabel}
                      </p>
                      <h3 className="text-xl font-bold font-editorial text-[#1C1917]">
                        {ed.title}
                      </h3>
                      <p className="text-xs text-[#57534E] leading-relaxed">{ed.description}</p>
                    </div>
                    <div className="pt-4">
                      <a
                        href={`/edicoes/edicao-0${ed.id}`}
                        onClick={(e) => {
                          e.preventDefault();
                          handleOpenSummary(ed.id);
                        }}
                        className="w-full py-3 px-4 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                      >
                        <List className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ver Sumário <Amp /> Ler</span>
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SUBVIEW 2: SUMÁRIO DA EDIÇÃO */}
      {subView === 'summary' && (
        <section id="summary-section" className="max-w-4xl mx-auto px-4 sm:px-6 py-10 w-full">
          <div className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] p-6 sm:p-10 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DECB] pb-4">
              <a
                href="/edicoes"
                onClick={(e) => {
                  e.preventDefault();
                  onChangeSubView('archive');
                }}
                className="px-4 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Voltar às Edições</span>
              </a>
              <span className="text-xs uppercase font-semibold tracking-widest text-[#7D581B] font-tabular">
                {edition.numberLabel} <span aria-hidden="true">·</span> {edition.dateLabel}{' '}
                <span aria-hidden="true">·</span> {totalPages} páginas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
              <div className="flex flex-col items-center">
                <div className="w-48 h-72 bg-[#EBE6DF] rounded-lg border border-[#E6DECB] overflow-hidden flex items-center justify-center">
                  <canvas
                    ref={summaryCanvasRef}
                    role="img"
                    aria-label={`Capa da ${edition.title}`}
                    className="w-full h-full object-contain rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleStartReading(1)}
                  className="mt-4 w-full py-3.5 px-4 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Iniciar Leitura</span>
                </button>
              </div>

              <div className="md:col-span-2 space-y-5">
                <div className="space-y-2">
                  <h1 className="text-2xl sm:text-3xl font-bold font-editorial text-[#1C1917]">
                    {edition.title}
                  </h1>
                  <p className="text-sm text-[#57534E] leading-relaxed">{edition.description}</p>
                </div>

                <div className="border-t border-[#E6DECB] pt-5">
                  <h2 className="text-xs font-semibold uppercase tracking-widest text-[#7D581B] mb-4">
                    Sumário <Amp /> Destaques da Edição
                  </h2>
                  <ol className="divide-y divide-[#E6DECB]">
                    {edition.highlights.map((item, idx) => (
                      <li key={item.title}>
                        <button
                          type="button"
                          onClick={() => handleStartReading(item.page)}
                          className="w-full py-3 flex items-start justify-between gap-4 text-left group hover:bg-[#F7F4ED] px-2 -mx-2 rounded-lg transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <span className="font-tabular text-xs font-semibold text-[#7D581B] pt-0.5">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#1C1917] group-hover:text-[#7D581B] transition-colors">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#57534E] mt-0.5">{item.subtitle}</p>
                            </div>
                          </div>
                          <span className="font-tabular text-xs text-[#57534E] whitespace-nowrap shrink-0 pt-0.5">
                            Pág. {String(item.page).padStart(2, '0')}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SUBVIEW 3: LEITOR DIGITAL */}
      {subView === 'reader' && (
        <section id="reader-section" className="max-w-7xl mx-auto px-2 sm:px-6 py-8 w-full">
          <div className="bg-[#FBF9F5] rounded-xl border border-[#E6DECB] shadow-sm overflow-hidden flex flex-col">
            {/* Toolbar superior */}
            <div className="p-3 sm:p-5 border-b border-[#E6DECB] bg-[#F7F4ED] flex flex-wrap justify-between items-center gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onChangeSubView('summary')}
                  className="px-3.5 py-2 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <List className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sumário</span>
                </button>
                <div>
                  <p className="text-[11px] uppercase font-semibold tracking-widest text-[#7D581B]">
                    {edition.title}
                  </p>
                  <h2 className="text-xs sm:text-sm font-bold font-editorial text-[#1C1917] font-tabular">
                    {readingMode === 'spread'
                      ? currentLeftPage === 1
                        ? `Capa (Página 1 de ${totalPages})`
                        : `Páginas ${currentLeftPage}–${currentRightPage} de ${totalPages}`
                      : `Página ${currentPage} de ${totalPages}`}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {isIdentified && (
                  <label className="flex items-center gap-1.5 text-xs text-[#57534E]">
                    <span className="sr-only">Ir para página</span>
                    <select
                      aria-label="Selecionar página"
                      value={currentPage}
                      onChange={(e) => handleJumpToPage(Number(e.target.value))}
                      className="px-2.5 py-1.5 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-base sm:text-xs font-tabular text-[#1C1917]"
                    >
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
                        <option key={num} value={num}>
                          Pág. {String(num).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="hidden sm:flex items-center gap-1 bg-[#EBE6DF] p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setReadingMode('spread')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      readingMode === 'spread'
                        ? 'bg-[#1C1917] text-[#F7F4ED]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Modo Revista (Duplas)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReadingMode('single')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      readingMode === 'single'
                        ? 'bg-[#1C1917] text-[#F7F4ED]'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Página Única</span>
                  </button>
                </div>
              </div>
            </div>

            {usingEditorialPreview && isIdentified && (
              <div className="px-4 py-2 bg-[#F7F4ED] border-b border-[#E6DECB] text-[11px] text-[#57534E] text-center">
                Visualização editorial interativa ativa. Para exibir o PDF completo desta edição,
                adicione <code className="font-tabular">{edition.pdfUrl}</code> na pasta pública.
              </div>
            )}

            {/* Viewport do Leitor */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative bg-[#E7E1D6] p-2 sm:p-6 flex items-center justify-center min-h-[540px] sm:min-h-[680px] overflow-hidden"
            >
              {isRenderingPage && isIdentified && (
                <div
                  role="status"
                  aria-live="polite"
                  className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-lg bg-[#1C1917]/85 text-[#F7F4ED] text-[11px] font-medium backdrop-blur-sm"
                >
                  Carregando página...
                </div>
              )}
              {!isIdentified && (
                <div className="absolute inset-0 bg-[#FBF9F5]/95 backdrop-blur-sm z-30 flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-14 h-14 bg-[#8C6424]/15 text-[#7D581B] rounded-full flex items-center justify-center mb-4">
                    <Lock className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-2xl font-bold font-editorial text-[#1C1917] mb-2">
                    Leitura Liberada Mediante Identificação
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] max-w-md mb-6 leading-relaxed">
                    Conclua sua identificação rápida para folhear esta edição e receber avisos de
                    novas edições e novidades.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-6 py-3 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors"
                  >
                    Abrir Formulário de Acesso
                  </button>
                </div>
              )}

              {readingMode === 'spread' ? (
                <div
                  ref={spreadContainerRef}
                  className="book-stage flex flex-row justify-center items-center w-auto relative"
                >
                  <div
                    ref={leftWrapperRef}
                    style={{ display: currentLeftPage === 1 ? 'none' : 'block' }}
                    onClick={() =>
                      setZoomState({ open: true, mode: 'page', page: currentLeftPage })
                    }
                    className="relative bg-white magazine-page-shadow rounded-l-lg p-1 border-y border-l border-[#E6DECB] cursor-pointer overflow-hidden"
                  >
                    <canvas
                      ref={canvasLeftRef}
                      role="img"
                      aria-label={`Página ${currentLeftPage} da revista`}
                      className="max-h-[76vh] w-auto block rounded-l"
                    />
                    <div className="absolute inset-0 spine-shadow-left pointer-events-none" />
                    <span className="absolute bottom-2 left-3 bg-black/75 text-white text-[10px] px-2 py-0.5 rounded font-tabular">
                      Pág. {currentLeftPage}
                    </span>
                  </div>

                  <div
                    ref={rightWrapperRef}
                    style={{
                      display:
                        currentLeftPage === 1 || currentLeftPage < totalPages ? 'block' : 'none',
                    }}
                    onClick={() =>
                      setZoomState({ open: true, mode: 'page', page: currentRightPage })
                    }
                    className={`relative bg-white magazine-page-shadow p-1 border border-[#E6DECB] cursor-pointer overflow-hidden ${
                      currentLeftPage === 1 ? 'rounded-lg' : 'rounded-r-lg'
                    }`}
                  >
                    <canvas
                      ref={canvasRightRef}
                      role="img"
                      aria-label={`Página ${currentRightPage} da revista`}
                      className="max-h-[76vh] w-auto block rounded-r"
                    />
                    <div className="absolute inset-0 spine-shadow-right pointer-events-none" />
                    <span className="absolute bottom-2 right-3 bg-black/75 text-white text-[10px] px-2 py-0.5 rounded font-tabular">
                      Pág. {currentRightPage}
                    </span>
                  </div>

                  <div ref={animLeafRef} className="flip-leaf hidden" aria-hidden="true">
                    <div className="flip-leaf-front p-1 rounded-r-lg overflow-hidden">
                      <canvas ref={leafFrontCanvasRef} className="w-full h-full block" />
                      <div className="absolute inset-0 spine-shadow-right pointer-events-none" />
                    </div>
                    <div className="flip-leaf-back p-1 rounded-l-lg overflow-hidden">
                      <canvas ref={leafBackCanvasRef} className="w-full h-full block" />
                      <div className="absolute inset-0 spine-shadow-left pointer-events-none" />
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  ref={singleContainerRef}
                  onClick={() => setZoomState({ open: true, mode: 'page', page: currentPage })}
                  className="relative bg-white magazine-page-shadow rounded-lg p-1.5 sm:p-2 border border-[#E6DECB] single-flip-transition cursor-pointer"
                >
                  <canvas
                    ref={singleCanvasRef}
                    role="img"
                    aria-label={`Página ${currentPage} da revista`}
                    className="max-h-[78vh] w-full sm:w-auto block rounded"
                  />
                  <div className="absolute bottom-3 right-4 bg-black/75 text-white text-[10px] px-2.5 py-0.5 rounded font-tabular pointer-events-none">
                    Toque para ampliar
                  </div>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="p-3 sm:p-4 bg-[#F7F4ED] border-t border-[#E6DECB] flex flex-wrap justify-between items-center gap-3">
              <span className="text-xs text-[#57534E] hidden sm:inline-block">
                Deslize na tela ou use as setas do teclado para navegar
              </span>

              <div className="flex flex-wrap items-center gap-2 mx-auto sm:mx-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={
                    !isIdentified ||
                    isFlipping ||
                    (readingMode === 'spread' ? currentLeftPage <= 1 : currentPage <= 1)
                  }
                  className="px-4 py-2.5 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Anterior</span>
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={
                    !isIdentified ||
                    isFlipping ||
                    (readingMode === 'spread'
                      ? currentRightPage >= totalPages
                      : currentPage >= totalPages)
                  }
                  className="px-4 py-2.5 bg-[#1C1917] hover:bg-[#332E2A] text-[#F7F4ED] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>Seguinte</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isIdentified) {
                      onOpenAuth();
                      return;
                    }
                    setZoomState({ open: true, mode: 'frame', page: currentPage });
                  }}
                  className="px-3.5 py-2.5 bg-[#7D581B] hover:bg-[#664714] text-white rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Zoom Quadro</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isIdentified) {
                      onOpenAuth();
                      return;
                    }
                    setZoomState({ open: true, mode: 'page', page: currentPage });
                  }}
                  className="px-3.5 py-2.5 bg-[#EBE6DF] hover:bg-[#DDD5C7] text-[#1C1917] rounded-lg text-xs font-semibold tracking-wider uppercase transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Zoom</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <ContactSection />

      <ZoomModal
        isOpen={zoomState.open}
        editionId={selectedEditionId}
        totalPages={totalPages}
        readingMode={readingMode}
        initialMode={zoomState.mode}
        initialPage={zoomState.page}
        initialLeftPage={currentLeftPage}
        onSyncReaderPage={(p, leftP) => {
          setCurrentPage(p);
          setCurrentLeftPage(leftP);
        }}
        onClose={() => setZoomState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
