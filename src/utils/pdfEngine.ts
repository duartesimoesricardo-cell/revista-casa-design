import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { MAGAZINE_EDITIONS } from '../data/editions';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface LoadedEdition {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  totalPages: number;
  isFallback: boolean;
}

const editionCache = new Map<1 | 2 | 3, LoadedEdition>();
const pendingLoads = new Map<1 | 2 | 3, Promise<LoadedEdition>>();
const activeRenderTasks = new WeakMap<HTMLCanvasElement, pdfjsLib.RenderTask>();

// Serialize heavy PDF operations so mobile devices never decode multiple large PDFs concurrently
let renderQueue: Promise<void> = Promise.resolve();

function enqueuePdfTask<T>(task: () => Promise<T>): Promise<T> {
  const run = renderQueue.then(task, task);
  renderQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function checkPdfExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    if (!res.ok) return false;
    const contentType = res.headers.get('content-type') || '';
    return contentType.toLowerCase().includes('application/pdf');
  } catch {
    return false;
  }
}

export async function loadEditionDocument(edNum: 1 | 2 | 3): Promise<LoadedEdition> {
  const cached = editionCache.get(edNum);
  if (cached) return cached;

  const inflight = pendingLoads.get(edNum);
  if (inflight) return inflight;

  const promise = (async (): Promise<LoadedEdition> => {
    const edition = MAGAZINE_EDITIONS[edNum];
    const exists = await checkPdfExists(edition.pdfUrl);

    if (exists) {
      try {
        const loadingTask = pdfjsLib.getDocument({
          url: edition.pdfUrl,
          disableAutoFetch: true,
          rangeChunkSize: 65536 * 4,
        });
        const pdfDoc = await loadingTask.promise;
        const result: LoadedEdition = {
          pdfDoc,
          totalPages: pdfDoc.numPages,
          isFallback: false,
        };
        editionCache.set(edNum, result);
        return result;
      } catch {
        // Fall through to editorial canvas rendering if PDF fails to parse
      }
    }

    const fallback: LoadedEdition = {
      pdfDoc: null,
      totalPages: edition.defaultPageCount,
      isFallback: true,
    };
    editionCache.set(edNum, fallback);
    return fallback;
  })();

  pendingLoads.set(edNum, promise);
  try {
    return await promise;
  } finally {
    pendingLoads.delete(edNum);
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function fillTextMontserratAmp(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  ampFont: string,
): void {
  const baseFont = ctx.font;
  const parts = text.split('&');
  let cursorX = x;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) {
      ctx.font = baseFont;
      ctx.fillText(parts[i], cursorX, y);
      cursorX += ctx.measureText(parts[i]).width;
    }
    if (i < parts.length - 1) {
      ctx.font = ampFont;
      ctx.fillText('&', cursorX, y);
      cursorX += ctx.measureText('&').width;
    }
  }
  ctx.font = baseFont;
}

function renderFallbackEditorialPage(
  edNum: 1 | 2 | 3,
  pageNum: number,
  canvas: HTMLCanvasElement,
  scale: number,
): void {
  const edition = MAGAZINE_EDITIONS[edNum];
  const baseW = 595;
  const baseH = 842;
  const width = Math.round(baseW * scale);
  const height = Math.round(baseH * scale);

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);

  const isCover = pageNum === 1;
  const bg = isCover ? '#1C1917' : '#FBF9F5';
  const ink = isCover ? '#F7F4ED' : '#1C1917';
  const muted = isCover ? '#D6CEBE' : '#57534E';
  const accent = isCover ? '#D49E56' : '#8C6424';
  const rule = isCover ? 'rgba(212, 158, 86, 0.35)' : '#E6DECB';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, baseW, baseH);

  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(28, 28, baseW - 56, baseH - 56);

  if (isCover) {
    ctx.fillStyle = accent;
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`REVISTA DIGITAL · ${edition.numberLabel.toUpperCase()} · ${edition.dateLabel.toUpperCase()}`, 52, 68);

    ctx.fillStyle = ink;
    ctx.font = '700 44px "Playfair Display", Georgia, serif';
    fillTextMontserratAmp(ctx, 'Casa & Design', 52, 130, '600 42px "Montserrat", sans-serif');

    ctx.fillStyle = muted;
    ctx.font = '400 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ARQUITETURA · DESIGN · ESTILO DE VIDA', 52, 160);

    ctx.strokeStyle = 'rgba(247, 244, 237, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(52, 210, baseW - 104, 340);

    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.moveTo(90, 510);
    ctx.lineTo(90, 290);
    ctx.lineTo(295, 240);
    ctx.lineTo(500, 290);
    ctx.lineTo(500, 510);
    ctx.closePath();
    ctx.stroke();

    for (let x = 140; x <= 450; x += 62) {
      ctx.strokeStyle = 'rgba(212, 158, 86, 0.4)';
      ctx.beginPath();
      ctx.moveTo(x, 320);
      ctx.lineTo(x, 510);
      ctx.stroke();
    }

    ctx.fillStyle = ink;
    ctx.font = '600 24px "Playfair Display", Georgia, serif';
    const nextY = wrapText(ctx, edition.shortTitle, 52, 608, baseW - 104, 32);

    ctx.fillStyle = muted;
    ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
    wrapText(ctx, edition.description, 52, nextY + 10, baseW - 104, 20);

    ctx.fillStyle = accent;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    fillTextMontserratAmp(ctx, 'PELOTAS & RIO GRANDE · RS', 52, baseH - 48, '500 10px "Montserrat", sans-serif');
  } else {
    const highlightIdx = Math.min(Math.floor((pageNum - 2) / 2), edition.highlights.length - 1);
    const highlight = edition.highlights[Math.max(0, highlightIdx)];

    ctx.fillStyle = accent;
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    fillTextMontserratAmp(
      ctx,
      `CASA & DESIGN · ${edition.numberLabel.toUpperCase()}`,
      52,
      64,
      '600 10px "Montserrat", sans-serif',
    );

    ctx.strokeStyle = rule;
    ctx.beginPath();
    ctx.moveTo(52, 78);
    ctx.lineTo(baseW - 52, 78);
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '700 26px "Playfair Display", Georgia, serif';
    const titleEndY = wrapText(ctx, highlight.title, 52, 126, baseW - 104, 34);

    ctx.fillStyle = muted;
    ctx.font = 'italic 15px "Playfair Display", Georgia, serif';
    const subEndY = wrapText(ctx, highlight.subtitle, 52, titleEndY + 8, baseW - 104, 22);

    const boxY = subEndY + 26;
    ctx.fillStyle = '#EFECE4';
    ctx.fillRect(52, boxY, baseW - 104, 210);
    ctx.strokeStyle = '#D6CEBE';
    ctx.strokeRect(52, boxY, baseW - 104, 210);

    ctx.strokeStyle = '#8C6424';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(baseW / 2, boxY + 105, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(baseW / 2 - 90, boxY + 52, 180, 106);

    ctx.fillStyle = muted;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(`FIG. 0${pageNum} · CADERNO DE ARQUITETURA E DESIGN`, 52, boxY + 228);

    ctx.fillStyle = ink;
    ctx.font = '400 13px "Plus Jakarta Sans", sans-serif';
    const paragraph1 =
      'A curadoria editorial desta edição investiga como a luz natural, a escolha criteriosa de materiais e a memória construtiva do Sul do Brasil moldam espaços duradouros e acolhedores.';
    wrapText(ctx, paragraph1, 52, boxY + 268, baseW - 104, 22);

    ctx.strokeStyle = rule;
    ctx.beginPath();
    ctx.moveTo(52, baseH - 70);
    ctx.lineTo(baseW - 52, baseH - 70);
    ctx.stroke();

    ctx.fillStyle = muted;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(`${edition.dateLabel.toUpperCase()}`, 52, baseH - 48);
    ctx.fillText(`PÁG. ${String(pageNum).padStart(2, '0')}`, baseW - 96, baseH - 48);
  }

  ctx.restore();
}

export async function renderEditionPageToCanvas(
  edNum: 1 | 2 | 3,
  pageNum: number,
  canvas: HTMLCanvasElement,
  scale = 1.35,
): Promise<LoadedEdition> {
  return enqueuePdfTask(async () => {
    const existingTask = activeRenderTasks.get(canvas);
    if (existingTask) {
      try {
        existingTask.cancel();
      } catch {
        // Ignore cancellation cleanup errors
      }
      activeRenderTasks.delete(canvas);
    }

    const loaded = await loadEditionDocument(edNum);
    const clampedPage = Math.max(1, Math.min(pageNum, loaded.totalPages));

    if (loaded.pdfDoc && !loaded.isFallback) {
      try {
        const page = await loaded.pdfDoc.getPage(clampedPage);
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
        const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
        const dpr = isMobile ? Math.min(rawDpr, 1.25) : Math.min(rawDpr, 2);

        const viewport = page.getViewport({ scale });
        const maxCanvasDim = isMobile ? 1600 : 2800;
        const targetW = viewport.width * dpr;
        const targetH = viewport.height * dpr;
        const clampRatio = Math.min(1, maxCanvasDim / Math.max(targetW, targetH));
        const effectiveDpr = dpr * clampRatio;

        canvas.width = Math.max(1, Math.floor(viewport.width * effectiveDpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * effectiveDpr));
        canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`;

        const context = canvas.getContext('2d');
        if (context) {
          const renderTask = page.render({
            canvas,
            canvasContext: context,
            viewport,
            transform:
              effectiveDpr !== 1 ? [effectiveDpr, 0, 0, effectiveDpr, 0, 0] : undefined,
          });
          activeRenderTasks.set(canvas, renderTask);
          await renderTask.promise;
          activeRenderTasks.delete(canvas);
          page.cleanup();
          return loaded;
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'RenderingCancelledException') {
          return loaded;
        }
      }
    }

    if (typeof document !== 'undefined' && 'fonts' in document) {
      try {
        await document.fonts.load('600 16px "Montserrat"');
        await document.fonts.ready;
      } catch {
        // Proceed with available font if Font Loading API rejects
      }
    }
    renderFallbackEditorialPage(edNum, clampedPage, canvas, scale);
    return loaded;
  });
}
