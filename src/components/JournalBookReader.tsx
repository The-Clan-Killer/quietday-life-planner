import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Maximize2,
  Trash2,
  X,
} from 'lucide-react';
import type { JournalBlankPage, JournalEntry, JournalFontId } from '../types/softhour';
import { THEMES } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { todayKey } from '../utils/helpers';
import { extractHashtags } from '../utils/mediaUtils';
import { calmSpring } from './MotionPrimitives';
import {
  BookPageFlipper,
  useIsCompactReader,
  type PageFlipState,
  type SpreadFaces,
} from './BookPageFlipper';
import { getJournalFontDef, getJournalFontStyle, JournalFontSelect } from './JournalFontSelect';

function getPrevYearDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${y - 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function shiftIsoDay(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return todayKey();
  const dt = new Date(y, m - 1, d + delta);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

interface JournalBookReaderProps {
  onClose: () => void;
  onExpandEntry: (entry: JournalEntry) => void;
}

export const JournalBookReader: React.FC<JournalBookReaderProps> = ({
  onClose,
  onExpandEntry,
}) => {
  const {
    state,
    addJournal,
    updateJournalEntry,
    updateJournalEntryFont,
    updateJournalSummary,
    updateJournalSummaryFont,
    updateJournalLearnings,
    updateJournalLearningsFont,
    addJournalBlankPage,
    updateJournalBlankPage,
    deleteJournalBlankPage,
    requestConfirm,
  } = useSoftHour();

  const isMobile = useIsCompactReader();
  const [spreadIdx, setSpreadIdx] = useState(0); // 0 = Summary|Learnings, 1 = Daily, 2+ = Blank pairs
  const [pageSide, setPageSide] = useState<0 | 1>(0);
  const [flip, setFlip] = useState<PageFlipState | null>(null);
  const flipSeq = useRef(0);

  const [jbDate, setJbDate] = useState(todayKey());
  const [jbDraft, setJbDraft] = useState('');
  const [jbDraftFont, setJbDraftFont] = useState<JournalFontId | undefined>(undefined);
  const [jbEditingCurrent, setJbEditingCurrent] = useState(false);

  const sheetFontStyle = useCallback(
    (pageFont?: JournalFontId): React.CSSProperties => {
      const def = getJournalFontDef(pageFont || state.journalFont);
      return getJournalFontStyle(
        pageFont,
        state.journalFont,
        15,
        def.scale ? '32px' : '1.8'
      );
    },
    [state.journalFont]
  );

  const isDarkTheme = state.theme === 'dark' || state.theme === 'midnight';

  useEffect(() => {
    const desktop = typeof window !== 'undefined' ? window.quietdayDesktop : undefined;
    if (!desktop?.isDesktop) return;
    void desktop.setTitleBarTheme({ color: '#00000000', symbolColor: '#ffffff' });
    return () => {
      const themeMeta = THEMES.find((t) => t.id === state.theme) || THEMES[0];
      void desktop.setTitleBarTheme({ color: '#00000000', symbolColor: themeMeta.text });
    };
  }, [state.theme]);
  const paperBg = isDarkTheme ? '#1a1f2c' : '#fdfbf5';
  const paperBorder = isDarkTheme ? '#2c354c' : '#e4dbc9';
  const paperInk = isDarkTheme ? '#e8edf5' : '#26211b';
  const subtleInk = isDarkTheme ? 'rgba(232,237,245,0.56)' : 'rgba(38,33,27,0.56)';
  const ruledClass = isDarkTheme ? 'ruled-paper-dark' : 'ruled-paper-light';

  const blankPages: JournalBlankPage[] = state.journalBlankPages || [];
  const blankPairCount = Math.max(1, Math.ceil(blankPages.length / 2));
  const totalSpreads = 2 + blankPairCount;
  const safeSpreadIdx = Math.min(spreadIdx, totalSpreads - 1);

  const currentYear = jbDate.slice(0, 4);
  const prevYear = String(Number(currentYear) - 1);
  const prevYearDate = getPrevYearDate(jbDate);

  const stats = useMemo(() => {
    const tagSet = new Set<string>();
    let yearCount = 0;
    for (const j of state.journal) {
      if (j.date.startsWith(currentYear)) yearCount += 1;
      for (const t of extractHashtags(j.text)) tagSet.add(t);
    }
    return {
      total: state.journal.length,
      tags: tagSet.size,
      yearCount,
    };
  }, [state.journal, currentYear]);

  const maxSinglePage = 3 + Math.max(1, blankPages.length);
  const currentSinglePage = Math.max(0, Math.min(maxSinglePage, safeSpreadIdx * 2 + pageSide));
  const canGoPrev = isMobile ? currentSinglePage > 0 : safeSpreadIdx > 0;
  const canGoNext = isMobile ? currentSinglePage < maxSinglePage : safeSpreadIdx < totalSpreads - 1;

  const flipToSpread = useCallback(
    (targetIdx: number, targetSide: 0 | 1 = 0) => {
      const clamped = Math.max(0, Math.min(totalSpreads - 1, targetIdx));
      if (flip) return;
      if (clamped === safeSpreadIdx && (!isMobile || targetSide === pageSide)) return;
      setJbEditingCurrent(false);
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
    [flip, isMobile, pageSide, safeSpreadIdx, totalSpreads]
  );

  const flipToSinglePage = useCallback(
    (targetZeroBased: number) => {
      const clamped = Math.max(0, Math.min(maxSinglePage, targetZeroBased));
      if (clamped === currentSinglePage || flip) return;
      setJbEditingCurrent(false);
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
    [currentSinglePage, flip, maxSinglePage, pageSide, safeSpreadIdx]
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
    setFlip(null);
    setSpreadIdx(targetIdx);
    setPageSide(isMobile ? targetSide : 0);
  }, [flip, isMobile]);

  const handleAddBlankAndFlip = useCallback(() => {
    const nextTotalPages = blankPages.length + 1;
    addJournalBlankPage(`Notes · Page ${nextTotalPages}`);
    const targetSingle = 4 + (nextTotalPages - 1);
    const targetSpread = Math.floor(targetSingle / 2);
    const targetSide = (targetSingle % 2) as 0 | 1;
    if (targetSpread !== safeSpreadIdx || (isMobile && targetSide !== pageSide)) {
      flipSeq.current += 1;
      setFlip({
        fromIdx: safeSpreadIdx,
        toIdx: targetSpread,
        direction: targetSingle >= currentSinglePage ? 1 : -1,
        id: flipSeq.current,
        fromSide: pageSide,
        toSide: targetSide,
      });
    }
  }, [addJournalBlankPage, blankPages.length, currentSinglePage, isMobile, pageSide, safeSpreadIdx]);

  // Arrow keys flip Journal Book pages when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepNext, stepPrev]);

  const handleSaveJournalBookCurrent = useCallback(() => {
    const clean = jbDraft.trim();
    if (!clean) return;
    const existing = state.journal.find((j) => j.date === jbDate);
    if (existing) {
      updateJournalEntry(existing.id, clean, jbDraftFont ?? null);
    } else {
      addJournal(clean, 5, jbDate, jbDraftFont);
    }
    setJbEditingCurrent(false);
  }, [addJournal, jbDate, jbDraft, jbDraftFont, state.journal, updateJournalEntry]);

  const renderBlankSheet = useCallback(
    (page: JournalBlankPage | undefined, pageNum: number, canGoPrev: boolean, canGoNext: boolean, goPrevIdx: number, goNextIdx: number) => {
      if (!page) {
        return (
          <div className={`h-full min-h-[380px] p-6 sm:p-9 flex flex-col justify-between ${ruledClass}`}>
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <p className="text-sm italic" style={{ color: subtleInk }}>
                Blank page
              </p>
              <button
                type="button"
                onClick={handleAddBlankAndFlip}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors hover:brightness-95"
                style={{
                  borderColor: paperBorder,
                  color: 'var(--accent)',
                  background: isDarkTheme ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.65)',
                }}
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>Start writing on this page</span>
              </button>
            </div>
            <div className="flex items-center justify-between font-mono-num text-[11px] pt-3" style={{ color: subtleInk }}>
              <span>p. {pageNum}</span>
              {canGoNext && (
                <button
                  type="button"
                  onClick={() => stepNext()}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        );
      }

      return (
        <div className={`h-full min-h-[380px] p-6 sm:p-8 flex flex-col justify-between ${ruledClass}`}>
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: paperBorder }}>
              <input
                value={page.title}
                onChange={(e) => updateJournalBlankPage(page.id, { title: e.target.value })}
                placeholder="Page title…"
                className="flex-1 min-w-0 bg-transparent outline-none font-display text-sm font-bold"
                style={{ color: paperInk }}
              />
              <JournalFontSelect
                variant="paper"
                size="xs"
                isDarkPaper={isDarkTheme}
                value={page.font}
                onChange={(font) => updateJournalBlankPage(page.id, { font })}
                allowDefaultOption
                ariaLabel={`Font for ${page.title || `page ${pageNum}`}`}
              />
              {blankPages.length > 1 && (
                <button
                  type="button"
                  aria-label="Delete blank page"
                  onClick={() =>
                    requestConfirm({
                      title: 'Delete blank page?',
                      message: `Remove "${page.title || 'Blank page'}" from your Journal Book?`,
                      confirmLabel: 'Delete',
                      destructive: true,
                      onConfirm: () => deleteJournalBlankPage(page.id),
                    })
                  }
                  className="p-1 rounded-lg opacity-45 hover:opacity-100 hover:text-red-500 transition-opacity cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <textarea
              value={page.content}
              onChange={(e) => updateJournalBlankPage(page.id, { content: e.target.value })}
              placeholder="A quiet blank page for sketches, lists, quotes, or wandering thoughts…"
              className="flex-1 min-h-[260px] w-full bg-transparent outline-none resize-none text-sm"
              style={{ color: paperInk, ...sheetFontStyle(page.font) }}
            />
          </div>

          <div
            className="flex items-center justify-between font-mono-num text-[11px] pt-3 mt-2 border-t"
            style={{ borderColor: paperBorder, color: subtleInk }}
          >
            {pageNum % 2 === 1 && canGoPrev ? (
              <button
                type="button"
                onClick={() => stepPrev()}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>{goPrevIdx === 1 ? 'Daily' : 'Prev'}</span>
              </button>
            ) : (
              <span>p. {pageNum}</span>
            )}
            {pageNum % 2 === 0 && canGoNext ? (
              <button
                type="button"
                onClick={() => stepNext()}
                className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span>p. {pageNum}</span>
            )}
          </div>
        </div>
      );
    },
    [
      blankPages.length,
      deleteJournalBlankPage,
      flipToSpread,
      handleAddBlankAndFlip,
      isDarkTheme,
      paperBorder,
      paperInk,
      requestConfirm,
      ruledClass,
      sheetFontStyle,
      stepNext,
      stepPrev,
      subtleInk,
      updateJournalBlankPage,
    ]
  );

  const renderSpreadFaces = useCallback(
    (idx: number): SpreadFaces => {
      // ─────────── SPREAD 0: JOURNAL SUMMARY (LEFT) | PREVIOUS YEAR LEARNINGS (RIGHT) ───────────
      if (idx === 0) {
        return {
          left: (
            <div className="h-full min-h-[380px] p-6 sm:p-9 flex flex-col justify-between">
              <div className="flex-1 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-num text-[11px] uppercase tracking-[0.18em]"
                    style={{ color: subtleInk }}
                  >
                    Journal Summary
                  </span>
                  <JournalFontSelect
                    variant="paper"
                    size="xs"
                    isDarkPaper={isDarkTheme}
                    value={state.journalSummaryFont}
                    onChange={updateJournalSummaryFont}
                    allowDefaultOption
                    ariaLabel="Font for Journal Summary"
                  />
                </div>

                {/* Live snapshot stats */}
                <div
                  className="grid grid-cols-3 gap-2 rounded-xl p-3 border text-center"
                  style={{
                    background: isDarkTheme ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)',
                    borderColor: paperBorder,
                  }}
                >
                  <div>
                    <div className="font-mono-num text-lg font-bold">{stats.total}</div>
                    <div className="text-[10px]" style={{ color: subtleInk }}>
                      Total entries
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-bold">{stats.tags}</div>
                    <div className="text-[10px]" style={{ color: subtleInk }}>
                      #Hashtags
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-bold">{stats.yearCount}</div>
                    <div className="text-[10px]" style={{ color: subtleInk }}>
                      In {currentYear}
                    </div>
                  </div>
                </div>

                <textarea
                  value={state.journalSummary || ''}
                  onChange={(e) => updateJournalSummary(e.target.value)}
                  placeholder="Capture the story of your journal — favorite chapters, recurring themes, and how you've grown…"
                  className="flex-1 min-h-[190px] w-full bg-transparent outline-none resize-none text-sm"
                  style={{ color: paperInk, ...sheetFontStyle(state.journalSummaryFont) }}
                />
              </div>

              <div className="font-mono-num text-[11px] pt-3 mt-2 border-t" style={{ borderColor: paperBorder, color: subtleInk }}>
                p. 1
              </div>
            </div>
          ),
          right: (
            <div
              className={`relative h-full min-h-[380px] p-6 sm:p-9 sm:pr-12 flex flex-col justify-between cursor-e-resize ${ruledClass}`}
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
              <div className="flex-1 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono-num text-[11px] uppercase tracking-[0.18em]"
                    style={{ color: subtleInk }}
                  >
                    Previous Year Learnings · {prevYear}
                  </span>
                  <JournalFontSelect
                    variant="paper"
                    size="xs"
                    isDarkPaper={isDarkTheme}
                    value={state.journalLearningsFont?.[prevYear]}
                    onChange={(font) => updateJournalLearningsFont(prevYear, font)}
                    allowDefaultOption
                    ariaLabel={`Font for ${prevYear} learnings`}
                  />
                </div>

                <textarea
                  value={state.journalLearnings?.[prevYear] || ''}
                  onChange={(e) => updateJournalLearnings(prevYear, e.target.value)}
                  placeholder={`What did ${prevYear} teach you? Write the lessons, habits, and clarity you want to carry forward…`}
                  className="flex-1 min-h-[240px] w-full bg-transparent outline-none resize-none text-sm cursor-text"
                  style={{
                    color: paperInk,
                    ...sheetFontStyle(state.journalLearningsFont?.[prevYear]),
                  }}
                />
              </div>

              <button
                type="button"
                aria-label="Turn to daily pages"
                onClick={() => flipToSpread(1)}
                className="hidden sm:grid place-items-center absolute top-1/2 -translate-y-1/2 right-2 h-12 w-7 rounded-lg opacity-40 hover:opacity-95 transition-opacity cursor-pointer"
                style={{ color: subtleInk }}
              >
                <ChevronRight className="h-5 w-5" />
              </button>

              <div className="flex items-center justify-between pt-3 mt-2 border-t" style={{ borderColor: paperBorder }}>
                <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                  p. 2
                </span>
                <button
                  type="button"
                  onClick={() => flipToSpread(1)}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Daily pages</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ),
        };
      }

      // ─────────── SPREAD 1: DAILY COMPARISON (WITH BLANK EMPTY DAYS) ───────────
      if (idx === 1) {
        const prevYearEntries = state.journal.filter((j) => j.date === prevYearDate);
        const currentYearEntries = state.journal.filter((j) => j.date === jbDate);

        return {
          left: (
            <div className={`h-full min-h-[380px] p-6 sm:p-8 flex flex-col justify-between ${prevYearEntries.length === 0 ? ruledClass : ''}`}>
              <div className="flex-1 flex flex-col">
                <div className="font-mono-num text-[11px] uppercase tracking-[0.16em] mb-4" style={{ color: subtleInk }}>
                  Previous Year · {prevYearDate}
                </div>
                {prevYearEntries.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    {prevYearEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onExpandEntry(entry)}
                        className="text-left rounded-xl p-4 transition-colors cursor-pointer border hover:brightness-97"
                        style={{
                          background: isDarkTheme ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                          borderColor: paperBorder,
                        }}
                      >
                        <p
                          className="line-clamp-6 whitespace-pre-line text-sm"
                          style={sheetFontStyle(entry.font)}
                        >
                          {entry.text}
                        </p>
                        <div
                          className="mt-3 inline-flex items-center gap-1 text-xs font-semibold"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Maximize2 className="h-3 w-3" /> Expand full entry
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-center">
                    <p className="text-sm italic px-4" style={{ color: subtleInk }}>
                      No entries
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 mt-4 border-t" style={{ borderColor: paperBorder }}>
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
            <div className={`h-full min-h-[380px] p-6 sm:p-8 flex flex-col justify-between ${currentYearEntries.length === 0 ? ruledClass : ''}`}>
              <div className="flex-1 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="font-mono-num text-[11px] uppercase tracking-[0.16em]" style={{ color: subtleInk }}>
                    Current Year · {jbDate}
                  </span>
                  <div className="flex items-center gap-2">
                    {(jbEditingCurrent || currentYearEntries[0]) && (
                      <JournalFontSelect
                        variant="paper"
                        size="xs"
                        isDarkPaper={isDarkTheme}
                        value={jbEditingCurrent ? jbDraftFont : currentYearEntries[0]?.font}
                        onChange={(font) => {
                          if (jbEditingCurrent) {
                            setJbDraftFont(font);
                          } else if (currentYearEntries[0]) {
                            updateJournalEntryFont(currentYearEntries[0].id, font);
                          }
                        }}
                        allowDefaultOption
                        ariaLabel={`Font for ${jbDate} entry`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (jbEditingCurrent) {
                          setJbEditingCurrent(false);
                        } else {
                          setJbDraft(currentYearEntries[0]?.text || '');
                          setJbDraftFont(currentYearEntries[0]?.font);
                          setJbEditingCurrent(true);
                        }
                      }}
                      className="text-xs font-semibold cursor-pointer hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      {jbEditingCurrent ? 'Cancel' : currentYearEntries[0] ? 'Edit' : 'Write'}
                    </button>
                  </div>
                </div>

                {jbEditingCurrent ? (
                  <div className="flex-1 flex flex-col gap-3">
                    <textarea
                      value={jbDraft}
                      onChange={(e) => setJbDraft(e.target.value)}
                      placeholder={`Write your reflection for ${jbDate}…`}
                      className="flex-1 min-h-[220px] w-full rounded-xl p-3 outline-none border resize-none bg-transparent text-sm"
                      style={{
                        borderColor: paperBorder,
                        color: paperInk,
                        ...sheetFontStyle(jbDraftFont),
                      }}
                      autoFocus
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleSaveJournalBookCurrent}
                        className="soft-btn-primary"
                      >
                        Save to journal
                      </button>
                    </div>
                  </div>
                ) : currentYearEntries.length > 0 ? (
                  <div className="flex flex-col gap-4">
                    {currentYearEntries.map((entry) => (
                      <p
                        key={entry.id}
                        className="whitespace-pre-line text-sm"
                        style={sheetFontStyle(entry.font)}
                      >
                        {entry.text}
                      </p>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setJbDraft('');
                      setJbDraftFont(undefined);
                      setJbEditingCurrent(true);
                    }}
                    className="flex-1 min-h-[220px] rounded-xl flex items-center justify-center text-sm italic opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
                    style={{ color: subtleInk }}
                  >
                    Blank page — click to write for {jbDate}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 mt-4 border-t" style={{ borderColor: paperBorder }}>
                <span className="font-mono-num text-[11px]" style={{ color: subtleInk }}>
                  p. 4
                </span>
                <button
                  type="button"
                  onClick={() => flipToSpread(2)}
                  className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Blank pages</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ),
        };
      }

      // ─────────── SPREADS 2..N: FREEFORM BLANK PAGES ───────────
      const pairIdx = idx - 2;
      const leftPage = blankPages[pairIdx * 2];
      const rightPage = blankPages[pairIdx * 2 + 1];
      const canGoPrev = idx > 0;
      const canGoNext = idx < totalSpreads - 1;

      return {
        left: renderBlankSheet(leftPage, idx * 2 + 1, canGoPrev, canGoNext, idx - 1, idx + 1),
        right: renderBlankSheet(rightPage, idx * 2 + 2, canGoPrev, canGoNext, idx - 1, idx + 1),
      };
    },
    [
      blankPages,
      currentYear,
      flipToSpread,
      handleSaveJournalBookCurrent,
      isDarkTheme,
      jbDate,
      jbDraft,
      jbDraftFont,
      jbEditingCurrent,
      onExpandEntry,
      paperBorder,
      paperInk,
      prevYear,
      prevYearDate,
      renderBlankSheet,
      ruledClass,
      sheetFontStyle,
      state.journal,
      state.journalLearnings,
      state.journalLearningsFont,
      state.journalSummary,
      state.journalSummaryFont,
      stats,
      subtleInk,
      totalSpreads,
      updateJournalEntryFont,
      updateJournalLearnings,
      updateJournalLearningsFont,
      updateJournalSummary,
      updateJournalSummaryFont,
    ]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Top Reader Bar */}
      <div className="app-drag-region desktop-titlebar-safe-right flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/12 px-3 py-1.5 text-xs font-semibold hover:bg-white/22 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
          <span className="font-display text-sm sm:text-base font-bold truncate">
            My Journal Book
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {isMobile && (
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
                {currentSinglePage + 1}/{maxSinglePage + 1}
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
            style={{ background: safeSpreadIdx === 0 ? 'var(--accent)' : 'rgba(255,255,255,0.12)' }}
          >
            Summary
          </button>
          <button
            type="button"
            onClick={() => flipToSpread(1, 0)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
            style={{ background: safeSpreadIdx === 1 ? 'var(--accent)' : 'rgba(255,255,255,0.12)' }}
          >
            Daily
          </button>
          <button
            type="button"
            onClick={() => flipToSpread(2, 0)}
            className="rounded-xl px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
            style={{ background: safeSpreadIdx >= 2 ? 'var(--accent)' : 'rgba(255,255,255,0.12)' }}
          >
            Blank
          </button>

          {safeSpreadIdx === 1 && (
            <div className="inline-flex items-center gap-1 rounded-xl bg-white/12 border border-white/15 px-1.5 py-1">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => {
                  setJbDate((d) => shiftIsoDay(d, -1));
                  setJbEditingCurrent(false);
                }}
                className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <input
                type="date"
                value={jbDate}
                onChange={(e) => {
                  setJbDate(e.target.value || todayKey());
                  setJbEditingCurrent(false);
                }}
                className="bg-transparent text-xs font-mono-num text-white outline-none"
              />
              <button
                type="button"
                aria-label="Next day"
                onClick={() => {
                  setJbDate((d) => shiftIsoDay(d, 1));
                  setJbEditingCurrent(false);
                }}
                className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleAddBlankAndFlip}
            className="inline-flex items-center gap-1 rounded-xl bg-white/12 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/22 transition-colors cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">+ Blank page</span>
          </button>

          <JournalFontSelect variant="reader" />
        </div>
      </div>

      {/* 3D Turning Book Spread */}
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
          renderSpread={renderSpreadFaces}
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
          disableTurnGestures={jbEditingCurrent}
        />
      </motion.div>
    </div>
  );
};
