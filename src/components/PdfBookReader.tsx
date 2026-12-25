import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Grid,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import type { Book } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import {
  formatBytes,
  openPdfDocument,
  parsePdfMetadataAndCover,
  renderPdfPageToDataUrl,
  type OpenedPdf,
  type PdfDocumentHandle,
} from '../utils/pdfEngine';
import {
  BookPageFlipper,
  useIsCompactReader,
  type PageFlipState,
  type SpreadFaces,
} from './BookPageFlipper';
import { AnimatedProgressBar, calmSpring } from './MotionPrimitives';

const ZOOM_STEPS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
const MAX_HIGHRES_CACHE = 18;

interface PdfBookReaderProps {
  book: Book;
  isDarkTheme: boolean;
  onClose: () => void;
}

interface ThumbnailTileProps {
  pageNum: number;
  src?: string;
  active: boolean;
  onRequestRender: (pageNum: number) => void;
  onSelect: (pageNum: number) => void;
  isDarkTheme: boolean;
}

const ThumbnailTile: React.FC<ThumbnailTileProps> = ({
  pageNum,
  src,
  active,
  onRequestRender,
  onSelect,
  isDarkTheme,
}) => {
  const ref = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (src) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      onRequestRender(pageNum);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onRequestRender(pageNum);
          obs.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [onRequestRender, pageNum, src]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onSelect(pageNum)}
      aria-label={`Jump to page ${pageNum}`}
      aria-current={active ? 'page' : undefined}
      className="group flex flex-col items-center gap-1.5 cursor-pointer focus:outline-none"
    >
      <div
        className="relative w-full aspect-[3/4] rounded-lg overflow-hidden border-2 transition-transform group-hover:-translate-y-0.5 flex items-center justify-center"
        style={{
          background: isDarkTheme ? '#232a3b' : '#f4efe6',
          borderColor: active ? 'var(--accent)' : 'rgba(255,255,255,0.16)',
          boxShadow: active
            ? '0 0 0 3px color-mix(in srgb, var(--accent) 32%, transparent)'
            : '0 4px 12px rgba(0,0,0,0.28)',
        }}
      >
        {src ? (
          <img
            src={src}
            alt={`Page ${pageNum}`}
            className="h-full w-full object-contain bg-white"
            draggable={false}
          />
        ) : (
          <Loader2 className="h-3.5 w-3.5 animate-spin opacity-45 text-white" />
        )}
      </div>
      <span
        className="font-mono-num text-[11px]"
        style={{ color: active ? '#ffffff' : 'rgba(255,255,255,0.68)' }}
      >
        {pageNum}
      </span>
    </button>
  );
};

export const PdfBookReader: React.FC<PdfBookReaderProps> = ({
  book,
  isDarkTheme,
  onClose,
}) => {
  const { updateBookMeta, updateBookRead, loadBookPdf, saveBookPdf, toast } = useSoftHour();

  const [doc, setDoc] = useState<PdfDocumentHandle | null>(null);
  const [numPages, setNumPages] = useState<number>(book.pages || 0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  const isMobile = useIsCompactReader();
  const [spreadIdx, setSpreadIdx] = useState<number>(Math.max(0, book.lastSpread || 0));
  const [pageSide, setPageSide] = useState<0 | 1>(0);
  const [flip, setFlip] = useState<PageFlipState | null>(null);
  const flipSeq = useRef(0);

  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [pageInput, setPageInput] = useState<string>(String(Math.max(1, (book.lastSpread || 0) * 2 + 1)));
  const [thumbsOpen, setThumbsOpen] = useState(false);

  const [pageUrls, setPageUrls] = useState<Record<string, string>>({});
  const [thumbUrls, setThumbUrls] = useState<Record<number, string>>({});
  const cacheOrderRef = useRef<string[]>([]);
  const inFlightPagesRef = useRef<Set<string>>(new Set());
  const inFlightThumbsRef = useRef<Set<number>>(new Set());
  const relinkInputRef = useRef<HTMLInputElement | null>(null);
  const handleRef = useRef<OpenedPdf | null>(null);
  const mountedRef = useRef(true);

  const totalSpreads = Math.max(1, Math.ceil(Math.max(1, numPages) / 2));
  const safeSpreadIdx = Math.max(0, Math.min(totalSpreads - 1, spreadIdx));
  const maxSinglePage = Math.max(0, numPages - 1);
  const currentSinglePage = Math.max(0, Math.min(maxSinglePage, safeSpreadIdx * 2 + pageSide));
  const activePdfPage = currentSinglePage + 1;
  const leftPageNum = safeSpreadIdx * 2 + 1;
  const rightPageNum = leftPageNum + 1 <= numPages ? leftPageNum + 1 : null;
  const canGoPrev = isMobile ? currentSinglePage > 0 : safeSpreadIdx > 0;
  const canGoNext = isMobile ? currentSinglePage < maxSinglePage : safeSpreadIdx < totalSpreads - 1;

  const paperBg = isDarkTheme ? '#1a1f2c' : '#fdfbf5';
  const paperBorder = isDarkTheme ? '#2c354c' : '#e4dbc9';
  const paperInk = isDarkTheme ? '#e8edf5' : '#26211b';
  const subtleInk = isDarkTheme ? 'rgba(232,237,245,0.56)' : 'rgba(38,33,27,0.56)';

  // Compute crisp render width based on zoom preset & DPR
  const renderWidth = useMemo(() => {
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const base = zoomMode === 'fit' ? 680 : Math.round(680 * zoomMode);
    return Math.min(1800, Math.max(480, Math.round(base * (dpr > 1.25 ? 1.25 : 1))));
  }, [zoomMode]);

  const loadFromStoredBlob = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    if (handleRef.current) {
      void handleRef.current.destroy();
      handleRef.current = null;
    }
    setDoc(null);
    setPageUrls({});
    setThumbUrls({});
    cacheOrderRef.current = [];
    inFlightPagesRef.current.clear();
    inFlightThumbsRef.current.clear();

    const stored = await loadBookPdf(book.id);
    if (!mountedRef.current) return;
    if (!stored || !stored.blob) {
      setStatus('missing');
      return;
    }

    try {
      const opened = await openPdfDocument(stored.blob);
      if (!mountedRef.current) {
        void opened.destroy();
        return;
      }
      handleRef.current = opened;
      setDoc(opened.doc);
      setNumPages(opened.doc.numPages);
      const maxSpread = Math.max(0, Math.ceil(opened.doc.numPages / 2) - 1);
      const startSpread = Math.max(0, Math.min(maxSpread, book.lastSpread || 0));
      setSpreadIdx(startSpread);
      setPageInput(String(startSpread * 2 + 1));
      if (book.pages !== opened.doc.numPages) {
        updateBookMeta(book.id, { pages: opened.doc.numPages });
      }
      setStatus('ready');
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to open this PDF.');
      setStatus('error');
    }
  }, [book.id, book.lastSpread, book.pages, loadBookPdf, updateBookMeta]);

  useEffect(() => {
    mountedRef.current = true;
    void loadFromStoredBlob();
    return () => {
      mountedRef.current = false;
      if (handleRef.current) {
        void handleRef.current.destroy();
        handleRef.current = null;
      }
    };
    // Only reload when opening a different book ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  // Keep page input box synced with current spread
  useEffect(() => {
    setPageInput(String(leftPageNum));
  }, [leftPageNum]);

  const ensurePageRendered = useCallback(
    (pageNum: number, width: number) => {
      if (!doc || pageNum < 1 || pageNum > doc.numPages) return;
      const key = `${pageNum}@${width}`;
      if (pageUrls[key] || inFlightPagesRef.current.has(key)) return;
      inFlightPagesRef.current.add(key);

      void renderPdfPageToDataUrl(doc, pageNum, {
        targetWidth: width,
        quality: 0.88,
        mime: 'image/jpeg',
      })
        .then((url) => {
          if (!mountedRef.current) return;
          setPageUrls((prev) => {
            const next = { ...prev, [key]: url };
            cacheOrderRef.current = [...cacheOrderRef.current.filter((k) => k !== key), key];
            while (cacheOrderRef.current.length > MAX_HIGHRES_CACHE) {
              const evict = cacheOrderRef.current.shift();
              if (evict && evict !== key) {
                delete next[evict];
              }
            }
            return next;
          });
        })
        .catch(() => {
          // Allow retry later if render failed
        })
        .finally(() => {
          inFlightPagesRef.current.delete(key);
        });
    },
    [doc, pageUrls]
  );

  // Render active spread and pre-render adjacent spreads for silky 3D flips
  useEffect(() => {
    if (!doc || status !== 'ready') return;
    const targets: number[] = [];
    for (const s of [safeSpreadIdx, safeSpreadIdx + 1, safeSpreadIdx - 1]) {
      if (s < 0 || s >= totalSpreads) continue;
      targets.push(s * 2 + 1);
      if (s * 2 + 2 <= numPages) targets.push(s * 2 + 2);
    }
    targets.forEach((p) => ensurePageRendered(p, renderWidth));
  }, [doc, ensurePageRendered, numPages, renderWidth, safeSpreadIdx, status, totalSpreads]);

  const requestThumbRender = useCallback(
    (pageNum: number) => {
      if (!doc || pageNum < 1 || pageNum > doc.numPages) return;
      if (thumbUrls[pageNum] || inFlightThumbsRef.current.has(pageNum)) return;
      inFlightThumbsRef.current.add(pageNum);

      void renderPdfPageToDataUrl(doc, pageNum, {
        targetWidth: 168,
        quality: 0.68,
        mime: 'image/jpeg',
      })
        .then((url) => {
          if (!mountedRef.current) return;
          setThumbUrls((prev) => ({ ...prev, [pageNum]: url }));
        })
        .catch(() => {
          // Ignore thumbnail error
        })
        .finally(() => {
          inFlightThumbsRef.current.delete(pageNum);
        });
    },
    [doc, thumbUrls]
  );

  const persistSpreadProgress = useCallback(
    (targetSpreadIdx: number, targetSinglePage?: number) => {
      const clampedSpread = Math.max(0, Math.min(totalSpreads - 1, targetSpreadIdx));
      const highestVisiblePage =
        isMobile && targetSinglePage !== undefined
          ? Math.min(numPages || 0, targetSinglePage + 1)
          : Math.min(numPages || 0, clampedSpread * 2 + 2);
      updateBookMeta(book.id, { lastSpread: clampedSpread });
      if (numPages > 0 && highestVisiblePage > (book.read || 0)) {
        updateBookRead(book.id, highestVisiblePage);
      }
    },
    [book.id, book.read, isMobile, numPages, totalSpreads, updateBookMeta, updateBookRead]
  );

  const flipToSpread = useCallback(
    (targetIdx: number) => {
      if (status !== 'ready') return;
      const clamped = Math.max(0, Math.min(totalSpreads - 1, targetIdx));
      if (clamped === safeSpreadIdx || flip) return;
      const direction: 1 | -1 = clamped > safeSpreadIdx ? 1 : -1;
      flipSeq.current += 1;
      setFlip({
        fromIdx: safeSpreadIdx,
        toIdx: clamped,
        direction,
        id: flipSeq.current,
        fromSide: pageSide,
        toSide: 0,
      });
    },
    [flip, pageSide, safeSpreadIdx, status, totalSpreads]
  );

  const flipToSinglePage = useCallback(
    (targetZeroBased: number) => {
      if (status !== 'ready') return;
      const clamped = Math.max(0, Math.min(maxSinglePage, targetZeroBased));
      if (clamped === currentSinglePage || flip) return;
      const toIdx = Math.floor(clamped / 2);
      const toSide = (clamped % 2) as 0 | 1;
      const direction: 1 | -1 = clamped > currentSinglePage ? 1 : -1;
      flipSeq.current += 1;
      setFlip({
        fromIdx: safeSpreadIdx,
        toIdx,
        direction,
        id: flipSeq.current,
        fromSide: pageSide,
        toSide,
      });
    },
    [currentSinglePage, flip, maxSinglePage, pageSide, safeSpreadIdx, status]
  );

  const stepPrev = useCallback(() => {
    if (isMobile) flipToSinglePage(currentSinglePage - 1);
    else flipToSpread(safeSpreadIdx - 1);
  }, [currentSinglePage, flipToSinglePage, flipToSpread, isMobile, safeSpreadIdx]);

  const stepNext = useCallback(() => {
    if (isMobile) flipToSinglePage(currentSinglePage + 1);
    else flipToSpread(safeSpreadIdx + 1);
  }, [currentSinglePage, flipToSinglePage, flipToSpread, isMobile, safeSpreadIdx]);

  const handleFlipComplete = useCallback(() => {
    if (!flip) return;
    const targetIdx = flip.toIdx;
    const targetSide: 0 | 1 = flip.toSide ?? 0;
    const targetSingle = targetIdx * 2 + targetSide;
    setFlip(null);
    setSpreadIdx(targetIdx);
    setPageSide(isMobile ? targetSide : 0);
    setPageInput(String(isMobile ? targetSingle + 1 : targetIdx * 2 + 1));
    persistSpreadProgress(targetIdx, targetSingle);
  }, [flip, isMobile, persistSpreadProgress]);

  const jumpToPage = useCallback(
    (rawPage: number) => {
      if (!numPages) return;
      const clampedPage = Math.max(1, Math.min(numPages, Math.round(rawPage)));
      const targetZero = clampedPage - 1;
      const targetSpread = Math.floor(targetZero / 2);
      const targetSide = (targetZero % 2) as 0 | 1;
      setPageInput(String(clampedPage));
      if (isMobile) {
        if (Math.abs(targetZero - currentSinglePage) <= 1) {
          flipToSinglePage(targetZero);
        } else {
          setFlip(null);
          setSpreadIdx(targetSpread);
          setPageSide(targetSide);
          persistSpreadProgress(targetSpread, targetZero);
        }
      } else if (Math.abs(targetSpread - safeSpreadIdx) <= 1) {
        flipToSpread(targetSpread);
      } else {
        // Direct jump for distant pages so there's zero lag
        setFlip(null);
        setSpreadIdx(targetSpread);
        setPageSide(0);
        persistSpreadProgress(targetSpread);
      }
    },
    [
      currentSinglePage,
      flipToSinglePage,
      flipToSpread,
      isMobile,
      numPages,
      persistSpreadProgress,
      safeSpreadIdx,
    ]
  );

  const handlePageInputSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      jumpToPage(parsed);
    } else {
      setPageInput(String(isMobile ? activePdfPage : leftPageNum));
    }
  };

  const adjustZoom = useCallback((dir: -1 | 1) => {
    setZoomMode((prev) => {
      const currentVal = prev === 'fit' ? 1 : prev;
      let idx = ZOOM_STEPS.findIndex((z) => z >= currentVal - 0.01);
      if (idx === -1) idx = 1;
      const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, idx + dir));
      return ZOOM_STEPS[nextIdx];
    });
  }, []);

  // Keyboard navigation inside PDF reader
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (thumbsOpen) {
          e.preventDefault();
          e.stopPropagation();
          setThumbsOpen(false);
        } else {
          onClose();
        }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPrev();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        adjustZoom(1);
      } else if (e.key === '-') {
        e.preventDefault();
        adjustZoom(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adjustZoom, onClose, stepNext, stepPrev, thumbsOpen]);

  const handleRelinkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setStatus('loading');
      const meta = await parsePdfMetadataAndCover(file);
      await saveBookPdf(book.id, file, file.name);
      updateBookMeta(book.id, {
        source: 'pdf',
        pdfFileName: file.name,
        pdfSizeBytes: file.size,
        pages: meta.pageCount,
        coverData: meta.coverData || book.coverData,
      });
      toast('PDF re-linked', 'good');
      await loadFromStoredBlob();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load PDF file.');
      setStatus('error');
      toast('Could not re-link PDF', 'warn');
    }
  };

  const renderPageFace = useCallback(
    (pageNum: number | null, side: 'left' | 'right') => {
      if (!pageNum || pageNum > numPages) {
        const pct = numPages > 0 ? Math.min(100, Math.round(((book.read || 0) / numPages) * 100)) : 0;
        return (
          <div className="h-full min-h-[380px] p-8 flex flex-col items-center justify-center text-center gap-3">
            <BookOpen className="h-7 w-7 opacity-35" style={{ color: paperInk }} />
            <div className="font-display text-sm font-bold" style={{ color: paperInk }}>
              End of {book.title}
            </div>
            <div className="font-mono-num text-xs" style={{ color: subtleInk }}>
              {numPages} pages · {pct}% recorded
            </div>
            <div className="w-40 mt-1">
              <AnimatedProgressBar percent={pct} height={5} color="var(--accent)" />
            </div>
            <button
              type="button"
              onClick={() => jumpToPage(1)}
              className="mt-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90"
              style={{ background: 'var(--accent)', color: '#fff' }}
            >
              Back to page 1
            </button>
          </div>
        );
      }

      const key = `${pageNum}@${renderWidth}`;
      const src = pageUrls[key] || thumbUrls[pageNum];
      const isZoomed = zoomMode !== 'fit' && zoomMode > 1;
      const canPrev = side === 'left' && safeSpreadIdx > 0;
      const canNext = side === 'right' && safeSpreadIdx < totalSpreads - 1;

      return (
        <div
          className="relative h-full min-h-[380px] flex flex-col"
          style={{ background: paperBg }}
        >
          {/* Page canvas viewport */}
          <div
            className={`relative flex-1 min-h-0 flex ${
              isZoomed ? 'overflow-auto items-start justify-start p-3' : 'overflow-hidden items-center justify-center p-2.5 sm:p-4'
            }`}
          >
            {src ? (
              <img
                src={src}
                alt={`${book.title} — page ${pageNum}`}
                draggable={false}
                className={`rounded-[3px] shadow-sm select-none bg-white ${
                  isZoomed ? 'max-w-none shrink-0' : 'max-h-full max-w-full w-auto h-auto object-contain'
                }`}
                style={
                  isZoomed
                    ? { width: `${Math.round(zoomMode * 100)}%` }
                    : undefined
                }
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 opacity-50">
                <Loader2 className="h-5 w-5 animate-spin" style={{ color: paperInk }} />
                <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                  Rendering page {pageNum}…
                </span>
              </div>
            )}

            {/* Subtle edge-turn arrows when in fit view */}
            {!isZoomed && canPrev && (
              <button
                type="button"
                aria-label="Previous spread"
                onClick={() => flipToSpread(safeSpreadIdx - 1)}
                className="hidden sm:grid place-items-center absolute left-1.5 top-1/2 -translate-y-1/2 h-14 w-8 rounded-lg opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                style={{
                  background: isDarkTheme ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.78)',
                  color: paperInk,
                }}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            {!isZoomed && canNext && (
              <button
                type="button"
                aria-label="Next spread"
                onClick={() => flipToSpread(safeSpreadIdx + 1)}
                className="hidden sm:grid place-items-center absolute right-1.5 top-1/2 -translate-y-1/2 h-14 w-8 rounded-lg opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                style={{
                  background: isDarkTheme ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.78)',
                  color: paperInk,
                }}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Quiet page folio footer */}
          <div
            className={`px-4 py-1.5 flex items-center ${
              side === 'left' ? 'justify-start' : 'justify-end'
            } border-t shrink-0`}
            style={{ borderColor: paperBorder }}
          >
            <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
              {pageNum}
            </span>
          </div>
        </div>
      );
    },
    [
      book.read,
      book.title,
      flipToSpread,
      isDarkTheme,
      jumpToPage,
      numPages,
      pageUrls,
      paperBg,
      paperBorder,
      paperInk,
      renderWidth,
      safeSpreadIdx,
      subtleInk,
      thumbUrls,
      totalSpreads,
      zoomMode,
    ]
  );

  const renderSpread = useCallback(
    (idx: number): SpreadFaces => {
      const lp = idx * 2 + 1;
      const rp = lp + 1 <= numPages ? lp + 1 : null;
      return {
        left: renderPageFace(lp <= numPages ? lp : null, 'left'),
        right: renderPageFace(rp, 'right'),
      };
    },
    [numPages, renderPageFace]
  );

  const pctRead = numPages > 0 ? Math.min(100, Math.round(((book.read || 0) / numPages) * 100)) : 0;

  return (
    <div className="relative flex flex-col flex-1 min-h-0">
      {/* Top Reader Bar */}
      <div className="app-drag-region desktop-titlebar-safe-right flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-semibold hover:bg-white/22 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
          <div className="min-w-0">
            <div className="font-display text-sm sm:text-base font-bold truncate leading-tight">
              {book.title}
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-white/65 font-mono-num">
              <span>PDF</span>
              {book.pdfSizeBytes ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(book.pdfSizeBytes)}</span>
                </>
              ) : null}
              {numPages > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{pctRead}% read</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {status === 'ready' && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Prev / Jump to Page / Next */}
            <div className="inline-flex items-center gap-1 rounded-xl bg-white/12 px-1 py-0.5">
              <button
                type="button"
                aria-label={isMobile ? 'Previous page' : 'Previous pages'}
                disabled={!canGoPrev}
                onClick={stepPrev}
                className="h-7 w-7 grid place-items-center rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <form onSubmit={handlePageInputSubmit} className="inline-flex items-center gap-1 px-1">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Jump to page number"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value.replace(/[^\d]/g, ''))}
                  onBlur={() => handlePageInputSubmit()}
                  className="w-10 rounded-md bg-white/14 px-1 py-0.5 text-center font-mono-num text-xs text-white outline-none focus:ring-1 focus:ring-white/70"
                />
                <span className="font-mono-num text-[11px] text-white/75 whitespace-nowrap">
                  {!isMobile && rightPageNum ? `–${rightPageNum}` : ''} / {numPages}
                </span>
              </form>
              <button
                type="button"
                aria-label={isMobile ? 'Next page' : 'Next pages'}
                disabled={!canGoNext}
                onClick={stepNext}
                className="h-7 w-7 grid place-items-center rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Zoom controls */}
            <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/12 px-1 py-0.5">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => adjustZoom(-1)}
                className="h-7 w-7 grid place-items-center rounded-lg hover:bg-white/15 cursor-pointer transition-colors"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Reset zoom to fit page"
                title="Reset to Fit"
                onClick={() => setZoomMode('fit')}
                className="px-2 py-1 rounded-lg font-mono-num text-[11px] font-semibold hover:bg-white/15 cursor-pointer whitespace-nowrap min-w-[44px]"
              >
                {zoomMode === 'fit' ? 'Fit' : `${Math.round(zoomMode * 100)}%`}
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => adjustZoom(1)}
                className="h-7 w-7 grid place-items-center rounded-lg hover:bg-white/15 cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              {zoomMode !== 'fit' && (
                <button
                  type="button"
                  aria-label="Fit to book frame"
                  onClick={() => setZoomMode('fit')}
                  className="hidden sm:grid h-7 w-7 place-items-center rounded-lg hover:bg-white/15 cursor-pointer transition-colors"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Thumbnail drawer toggle */}
            <button
              type="button"
              onClick={() => setThumbsOpen((v) => !v)}
              aria-expanded={thumbsOpen}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0"
              style={{
                background: thumbsOpen ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
              }}
            >
              <Grid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pages</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Reader Stage */}
      <div className="relative flex-1 min-h-0 flex gap-3">
        {status === 'loading' && (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-white">
            <Loader2 className="h-7 w-7 animate-spin opacity-80" />
            <p className="text-sm text-white/80">Opening your PDF book…</p>
          </div>
        )}

        {(status === 'missing' || status === 'error') && (
          <div className="flex-1 flex items-center justify-center p-4">
            <div
              className="max-w-md w-full rounded-2xl p-6 text-center flex flex-col items-center gap-3.5 border"
              style={{
                background: paperBg,
                borderColor: paperBorder,
                color: paperInk,
              }}
            >
              <AlertCircle className="h-8 w-8" style={{ color: 'var(--warn)' }} />
              <h3 className="font-display text-lg font-bold">
                {status === 'missing' ? 'PDF file not found on this device' : 'Could not open PDF'}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: subtleInk }}>
                {status === 'missing'
                  ? `Your reading spot${book.read ? ` (page ${book.read})` : ''} is saved. Re-select "${
                      book.pdfFileName || `${book.title}.pdf`
                    }" from your device to continue reading.`
                  : errorMsg || 'Please try selecting a valid, unlocked PDF file.'}
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => relinkInputRef.current?.click()}
                  className="soft-btn-primary inline-flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{status === 'missing' ? 'Re-link PDF' : 'Choose another PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="soft-btn-ghost text-xs font-semibold"
                >
                  Back to shelf
                </button>
              </div>
            </div>
          </div>
        )}

        {status === 'ready' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={calmSpring}
            className="flex-1 min-h-0 flex flex-col"
          >
            <BookPageFlipper
              currentIdx={safeSpreadIdx}
              flip={flip}
              renderSpread={renderSpread}
              onFlipComplete={handleFlipComplete}
              paperBg={paperBg}
              paperBorder={paperBorder}
              paperInk={paperInk}
              isDarkTheme={isDarkTheme}
              isSinglePage={isMobile}
              activeSide={pageSide}
              canGoPrev={canGoPrev}
              canGoNext={canGoNext}
              onRequestPrev={stepPrev}
              onRequestNext={stepNext}
              disableTurnGestures={zoomMode !== 'fit' && zoomMode > 1}
            />
          </motion.div>
        )}

        {/* Slide-over Page Thumbnails Drawer */}
        <AnimatePresence>
          {thumbsOpen && status === 'ready' && (
            <motion.aside
              aria-label="PDF page thumbnails"
              initial={{ opacity: 0, x: 24, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 224 }}
              exit={{ opacity: 0, x: 24, width: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="shrink-0 h-full overflow-hidden rounded-2xl border flex flex-col"
              style={{
                background: 'rgba(15, 20, 34, 0.92)',
                borderColor: 'rgba(255, 255, 255, 0.16)',
                backdropFilter: 'blur(14px)',
              }}
            >
              <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-white/12 shrink-0">
                <span className="font-display text-xs font-bold text-white whitespace-nowrap">
                  All pages · {numPages}
                </span>
                <button
                  type="button"
                  aria-label="Close pages drawer"
                  onClick={() => setThumbsOpen(false)}
                  className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/12 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto no-scrollbar p-3 grid grid-cols-2 gap-3 content-start">
                {Array.from({ length: numPages }).map((_, i) => {
                  const pNum = i + 1;
                  const active = pNum === leftPageNum || pNum === rightPageNum;
                  return (
                    <ThumbnailTile
                      key={pNum}
                      pageNum={pNum}
                      src={thumbUrls[pNum]}
                      active={active}
                      onRequestRender={requestThumbRender}
                      onSelect={(p) => {
                        jumpToPage(p);
                        if (typeof window !== 'undefined' && window.innerWidth < 768) {
                          setThumbsOpen(false);
                        }
                      }}
                      isDarkTheme={isDarkTheme}
                    />
                  );
                })}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Hidden re-link file input */}
      <input
        ref={relinkInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleRelinkFile}
        hidden
      />
    </div>
  );
};
