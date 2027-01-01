import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, FileText, X } from 'lucide-react';
import type { ReadingMode } from '../types';
import { renderEditionPageToCanvas } from '../utils/pdfEngine';

interface ZoomModalProps {
  isOpen: boolean;
  editionId: 1 | 2 | 3;
  totalPages: number;
  readingMode: ReadingMode;
  initialMode: 'page' | 'frame';
  initialPage: number;
  initialLeftPage: number;
  onSyncReaderPage: (page: number, leftPage: number) => void;
  onClose: () => void;
}

export function ZoomModal({
  isOpen,
  editionId,
  totalPages,
  readingMode,
  initialMode,
  initialPage,
  initialLeftPage,
  onSyncReaderPage,
  onClose,
}: ZoomModalProps) {
  const [zoomScope, setZoomScope] = useState<'page' | 'frame'>(initialMode);
  const [singlePage, setSinglePage] = useState(initialPage);
  const [leftPage, setLeftPage] = useState(initialLeftPage);
  const [isFlipping, setIsFlipping] = useState(false);

  const singleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const singleContainerRef = useRef<HTMLDivElement | null>(null);
  const flipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
    };
  }, []);

  const rightPage = leftPage === 1 ? 1 : Math.min(leftPage + 1, totalPages);

  useEffect(() => {
    if (!isOpen) return;
    setZoomScope(initialMode);
    setSinglePage(initialPage);
    setLeftPage(initialLeftPage);
  }, [isOpen, initialMode, initialPage, initialLeftPage]);

  const drawZoom = useCallback(async () => {
    if (!isOpen) return;
    if (zoomScope === 'frame' && readingMode === 'spread') {
      if (leftPage === 1) {
        if (rightCanvasRef.current) {
          await renderEditionPageToCanvas(editionId, 1, rightCanvasRef.current, 1.35);
        }
      } else {
        if (leftCanvasRef.current) {
          await renderEditionPageToCanvas(editionId, leftPage, leftCanvasRef.current, 1.35);
        }
        if (leftPage < totalPages && rightCanvasRef.current) {
          await renderEditionPageToCanvas(editionId, rightPage, rightCanvasRef.current, 1.35);
        }
      }
    } else if (singleCanvasRef.current) {
      await renderEditionPageToCanvas(editionId, singlePage, singleCanvasRef.current, 1.75);
    }
  }, [isOpen, zoomScope, readingMode, editionId, leftPage, rightPage, singlePage, totalPages]);

  useEffect(() => {
    void drawZoom();
  }, [drawZoom]);

  const animateSingleFlip = useCallback((direction: 'next' | 'prev', nextTarget: number) => {
    setIsFlipping(true);
    const el = singleContainerRef.current;
    if (el) {
      el.style.transform =
        direction === 'next' ? 'rotateY(-65deg) scale(0.96)' : 'rotateY(65deg) scale(0.96)';
      el.style.opacity = '0.35';
    }
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
    }
    flipTimerRef.current = window.setTimeout(() => {
      flipTimerRef.current = null;
      setSinglePage(nextTarget);
      if (el) {
        el.style.transform = 'rotateY(0deg) scale(1)';
        el.style.opacity = '1';
      }
      setIsFlipping(false);
    }, 170);
  }, []);

  const handleNext = useCallback(() => {
    if (isFlipping) return;
    if (zoomScope === 'frame' && readingMode === 'spread') {
      if (rightPage >= totalPages) return;
      const newLeft = leftPage === 1 ? 2 : leftPage + 2;
      setLeftPage(newLeft);
      onSyncReaderPage(newLeft, newLeft);
      return;
    }

    if (singlePage >= totalPages) return;
    const nextP = singlePage + 1;
    animateSingleFlip('next', nextP);
    const syncedLeft = nextP === 1 ? 1 : nextP % 2 === 0 ? nextP : nextP - 1;
    onSyncReaderPage(nextP, syncedLeft);
  }, [
    isFlipping,
    zoomScope,
    readingMode,
    rightPage,
    totalPages,
    leftPage,
    singlePage,
    animateSingleFlip,
    onSyncReaderPage,
  ]);

  const handlePrev = useCallback(() => {
    if (isFlipping) return;
    if (zoomScope === 'frame' && readingMode === 'spread') {
      if (leftPage <= 1) return;
      const newLeft = leftPage <= 2 ? 1 : leftPage - 2;
      setLeftPage(newLeft);
      onSyncReaderPage(newLeft, newLeft);
      return;
    }

    if (singlePage <= 1) return;
    const prevP = singlePage - 1;
    animateSingleFlip('prev', prevP);
    const syncedLeft = prevP === 1 ? 1 : prevP % 2 === 0 ? prevP : prevP - 1;
    onSyncReaderPage(prevP, syncedLeft);
  }, [
    isFlipping,
    zoomScope,
    readingMode,
    leftPage,
    singlePage,
    animateSingleFlip,
    onSyncReaderPage,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose, handleNext, handlePrev]);

  if (!isOpen) return null;

  const isSpreadFrame = zoomScope === 'frame' && readingMode === 'spread';
  const prevDisabled = isSpreadFrame ? leftPage <= 1 : singlePage <= 1;
  const nextDisabled = isSpreadFrame ? rightPage >= totalPages : singlePage >= totalPages;

  const label = isSpreadFrame
    ? leftPage === 1
      ? `Quadro · Capa (1 de ${totalPages})`
      : `Quadro · Páginas ${leftPage}–${rightPage} de ${totalPages}`
    : `Página ${singlePage} de ${totalPages} (Expandida)`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zoom-page-label"
      className="fixed inset-0 bg-black/92 backdrop-blur-md z-[200] flex flex-col justify-between p-3 sm:p-6 overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 w-full max-w-6xl mx-auto pt-1 pb-2">
        <span
          id="zoom-page-label"
          className="text-xs font-tabular text-stone-200 bg-white/10 px-3.5 py-1.5 rounded-lg"
        >
          {label}
        </span>
        <div className="flex items-center gap-2">
          {readingMode === 'spread' && (
            <button
              type="button"
              onClick={() => setZoomScope((prev) => (prev === 'page' ? 'frame' : 'page'))}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {zoomScope === 'page' ? (
                <>
                  <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ver Quadro</span>
                </>
              ) : (
                <>
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ver Página</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white/15 hover:bg-white/25 text-white rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fechar Zoom</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center relative px-10 sm:px-14 overflow-hidden">
        <button
          type="button"
          onClick={handlePrev}
          disabled={prevDisabled}
          aria-label="Página anterior no zoom"
          className="absolute left-1 sm:left-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors z-30 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        {isSpreadFrame ? (
          <div className="book-stage flex flex-row justify-center items-center w-auto relative">
            {leftPage > 1 && (
              <div className="relative bg-white magazine-page-shadow rounded-l-lg p-1 border-y border-l border-[#E6DECB] overflow-hidden">
                <canvas
                  ref={leftCanvasRef}
                  role="img"
                  aria-label={`Página ${leftPage} ampliada`}
                  className="max-h-[78vh] max-w-[42vw] w-auto h-auto object-contain block rounded-l"
                />
                <div className="absolute inset-0 spine-shadow-left pointer-events-none" />
                <span className="absolute bottom-2 left-3 bg-black/75 text-white text-[10px] px-2 py-0.5 rounded font-tabular">
                  Pág. {leftPage}
                </span>
              </div>
            )}

            {(leftPage === 1 || leftPage < totalPages) && (
              <div
                className={`relative bg-white magazine-page-shadow p-1 border border-[#E6DECB] overflow-hidden ${
                  leftPage === 1 ? 'rounded-lg' : 'rounded-r-lg'
                }`}
              >
                <canvas
                  ref={rightCanvasRef}
                  role="img"
                  aria-label={`Página ${rightPage} ampliada`}
                  className="max-h-[78vh] max-w-[42vw] w-auto h-auto object-contain block rounded-r"
                />
                <div className="absolute inset-0 spine-shadow-right pointer-events-none" />
                <span className="absolute bottom-2 right-3 bg-black/75 text-white text-[10px] px-2 py-0.5 rounded font-tabular">
                  Pág. {rightPage}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div
            ref={singleContainerRef}
            className="relative bg-white magazine-page-shadow rounded-lg p-1.5 sm:p-2 border border-[#E6DECB] single-flip-transition flex items-center justify-center"
          >
            <canvas
              ref={singleCanvasRef}
              role="img"
              aria-label={`Página ${singlePage} ampliada`}
              className="rounded max-w-full max-h-[80vh] w-auto h-auto object-contain block"
            />
          </div>
        )}

        <button
          type="button"
          onClick={handleNext}
          disabled={nextDisabled}
          aria-label="Próxima página no zoom"
          className="absolute right-1 sm:right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors z-30 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
