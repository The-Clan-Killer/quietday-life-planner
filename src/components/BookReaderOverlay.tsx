import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  List,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import type { Book, BookChapter, JournalFontId } from '../types/softhour';
import { THEMES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { isSafeImageUrl } from '../utils/helpers';
import { AnimatedProgressBar, calmSpring } from './MotionPrimitives';
import {
  BookPageFlipper,
  useIsCompactReader,
  type PageFlipState,
  type SpreadFaces,
} from './BookPageFlipper';
import { getJournalFontStyle, JournalFontSelect } from './JournalFontSelect';

const PdfBookReader = React.lazy(() =>
  import('./PdfBookReader').then((m) => ({ default: m.PdfBookReader }))
);

const CHARS_PER_PAGE = 620;

function paginateText(text: string): string[] {
  const clean = (text || '').trim();
  if (!clean) return [''];
  const pages: string[] = [];
  let cursor = 0;
  while (cursor < clean.length) {
    let end = cursor + CHARS_PER_PAGE;
    if (end < clean.length) {
      const breakIdx = clean.lastIndexOf('\n', end);
      const spaceIdx = clean.lastIndexOf(' ', end);
      if (breakIdx > cursor + 180) end = breakIdx + 1;
      else if (spaceIdx > cursor + 220) end = spaceIdx + 1;
    }
    pages.push(clean.slice(cursor, end).trim());
    cursor = end;
  }
  return pages.length ? pages : [''];
}

type BookSpread =
  | { kind: 'summary' }
  | { kind: 'index' }
  | {
      kind: 'chapter';
      chapterId: string;
      chapterTitle: string;
      chapterNum: number;
      chapterFont?: JournalFontId;
      leftText: string;
      rightText: string;
      leftPageNum: number;
      rightPageNum: number;
      isChapterStart: boolean;
    };

interface ChapterIndexRow {
  chapter: BookChapter;
  number: number;
  startSpread: number;
  startPage: number;
}

function buildBookSpreads(book: Book): {
  spreads: BookSpread[];
  indexRows: ChapterIndexRow[];
} {
  const spreads: BookSpread[] = [{ kind: 'summary' }, { kind: 'index' }];
  const indexRows: ChapterIndexRow[] = [];
  const chapters = book.chapters || [];

  chapters.forEach((chapter, idx) => {
    const pages = paginateText(chapter.content || '');
    const chapterSpreads = Math.max(1, Math.ceil(pages.length / 2));
    const startSpread = spreads.length;
    const startPage = startSpread * 2 + 1;
    indexRows.push({
      chapter,
      number: idx + 1,
      startSpread,
      startPage,
    });
    for (let s = 0; s < chapterSpreads; s++) {
      const spIdx = spreads.length;
      spreads.push({
        kind: 'chapter',
        chapterId: chapter.id,
        chapterTitle: chapter.title || `Chapter ${idx + 1}`,
        chapterNum: idx + 1,
        chapterFont: chapter.font,
        leftText: pages[s * 2] ?? '',
        rightText: pages[s * 2 + 1] ?? '',
        leftPageNum: spIdx * 2 + 1,
        rightPageNum: spIdx * 2 + 2,
        isChapterStart: s === 0,
      });
    }
  });

  return { spreads, indexRows };
}

interface BookReaderOverlayProps {
  book: Book | null;
  onClose: () => void;
}

/**
 * Shared full-screen 3D book reader overlay used by both Today's Library
 * and the Books page. Handles both written chapter books and imported PDFs.
 */
export const BookReaderOverlay: React.FC<BookReaderOverlayProps> = ({
  book,
  onClose,
}) => {
  const {
    state,
    updateBookMeta,
    updateBookRead,
    addBookChapter,
    updateBookChapter,
    deleteBookChapter,
  } = useSoftHour();

  const isMobile = useIsCompactReader();
  const [spreadIdx, setSpreadIdx] = useState(0);
  const [pageSide, setPageSide] = useState<0 | 1>(0);
  const [flip, setFlip] = useState<PageFlipState | null>(null);
  const flipSeq = useRef(0);
  const [editingChapter, setEditingChapter] = useState(false);

  const activeBook = useMemo(
    () => (book ? state.books.find((b) => b.id === book.id) || book : null),
    [book, state.books]
  );

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.quietdayDesktop : undefined;
    if (!desktop?.isDesktop || !activeBook) return;
    void desktop.setTitleBarTheme({ color: '#00000000', symbolColor: '#ffffff' });
    return () => {
      const themeMeta = THEMES.find((t) => t.id === state.theme) || THEMES[0];
      void desktop.setTitleBarTheme({ color: '#00000000', symbolColor: themeMeta.text });
    };
  }, [activeBook, state.theme]);

  // Reset spread position when switching books
  const bookId = activeBook?.id || null;
  useEffect(() => {
    setSpreadIdx(0);
    setPageSide(0);
    setFlip(null);
    setEditingChapter(false);
  }, [bookId]);

  const activeIsPdf = Boolean(activeBook && activeBook.source === 'pdf');

  const { spreads, indexRows } = useMemo(
    () => (activeBook && !activeIsPdf ? buildBookSpreads(activeBook) : { spreads: [], indexRows: [] }),
    [activeBook, activeIsPdf]
  );

  const safeSpreadIdx = spreads.length ? Math.min(spreadIdx, spreads.length - 1) : 0;
  const activeSpread = spreads[safeSpreadIdx] || null;
  const activeChapterObj: BookChapter | null = useMemo(() => {
    if (!activeBook || !activeSpread || activeSpread.kind !== 'chapter') return null;
    return (activeBook.chapters || []).find((c) => c.id === activeSpread.chapterId) || null;
  }, [activeBook, activeSpread]);

  // Ordered single-page sequence for mobile phones (skips empty trailing right pages on odd chapters)
  const singlePageSlots = useMemo(() => {
    const slots: { spreadIdx: number; side: 0 | 1 }[] = [];
    spreads.forEach((sp, sIdx) => {
      slots.push({ spreadIdx: sIdx, side: 0 });
      if (sp.kind !== 'chapter' || sp.rightText.trim().length > 0) {
        slots.push({ spreadIdx: sIdx, side: 1 });
      }
    });
    return slots;
  }, [spreads]);

  const currentSlotIdx = useMemo(() => {
    if (!singlePageSlots.length) return 0;
    const found = singlePageSlots.findIndex(
      (slot) => slot.spreadIdx === safeSpreadIdx && slot.side === pageSide
    );
    if (found >= 0) return found;
    const firstOnSpread = singlePageSlots.findIndex((slot) => slot.spreadIdx === safeSpreadIdx);
    return firstOnSpread >= 0 ? firstOnSpread : 0;
  }, [pageSide, safeSpreadIdx, singlePageSlots]);

  const canGoPrev = isMobile ? currentSlotIdx > 0 : safeSpreadIdx > 0;
  const canGoNext = isMobile
    ? currentSlotIdx < singlePageSlots.length - 1
    : safeSpreadIdx < spreads.length - 1;

  const flipToSpread = useCallback(
    (targetIdx: number, targetSide: 0 | 1 = 0) => {
      if (!activeBook || !spreads.length) return;
      const clamped = Math.max(0, Math.min(spreads.length - 1, targetIdx));
      if (flip) return;
      if (clamped === safeSpreadIdx && (!isMobile || targetSide === pageSide)) return;
      setEditingChapter(false);
      const fromSingle = safeSpreadIdx * 2 + pageSide;
      const toSingle = clamped * 2 + targetSide;
      const direction: 1 | -1 = toSingle >= fromSingle ? 1 : -1;
      flipSeq.current += 1;
      setFlip({
        fromIdx: safeSpreadIdx,
        toIdx: clamped,
        direction,
        id: flipSeq.current,
        fromSide: pageSide,
        toSide: targetSide,
      });
    },
    [activeBook, flip, isMobile, pageSide, safeSpreadIdx, spreads.length]
  );

  const flipToSlot = useCallback(
    (targetSlotIdx: number) => {
      if (!activeBook || !singlePageSlots.length || flip) return;
      const clamped = Math.max(0, Math.min(singlePageSlots.length - 1, targetSlotIdx));
      if (clamped === currentSlotIdx) return;
      const dest = singlePageSlots[clamped];
      setEditingChapter(false);
      const direction: 1 | -1 = clamped > currentSlotIdx ? 1 : -1;
      flipSeq.current += 1;
      setFlip({
        fromIdx: safeSpreadIdx,
        toIdx: dest.spreadIdx,
        direction,
        id: flipSeq.current,
        fromSide: pageSide,
        toSide: dest.side,
      });
    },
    [activeBook, currentSlotIdx, flip, pageSide, safeSpreadIdx, singlePageSlots]
  );

  const stepPrev = useCallback(() => {
    if (isMobile) flipToSlot(currentSlotIdx - 1);
    else flipToSpread(safeSpreadIdx - 1);
  }, [currentSlotIdx, flipToSlot, flipToSpread, isMobile, safeSpreadIdx]);

  const stepNext = useCallback(() => {
    if (isMobile) flipToSlot(currentSlotIdx + 1);
    else flipToSpread(safeSpreadIdx + 1);
  }, [currentSlotIdx, flipToSlot, flipToSpread, isMobile, safeSpreadIdx]);

  const handleFlipComplete = useCallback(() => {
    if (!flip) return;
    const targetIdx = flip.toIdx;
    const targetSide: 0 | 1 = flip.toSide ?? 0;
    setFlip(null);
    setSpreadIdx(targetIdx);
    setPageSide(isMobile ? targetSide : 0);
    if (activeBook) {
      const dest = spreads[targetIdx];
      updateBookMeta(activeBook.id, {
        lastSpread: targetIdx,
        lastChapterId: dest && dest.kind === 'chapter' ? dest.chapterId : undefined,
      });
    }
  }, [activeBook, flip, isMobile, spreads, updateBookMeta]);

  const handleAddChapter = useCallback(() => {
    if (!activeBook) return;
    const created = addBookChapter(activeBook.id);
    if (!created) return;
    const nextSpreadIdx = 2 + (activeBook.chapters || []).reduce((acc, ch) => {
      const pgs = paginateText(ch.content || '');
      return acc + Math.max(1, Math.ceil(pgs.length / 2));
    }, 0);
    setFlip(null);
    setSpreadIdx(nextSpreadIdx);
    setPageSide(0);
    setEditingChapter(true);
  }, [activeBook, addBookChapter]);

  // Keyboard navigation for open written book (PdfBookReader handles its own)
  useEffect(() => {
    if (!activeBook || activeIsPdf) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onClose();
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!editingChapter) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepNext();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepPrev();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeBook, activeIsPdf, editingChapter, onClose, stepNext, stepPrev]);

  const isDarkTheme = state.theme === 'dark' || state.theme === 'midnight';
  const paperBg = isDarkTheme ? '#1a1f2c' : '#fdfbf5';
  const paperBorder = isDarkTheme ? '#2c354c' : '#e4dbc9';
  const paperInk = isDarkTheme ? '#e8edf5' : '#26211b';
  const subtleInk = isDarkTheme ? 'rgba(232,237,245,0.56)' : 'rgba(38,33,27,0.56)';

  const renderBookSpreadFaces = useCallback(
    (idx: number): SpreadFaces => {
      if (!activeBook || !spreads.length) {
        return { left: null, right: null };
      }
      const sp = spreads[Math.max(0, Math.min(spreads.length - 1, idx))];
      const totalCh = activeBook.chapters?.length || 0;
      const pct = activeBook.pages
        ? Math.min(100, Math.round((activeBook.read / activeBook.pages) * 100))
        : 0;

      if (sp.kind === 'summary') {
        return {
          left: (
            <div className="h-full min-h-[380px] p-6 sm:p-9 flex flex-col justify-between">
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-4">
                {activeBook.coverData && isSafeImageUrl(activeBook.coverData) ? (
                  <div
                    className="w-full max-w-[230px] aspect-[3/4] rounded-xl overflow-hidden shadow-xl border"
                    style={{ borderColor: paperBorder }}
                  >
                    <img
                      src={activeBook.coverData}
                      alt={activeBook.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="w-full max-w-[250px] aspect-[3/4] rounded-r-xl rounded-l-sm border p-6 flex flex-col items-center justify-between text-center shadow-lg"
                    style={{
                      background: isDarkTheme
                        ? 'linear-gradient(155deg, #252c44 0%, #171c2b 100%)'
                        : 'linear-gradient(155deg, #f3ecde 0%, #e5d8c2 100%)',
                      borderColor: isDarkTheme ? '#3a4666' : '#c9b799',
                    }}
                  >
                    <div
                      className="text-[10px] font-mono-num uppercase tracking-[0.2em]"
                      style={{ color: subtleInk }}
                    >
                      Personal Edition
                    </div>
                    <div className="px-1">
                      <h3 className="font-display text-xl font-extrabold leading-snug tracking-tight">
                        {activeBook.title}
                      </h3>
                      {activeBook.author && (
                        <p className="mt-2 text-xs italic" style={{ color: subtleInk }}>
                          by {activeBook.author}
                        </p>
                      )}
                    </div>
                    <div className="h-px w-12" style={{ background: paperBorder }} />
                  </div>
                )}

                <div className="w-full max-w-[250px] mt-1">
                  {activeBook.coverData && (
                    <>
                      <h3 className="font-display text-lg font-extrabold leading-tight">
                        {activeBook.title}
                      </h3>
                      {activeBook.author && (
                        <p className="text-xs mt-0.5" style={{ color: subtleInk }}>
                          by {activeBook.author}
                        </p>
                      )}
                    </>
                  )}
                  <div className="text-[11px] font-mono-num mt-2" style={{ color: subtleInk }}>
                    {totalCh} {totalCh === 1 ? 'chapter' : 'chapters'}
                    {activeBook.pages > 0 ? ` · ${activeBook.read}/${activeBook.pages} pages` : ''}
                  </div>
                  {activeBook.pages > 0 && (
                    <div className="mt-2">
                      <AnimatedProgressBar percent={pct} color="var(--accent)" height={5} />
                    </div>
                  )}
                </div>
              </div>

              <div className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                p. 1
              </div>
            </div>
          ),
          right: (
            <div
              className="relative h-full min-h-[380px] p-6 sm:p-9 sm:pr-12 flex flex-col justify-between cursor-e-resize"
              onClick={(e) => {
                const el = e.target as HTMLElement;
                if (
                  !isMobile &&
                  el.tagName !== 'TEXTAREA' &&
                  el.tagName !== 'BUTTON' &&
                  el.tagName !== 'SELECT' &&
                  !el.closest('button') &&
                  !el.closest('label')
                ) {
                  flipToSpread(1);
                }
              }}
            >
              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className="font-mono-num text-[11px] uppercase tracking-[0.16em]"
                    style={{ color: subtleInk }}
                  >
                    Book Summary
                  </span>
                  <JournalFontSelect
                    variant="paper"
                    size="xs"
                    isDarkPaper={isDarkTheme}
                    value={activeBook.summaryFont}
                    onChange={(summaryFont) =>
                      updateBookMeta(activeBook.id, { summaryFont })
                    }
                    allowDefaultOption
                    ariaLabel="Font for Book Summary"
                  />
                </div>

                <textarea
                  value={activeBook.summary || ''}
                  onChange={(e) =>
                    updateBookMeta(activeBook.id, { summary: e.target.value })
                  }
                  placeholder="Write a brief summary of what this book is about, key themes, or why you started it…"
                  className="flex-1 min-h-[220px] w-full bg-transparent outline-none resize-none text-sm sm:text-[15px] leading-[1.8] cursor-text"
                  style={{
                    color: paperInk,
                    ...getJournalFontStyle(activeBook.summaryFont, state.journalFont, 15, '1.8'),
                  }}
                />
              </div>

              <button
                type="button"
                aria-label="Turn to Index"
                onClick={() => flipToSpread(1)}
                className="hidden sm:grid place-items-center absolute top-1/2 -translate-y-1/2 right-2 h-12 w-7 rounded-lg opacity-40 hover:opacity-95 transition-opacity cursor-pointer"
                style={{ color: subtleInk }}
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div
                className="flex items-center justify-between pt-4 mt-2 border-t"
                style={{ borderColor: paperBorder }}
              >
                <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                  p. 2
                </span>
                <button
                  type="button"
                  onClick={() => flipToSpread(1)}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Index</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ),
        };
      }

      if (sp.kind === 'index') {
        const leftRows = indexRows.slice(0, 8);
        const rightRows = indexRows.slice(8);

        const renderTocRow = (row: ChapterIndexRow) => (
          <button
            key={row.chapter.id}
            type="button"
            onClick={() => flipToSpread(row.startSpread)}
            className="group w-full flex items-baseline gap-2 py-2.5 text-left cursor-pointer rounded-lg px-2 -mx-2 transition-colors hover:bg-black/5"
          >
            <span
              className="font-mono-num text-xs shrink-0 w-5"
              style={{ color: subtleInk }}
            >
              {row.number}.
            </span>
            <span className="font-display text-sm font-semibold truncate group-hover:text-[var(--accent)] transition-colors">
              {row.chapter.title || `Chapter ${row.number}`}
            </span>
            <span
              className="flex-1 min-w-[16px] border-b border-dotted -translate-y-[3px]"
              style={{ borderColor: subtleInk, opacity: 0.45 }}
            />
            <span
              className="font-mono-num text-xs font-semibold shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              p. {row.startPage}
            </span>
          </button>
        );

        return {
          left: (
            <div className="h-full min-h-[380px] p-6 sm:p-9 flex flex-col justify-between">
              <div>
                <div
                  className="font-mono-num text-[11px] uppercase tracking-[0.18em] mb-1"
                  style={{ color: subtleInk }}
                >
                  Table of Contents
                </div>
                <h3 className="font-display text-2xl font-extrabold tracking-tight mb-5">
                  Index
                </h3>

                {leftRows.length > 0 ? (
                  <div className="flex flex-col">{leftRows.map(renderTocRow)}</div>
                ) : (
                  <p className="text-sm italic mt-4" style={{ color: subtleInk }}>
                    No chapters
                  </p>
                )}
              </div>

              <div
                className="flex items-center justify-between pt-4 mt-4 border-t"
                style={{ borderColor: paperBorder }}
              >
                <button
                  type="button"
                  onClick={() => flipToSpread(0)}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Summary</span>
                </button>
                <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                  p. 3
                </span>
              </div>
            </div>
          ),
          right: (
            <div className="h-full min-h-[380px] p-6 sm:p-9 flex flex-col justify-between">
              <div>
                {rightRows.length > 0 ? (
                  <>
                    <div
                      className="font-mono-num text-[11px] uppercase tracking-[0.18em] mb-5 text-right"
                      style={{ color: subtleInk }}
                    >
                      Index (continued)
                    </div>
                    <div className="flex flex-col">{rightRows.map(renderTocRow)}</div>
                  </>
                ) : (
                  <div className="flex flex-col items-start mt-8">
                    <button
                      type="button"
                      onClick={handleAddChapter}
                      className="soft-btn-primary inline-flex items-center gap-1.5 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add chapter</span>
                    </button>
                  </div>
                )}
              </div>

              <div
                className="flex items-center justify-between pt-4 mt-4 border-t"
                style={{ borderColor: paperBorder }}
              >
                <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                  p. 4
                </span>
                {indexRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => flipToSpread(indexRows[0].startSpread)}
                    className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Start reading</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ),
        };
      }

      const spreadCanPrev = idx > 0;
      const spreadCanNext = idx < spreads.length - 1;

      if (editingChapter && idx === safeSpreadIdx && activeChapterObj) {
        return {
          left: (
            <div className="h-full min-h-[380px] p-6 sm:p-8 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs" style={{ color: subtleInk }}>
                  Chapter {sp.chapterNum} details
                </span>
                {(activeBook.chapters?.length || 0) > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      deleteBookChapter(activeBook.id, activeChapterObj.id);
                      setEditingChapter(false);
                      setSpreadIdx(1);
                      setPageSide(0);
                    }}
                    className="text-xs text-red-500 hover:underline cursor-pointer"
                  >
                    Delete chapter
                  </button>
                )}
              </div>
              <input
                value={activeChapterObj.title}
                onChange={(e) =>
                  updateBookChapter(activeBook.id, activeChapterObj.id, {
                    title: e.target.value,
                  })
                }
                placeholder="Chapter title"
                className="font-display text-xl font-bold bg-transparent border-b pb-2 outline-none"
                style={{ borderColor: paperBorder, color: paperInk }}
              />
              <div className="mt-2 pt-3 border-t" style={{ borderColor: paperBorder }}>
                <div className="text-xs mb-2" style={{ color: subtleInk }}>
                  Chapter font
                </div>
                <JournalFontSelect
                  variant="paper"
                  size="sm"
                  isDarkPaper={isDarkTheme}
                  value={activeChapterObj.font}
                  onChange={(font) =>
                    updateBookChapter(activeBook.id, activeChapterObj.id, { font })
                  }
                  allowDefaultOption
                  ariaLabel={`Font for ${activeChapterObj.title || `Chapter ${sp.chapterNum}`}`}
                />
              </div>
              <div className="mt-2 pt-3 border-t" style={{ borderColor: paperBorder }}>
                <div className="text-xs mb-2" style={{ color: subtleInk }}>
                  Reading progress tracker
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <input
                    type="number"
                    min="0"
                    value={activeBook.read || 0}
                    onChange={(e) =>
                      updateBookRead(activeBook.id, parseInt(e.target.value, 10) || 0)
                    }
                    className="soft-input w-20 font-mono-num !py-1.5"
                  />
                  <span className="font-mono-num" style={{ color: subtleInk }}>
                    / {activeBook.pages || '?'} pages read
                  </span>
                </div>
              </div>
            </div>
          ),
          right: (
            <div className="h-full min-h-[380px] p-6 sm:p-8 flex flex-col">
              <label className="font-mono-num text-xs mb-2" style={{ color: subtleInk }}>
                Chapter text (auto-saves)
              </label>
              <textarea
                value={activeChapterObj.content}
                onChange={(e) =>
                  updateBookChapter(activeBook.id, activeChapterObj.id, {
                    content: e.target.value,
                  })
                }
                placeholder="Start writing your chapter here. Switch to Read mode to flip pages in 3D…"
                className="flex-1 min-h-[260px] w-full bg-transparent outline-none resize-none text-sm leading-relaxed"
                style={{
                  color: paperInk,
                  ...getJournalFontStyle(activeChapterObj.font, state.journalFont, 15, '1.8'),
                }}
                autoFocus
              />
            </div>
          ),
        };
      }

      return {
        left: (
          <button
            type="button"
            onClick={() => spreadCanPrev && stepPrev()}
            disabled={!spreadCanPrev}
            className={`w-full h-full min-h-[380px] p-6 sm:p-9 text-left flex flex-col justify-between ${
              spreadCanPrev ? 'cursor-w-resize' : 'cursor-default'
            }`}
          >
            <div>
              {sp.isChapterStart ? (
                <div className="mb-5">
                  <div
                    className="font-mono-num text-[11px] uppercase tracking-[0.18em]"
                    style={{ color: subtleInk }}
                  >
                    Chapter {sp.chapterNum}
                  </div>
                  <h3 className="font-display text-xl font-extrabold tracking-tight mt-1">
                    {sp.chapterTitle}
                  </h3>
                </div>
              ) : (
                <div
                  className="font-display text-xs font-semibold mb-4"
                  style={{ color: subtleInk }}
                >
                  {sp.chapterTitle}
                </div>
              )}
              <p
                className="text-sm sm:text-[15px] leading-[1.82] whitespace-pre-line"
                style={getJournalFontStyle(sp.chapterFont, state.journalFont, 15, '1.82')}
              >
                {sp.leftText || 'Blank page — click Write above to add text.'}
              </p>
            </div>
            <div
              className="flex items-center justify-between font-mono-num text-[11px] mt-6"
              style={{ color: subtleInk }}
            >
              <span className="inline-flex items-center gap-1">
                {spreadCanPrev && <ChevronLeft className="h-3.5 w-3.5" />}
                {spreadCanPrev ? (idx === 2 ? 'Index' : 'Prev') : ''}
              </span>
              <span>p. {sp.leftPageNum}</span>
            </div>
          </button>
        ),
        right: (
          <button
            type="button"
            onClick={() => spreadCanNext && stepNext()}
            disabled={!spreadCanNext}
            className={`w-full h-full min-h-[380px] p-6 sm:p-9 text-left flex flex-col justify-between ${
              spreadCanNext ? 'cursor-e-resize' : 'cursor-default'
            }`}
          >
            <div>
              <div
                className="font-mono-num text-xs mb-4 text-right truncate"
                style={{ color: subtleInk }}
              >
                {activeBook.title}
              </div>
              <p
                className="text-sm sm:text-[15px] leading-[1.82] whitespace-pre-line"
                style={getJournalFontStyle(sp.chapterFont, state.journalFont, 15, '1.82')}
              >
                {sp.rightText}
              </p>
            </div>
            <div
              className="flex items-center justify-between font-mono-num text-[11px] mt-6"
              style={{ color: subtleInk }}
            >
              <span>p. {sp.rightPageNum}</span>
              <span className="inline-flex items-center gap-1">
                {spreadCanNext ? 'Next' : 'End of book'}
                {spreadCanNext && <ChevronRight className="h-3.5 w-3.5" />}
              </span>
            </div>
          </button>
        ),
      };
    },
    [
      activeBook,
      activeChapterObj,
      deleteBookChapter,
      editingChapter,
      flipToSpread,
      handleAddChapter,
      indexRows,
      isDarkTheme,
      isMobile,
      paperBorder,
      paperInk,
      safeSpreadIdx,
      spreads,
      state.journalFont,
      stepNext,
      stepPrev,
      subtleInk,
      updateBookChapter,
      updateBookMeta,
      updateBookRead,
    ]
  );

  return (
    <AnimatePresence>
      {activeBook && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={activeBook.title}
          className="fixed inset-0 z-[125] flex flex-col p-3 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          style={{ background: 'rgba(8, 10, 18, 0.84)', backdropFilter: 'blur(8px)' }}
        >
          {activeBook.source === 'pdf' ? (
            <Suspense
              fallback={
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-white/85">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="text-xs font-medium">Opening PDF reader…</span>
                </div>
              }
            >
              <PdfBookReader
                book={activeBook}
                isDarkTheme={isDarkTheme}
                onClose={onClose}
              />
            </Suspense>
          ) : (
            <>
              <div className="app-drag-region desktop-titlebar-safe-right flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-semibold hover:bg-white/22 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                    <span>Close</span>
                  </button>
                  <span className="font-display text-sm sm:text-base font-bold truncate">
                    {activeBook.title}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {isMobile && singlePageSlots.length > 0 && (
                    <div className="inline-flex items-center gap-0.5 rounded-xl bg-white/12 px-1 py-0.5">
                      <button
                        type="button"
                        aria-label="Previous page"
                        disabled={!canGoPrev}
                        onClick={stepPrev}
                        className="h-7 w-7 grid place-items-center rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="px-1 font-mono-num text-[11px] text-white/80 whitespace-nowrap">
                        {currentSlotIdx + 1}/{singlePageSlots.length}
                      </span>
                      <button
                        type="button"
                        aria-label="Next page"
                        disabled={!canGoNext}
                        onClick={stepNext}
                        className="h-7 w-7 grid place-items-center rounded-lg hover:bg-white/15 disabled:opacity-35 cursor-pointer transition-colors"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => flipToSpread(0, 0)}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      background: safeSpreadIdx === 0 ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
                    }}
                  >
                    Summary
                  </button>
                  <button
                    type="button"
                    onClick={() => flipToSpread(1)}
                    className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      background: safeSpreadIdx === 1 ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
                    }}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>Index</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddChapter}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/12 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/22 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Chapter</span>
                  </button>
                  {activeSpread?.kind === 'chapter' && activeChapterObj && (
                    <>
                      <JournalFontSelect
                        variant="reader"
                        value={activeChapterObj.font}
                        onChange={(font) =>
                          updateBookChapter(activeBook.id, activeChapterObj.id, { font })
                        }
                        allowDefaultOption
                        ariaLabel={`Font for ${activeChapterObj.title || 'this chapter'}`}
                      />
                      <button
                        type="button"
                        onClick={() => setEditingChapter((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                        style={{
                          background: editingChapter ? 'var(--accent)' : 'rgba(255,255,255,0.12)',
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{editingChapter ? 'Read' : 'Write'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 16 }}
                transition={calmSpring}
                className="flex-1 min-h-0 flex flex-col"
              >
                <BookPageFlipper
                  currentIdx={safeSpreadIdx}
                  flip={flip}
                  renderSpread={renderBookSpreadFaces}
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
                  disableTurnGestures={editingChapter}
                />
              </motion.div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
