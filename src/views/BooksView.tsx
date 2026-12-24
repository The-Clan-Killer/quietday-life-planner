import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FileUp,
  Loader2,
  Minus,
  Plus,
  Upload,
} from 'lucide-react';
import type { Book, JournalEntry } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';
import { dateKey, isSafeImageUrl } from '../utils/helpers';
import { compressImageFile } from '../utils/mediaUtils';
import { AnimatedModal, AnimatedProgressBar } from '../components/MotionPrimitives';
import { StudyRoomShelf } from '../components/StudyRoomShelf';
import { getJournalFontStyle } from '../components/JournalFontSelect';
import {
  HeaderActions,
  HeaderGhostButton,
  HeaderPrimaryButton,
} from '../components/HeaderSlot';

const BookReaderOverlay = React.lazy(() =>
  import('../components/BookReaderOverlay').then((m) => ({
    default: m.BookReaderOverlay,
  }))
);

const JournalBookReader = React.lazy(() =>
  import('../components/JournalBookReader').then((m) => ({
    default: m.JournalBookReader,
  }))
);

export const BooksView: React.FC = () => {
  const {
    state,
    addBook,
    updateBookMeta,
    updateBookRead,
    deleteBook,
    saveBookPdf,
    navigationTarget,
    clearNavigationTarget,
    requestConfirm,
    toast,
  } = useSoftHour();

  // New book modal state
  const [newOpen, setNewOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [coverData, setCoverData] = useState('');
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [importingPdf, setImportingPdf] = useState(false);

  // Full-screen open book state
  const [openBookId, setOpenBookId] = useState<string | null>(null); // 'journal-book' or book.id

  // Journal preview modal state
  const [fullPreviewEntry, setFullPreviewEntry] = useState<JournalEntry | null>(null);

  const activeBook: Book | null = useMemo(
    () =>
      openBookId && openBookId !== 'journal-book'
        ? state.books.find((b) => b.id === openBookId) || null
        : null,
    [openBookId, state.books]
  );

  const openCustomBook = (book: Book) => {
    setOpenBookId(book.id);
  };

  const openJournalBook = () => {
    setOpenBookId('journal-book');
  };

  const closeReader = useCallback(() => {
    setOpenBookId(null);
  }, []);

  useEffect(() => {
    if (!navigationTarget || navigationTarget.tab !== 'books' || navigationTarget.kind !== 'book') {
      return;
    }
    const targetId = navigationTarget.itemId;
    clearNavigationTarget(navigationTarget.id);
    if (targetId && state.books.some((b) => b.id === targetId)) {
      setOpenBookId(targetId);
    }
  }, [clearNavigationTarget, navigationTarget, state.books]);

  // Escape closes Journal Book overlay (BookReaderOverlay handles its own)
  useEffect(() => {
    if (openBookId !== 'journal-book') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !fullPreviewEntry) {
        closeReader();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closeReader, fullPreviewEntry, openBookId]);

  const handleCoverPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 520, 0.78);
      if (!isSafeImageUrl(compressed)) {
        toast('Could not use that image', 'warn');
        return;
      }
      setCoverData(compressed);
      toast('Cover image loaded', 'good');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not read image', 'warn');
    }
    e.target.value = '';
  };

  const handleImportPdfFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const looksLikePdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!looksLikePdf) {
      toast('Please choose a PDF file', 'warn');
      return;
    }

    setImportingPdf(true);
    let createdId: string | null = null;
    try {
      const { parsePdfMetadataAndCover } = await import('../utils/pdfEngine');
      const meta = await parsePdfMetadataAndCover(file);
      const created = addBook({
        title: meta.title,
        author: meta.author,
        pages: meta.pageCount,
        coverData: meta.coverData || undefined,
        source: 'pdf',
        pdfFileName: file.name,
        pdfSizeBytes: file.size,
      });
      createdId = created.id;
      await saveBookPdf(created.id, file, file.name);
      setNewOpen(false);
      openCustomBook(created);
    } catch (err) {
      if (createdId) {
        deleteBook(createdId);
      }
      toast(
        err instanceof Error ? err.message : 'Could not import this PDF',
        'warn'
      );
    } finally {
      setImportingPdf(false);
    }
  };

  const handleCreateBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast('Enter a book title', 'warn');
      return;
    }
    const created = addBook({
      title: title.trim(),
      author: author.trim(),
      pages: parseInt(pages, 10) || 0,
      coverData: coverData || undefined,
    });
    setTitle('');
    setAuthor('');
    setPages('');
    setCoverData('');
    setNewOpen(false);
    openCustomBook(created);
  };

  const isDarkTheme = state.theme === 'dark' || state.theme === 'midnight';

  return (
    <div className="flex flex-col gap-5">
      <HeaderActions>
        <HeaderGhostButton
          label={importingPdf ? 'Importing…' : 'Import PDF'}
          icon={
            importingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="h-4 w-4" />
            )
          }
          onClick={() => {
            if (!importingPdf) pdfInputRef.current?.click();
          }}
        />
        <HeaderPrimaryButton
          label="New book"
          icon={<Plus className="h-4 w-4" />}
          onClick={() => setNewOpen(true)}
        />
      </HeaderActions>

      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleImportPdfFile}
        hidden
      />

      {/* Cozy Warm Study Room Bookshelf */}
      <StudyRoomShelf
        books={state.books}
        theme={state.theme}
        onOpenJournalBook={openJournalBook}
        onOpenBook={openCustomBook}
        onDeleteBook={(b) =>
          requestConfirm({
            title: 'Delete book?',
            message:
              b.source === 'pdf'
                ? `Remove "${b.title}" and its saved PDF file from this browser?`
                : `Remove "${b.title}" and all its chapters from your bookshelf?`,
            confirmLabel: 'Delete',
            destructive: true,
            onConfirm: () => deleteBook(b.id),
          })
        }
      />

      {/* Reading progress summary & 14-day activity */}
      {(() => {
        const totalPagesRead = state.books.reduce((s, b) => s + (b.read || 0), 0);
        const finishedCount = state.books.filter((b) => b.pages > 0 && b.read >= b.pages).length;
        const log = state.readingLog || {};
        const last14 = Array.from({ length: 14 }).map((_, idx) => {
          const d = new Date();
          d.setDate(d.getDate() - (13 - idx));
          const key = dateKey(d);
          return {
            key,
            label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            pages: log[key] || 0,
          };
        });
        const maxDay = Math.max(20, ...last14.map((d) => d.pages));
        const recentTotal = last14.reduce((s, d) => s + d.pages, 0);

        return (
          <section className="soft-card p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="section-label">Reading progress</h2>
              <span className="font-mono-num text-xs" style={{ color: 'var(--muted)' }}>
                {totalPagesRead} pages read · {finishedCount} / {state.books.length} finished
              </span>
            </div>

            {/* 14-day pages bar strip */}
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                  Last 14 days
                </span>
                <span className="font-mono-num text-[11px]" style={{ color: 'var(--muted)' }}>
                  {recentTotal} pages logged
                </span>
              </div>
              <div className="flex items-end gap-1.5 h-12">
                {last14.map((d) => {
                  const h = d.pages > 0 ? Math.max(6, Math.round((d.pages / maxDay) * 44)) : 3;
                  return (
                    <div
                      key={d.key}
                      title={`${d.label}: ${d.pages} pages`}
                      className="flex-1 h-full flex items-end"
                    >
                      <div
                        className="w-full rounded-t-sm transition-all"
                        style={{
                          height: `${h}px`,
                          background: d.pages > 0 ? 'var(--accent)' : 'var(--surface-2)',
                          opacity: d.pages > 0 ? 1 : 0.8,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Per-book progress rows */}
            {state.books.length > 0 ? (
              <div className="flex flex-col pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                {state.books.map((b) => {
                  const pct = b.pages > 0 ? Math.min(100, Math.round((b.read / b.pages) * 100)) : 0;
                  return (
                    <div
                      key={b.id}
                      className="flex flex-col gap-1.5 py-2.5 border-b last:border-b-0"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => openCustomBook(b)}
                          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                        >
                          {b.coverData && isSafeImageUrl(b.coverData) && (
                            <img
                              src={b.coverData}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-9 w-7 rounded-[3px] object-cover border shrink-0 shadow-xs"
                              style={{ borderColor: 'var(--border)' }}
                            />
                          )}
                          <span className="flex flex-col min-w-0">
                            <span
                              className="text-sm font-semibold truncate group-hover:underline"
                              style={{ color: 'var(--text)' }}
                            >
                              {b.title}
                            </span>
                            {b.source === 'pdf' && (
                              <span
                                className="text-[11px] truncate"
                                style={{ color: 'var(--muted)' }}
                              >
                                PDF{b.author ? ` · ${b.author}` : ''}
                              </span>
                            )}
                          </span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono-num text-xs mr-1" style={{ color: 'var(--muted)' }}>
                            {b.read} / {b.pages}p · {pct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => updateBookRead(b.id, Math.max(0, b.read - 10))}
                            aria-label={`Subtract 10 pages from ${b.title}`}
                            className="grid h-6 w-6 place-items-center rounded-md border cursor-pointer"
                            style={{ borderColor: 'var(--border)', color: 'var(--muted)', background: 'var(--surface-2)' }}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBookRead(b.id, Math.min(b.pages || 9999, b.read + 10))}
                            aria-label={`Add 10 pages to ${b.title}`}
                            className="grid h-6 w-6 place-items-center rounded-md text-white cursor-pointer"
                            style={{ background: 'var(--accent)' }}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <AnimatedProgressBar percent={pct} height={6} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm" style={{ color: 'var(--muted)' }}>
                No books
              </p>
            )}
          </section>
        );
      })()}

      {/* New Book Modal */}
      <AnimatedModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="New book"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateBook} className="flex flex-col gap-3.5">
          <div className="flex items-start gap-4">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="aspect-[3/4] w-24 shrink-0 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 text-center cursor-pointer overflow-hidden"
              style={{
                borderColor: 'var(--border)',
                background: 'var(--surface-2)',
                color: 'var(--muted)',
              }}
            >
              {coverData && isSafeImageUrl(coverData) ? (
                <img
                  src={coverData}
                  alt="Cover preview"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span className="text-[10px] font-medium px-1">Cover photo</span>
                </>
              )}
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleCoverPick}
              hidden
            />
            <div className="flex-1 min-w-0 flex flex-col gap-2.5">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Book title"
                className="soft-input w-full"
                autoFocus
              />
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Author (optional)"
                className="soft-input w-full"
              />
              <input
                type="number"
                min="0"
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                placeholder="Page goal (optional)"
                className="soft-input w-full font-mono-num"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <button
              type="button"
              disabled={importingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="soft-btn-ghost inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {importingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileUp className="h-3.5 w-3.5" />
              )}
              <span>{importingPdf ? 'Importing PDF…' : 'Import PDF instead'}</span>
            </button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setNewOpen(false)} className="soft-btn-ghost">
                Cancel
              </button>
              <button type="submit" className="soft-btn-primary">
                Create & open
              </button>
            </div>
          </div>
        </form>
      </AnimatedModal>

      {/* Full-Screen Journal Book Reader */}
      <AnimatePresence>
        {openBookId === 'journal-book' && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Journal book reader"
            className="fixed inset-0 z-[125] flex flex-col p-3 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            style={{ background: 'rgba(8, 10, 18, 0.84)', backdropFilter: 'blur(8px)' }}
          >
            <Suspense
              fallback={
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-white/85">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="text-xs font-medium">Opening journal book…</span>
                </div>
              }
            >
              <JournalBookReader
                onClose={closeReader}
                onExpandEntry={setFullPreviewEntry}
              />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shared Full-Screen Reader for Written & PDF Books */}
      {activeBook && (
        <Suspense
          fallback={
            <div
              className="fixed inset-0 z-[125] flex flex-col items-center justify-center gap-3 text-white/85"
              style={{ background: 'rgba(8, 10, 18, 0.84)' }}
            >
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="text-xs font-medium">Opening reader…</span>
            </div>
          }
        >
          <BookReaderOverlay book={activeBook} onClose={closeReader} />
        </Suspense>
      )}

      {/* Full-Screen Journal Preview Overlay (from Journal Book left page) */}
      <AnimatedModal
        open={Boolean(fullPreviewEntry)}
        onClose={() => setFullPreviewEntry(null)}
        title={fullPreviewEntry ? `Journal · ${fullPreviewEntry.date}` : ''}
        maxWidthClass="max-w-xl"
      >
        <p
          className="text-sm sm:text-base leading-relaxed whitespace-pre-line"
          style={{
            color: 'var(--text)',
            ...getJournalFontStyle(fullPreviewEntry?.font, state.journalFont, 15, '1.68'),
          }}
        >
          {fullPreviewEntry?.text}
        </p>
      </AnimatedModal>
    </div>
  );
};
