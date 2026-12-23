import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Trash2 } from 'lucide-react';
import type { Book, ThemeId } from '../types/softhour';
import { calmSpring } from './MotionPrimitives';

interface SpineStyle {
  bg: string;
  foilColor: string;
  height: number;
  width: number;
  bandOffset: number;
  tiltDir: number;
}

const SPINE_PALETTES = [
  { bg: 'linear-gradient(90deg, #1b3629 0%, #2a543f 42%, #1d3c2d 100%)', foil: '#e9d8a6' }, // forest
  { bg: 'linear-gradient(90deg, #4f1d28 0%, #7a2f3e 42%, #521e29 100%)', foil: '#f3d9a4' }, // burgundy
  { bg: 'linear-gradient(90deg, #6e441c 0%, #a0662c 42%, #72471e 100%)', foil: '#fdecc8' }, // ochre leather
  { bg: 'linear-gradient(90deg, #21354a 0%, #33506e 42%, #243950 100%)', foil: '#dce6f2' }, // slate blue
  { bg: 'linear-gradient(90deg, #3c2647 0%, #5c3c6b 42%, #40284c 100%)', foil: '#ead9f2' }, // plum
  { bg: 'linear-gradient(90deg, #6c3322 0%, #994932 42%, #703524 100%)', foil: '#f7e1c6' }, // terracotta
  { bg: 'linear-gradient(90deg, #1f4247 0%, #30646b 42%, #21454b 100%)', foil: '#d7ecee' }, // deep teal
  { bg: 'linear-gradient(90deg, #3c332c 0%, #5a4c42 42%, #3f352e 100%)', foil: '#ede2d2' }, // espresso cloth
];

const JOURNAL_SPINE: SpineStyle = {
  bg: 'linear-gradient(90deg, #1a1b3d 0%, #2f326b 44%, #1e2047 100%)',
  foilColor: '#f4d58d',
  height: 204,
  width: 50,
  bandOffset: 22,
  tiltDir: -1,
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getSpineStyle(id: string): SpineStyle {
  const h = hashString(id);
  const palette = SPINE_PALETTES[h % SPINE_PALETTES.length];
  const height = 160 + (h % 44); // 160px..203px varied book heights
  const width = 38 + ((h >> 5) % 13); // 38px..50px varied spine thickness
  const bandOffset = 16 + ((h >> 9) % 12);
  const tiltDir = (h & 1) === 0 ? -1 : 1;
  return {
    bg: palette.bg,
    foilColor: palette.foil,
    height,
    width,
    bandOffset,
    tiltDir,
  };
}

interface RoomPalette {
  wallTop: string;
  wallBottom: string;
  wainscot: string;
  wainscotLine: string;
  floorTop: string;
  floorBottom: string;
  woodFrame: string;
  woodHighlight: string;
  woodShelf: string;
  shelfBack: string;
  lampGlow: string;
  lampMetal: string;
  lampShade: string;
  frameBg: string;
  frameArt: string;
  isDark: boolean;
}

function getRoomPalette(theme: ThemeId): RoomPalette {
  if (theme === 'dark' || theme === 'midnight') {
    return {
      wallTop: theme === 'midnight' ? '#1c2338' : '#1f1d1b',
      wallBottom: theme === 'midnight' ? '#131828' : '#151311',
      wainscot: theme === 'midnight' ? '#161c2e' : '#1a1714',
      wainscotLine: 'rgba(255, 224, 178, 0.08)',
      floorTop: '#241c16',
      floorBottom: '#17110d',
      woodFrame: 'linear-gradient(180deg, #4b3424 0%, #342318 100%)',
      woodHighlight: 'rgba(255, 220, 175, 0.14)',
      woodShelf: 'linear-gradient(180deg, #5a3e2b 0%, #382519 100%)',
      shelfBack: 'linear-gradient(180deg, #1b1410 0%, #261c16 100%)',
      lampGlow: 'rgba(255, 198, 112, 0.28)',
      lampMetal: '#c8a15e',
      lampShade: 'linear-gradient(180deg, #e7c992 0%, #c69a5c 100%)',
      frameBg: '#2b2622',
      frameArt: '#3d3630',
      isDark: true,
    };
  }
  if (theme === 'sage') {
    return {
      wallTop: '#dde5d8',
      wallBottom: '#cbd6c4',
      wainscot: '#c0ccb8',
      wainscotLine: 'rgba(42, 58, 46, 0.11)',
      floorTop: '#b79776',
      floorBottom: '#937456',
      woodFrame: 'linear-gradient(180deg, #7d593d 0%, #5c3f29 100%)',
      woodHighlight: 'rgba(255, 244, 226, 0.25)',
      woodShelf: 'linear-gradient(180deg, #8e6646 0%, #66472f 100%)',
      shelfBack: 'linear-gradient(180deg, #4a3525 0%, #5d432e 100%)',
      lampGlow: 'rgba(255, 214, 138, 0.42)',
      lampMetal: '#b58d4d',
      lampShade: 'linear-gradient(180deg, #fbf0d8 0%, #e7cfa2 100%)',
      frameBg: '#f3efe6',
      frameArt: '#8ea188',
      isDark: false,
    };
  }
  if (theme === 'peach') {
    return {
      wallTop: '#f6e6dc',
      wallBottom: '#ebd3c5',
      wainscot: '#dfc2b1',
      wainscotLine: 'rgba(105, 65, 42, 0.11)',
      floorTop: '#b58c69',
      floorBottom: '#8f6a4c',
      woodFrame: 'linear-gradient(180deg, #7f5338 0%, #593824 100%)',
      woodHighlight: 'rgba(255, 240, 220, 0.26)',
      woodShelf: 'linear-gradient(180deg, #916143 0%, #65412b 100%)',
      shelfBack: 'linear-gradient(180deg, #4c3121 0%, #603f2b 100%)',
      lampGlow: 'rgba(255, 208, 128, 0.44)',
      lampMetal: '#b88c4b',
      lampShade: 'linear-gradient(180deg, #fff4df 0%, #ecd2a4 100%)',
      frameBg: '#fbf6f0',
      frameArt: '#c58b73',
      isDark: false,
    };
  }
  // Warm study room default for light theme
  return {
    wallTop: '#efe7da',
    wallBottom: '#e2d6c3',
    wainscot: '#d6c7b2',
    wainscotLine: 'rgba(84, 66, 46, 0.11)',
    floorTop: '#b48f6b',
    floorBottom: '#8d6b4b',
    woodFrame: 'linear-gradient(180deg, #7b5336 0%, #563722 100%)',
    woodHighlight: 'rgba(255, 244, 224, 0.26)',
    woodShelf: 'linear-gradient(180deg, #8c6040 0%, #614029 100%)',
    shelfBack: 'linear-gradient(180deg, #473020 0%, #5a3e2a 100%)',
    lampGlow: 'rgba(255, 212, 130, 0.46)',
    lampMetal: '#b8904e',
    lampShade: 'linear-gradient(180deg, #fff4dd 0%, #e8cfa0 100%)',
    frameBg: '#faf5ec',
    frameArt: '#9e8f7b',
    isDark: false,
  };
}

// Small decorative ceramic potted plant sitting on the wooden shelf
const ShelfPlant: React.FC = () => (
  <svg
    width="56"
    height="86"
    viewBox="0 0 56 86"
    className="shrink-0 select-none pointer-events-none"
    style={{ filter: 'drop-shadow(3px 5px 7px rgba(0,0,0,0.28))' }}
    aria-hidden="true"
  >
    {/* Soft leaves */}
    <path d="M28 54 C24 38 14 34 10 20 C22 23 28 35 28 54 Z" fill="#4f7b58" />
    <path d="M28 54 C31 36 41 28 46 14 C34 20 29 34 28 54 Z" fill="#63916a" />
    <path d="M28 54 C20 44 10 44 4 38 C13 35 22 40 28 54 Z" fill="#3f6647" />
    <path d="M28 54 C36 42 44 41 51 35 C42 35 34 41 28 54 Z" fill="#4b7554" />
    <path d="M28 52 C27 32 23 19 27 8 C31 20 31 34 28 52 Z" fill="#6f9c74" />
    {/* Terracotta pot */}
    <path d="M13 54 H43 L38 84 H18 Z" fill="#c07a56" />
    <rect x="11" y="50" width="34" height="7" rx="2.5" fill="#d08a64" />
    <path d="M18 57 H38 L37 62 H19 Z" fill="#a26142" opacity="0.5" />
  </svg>
);

// Cozy walnut-cased digital desk clock resting on top of the bookcase
const ShelfDigitalWatch: React.FC<{ isDark: boolean }> = ({ isDark }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours24 = now.getHours();
  const hours12 = hours24 % 12 || 12;
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hh = String(hours12).padStart(2, '0');
  const colonVisible = now.getSeconds() % 2 === 0;

  return (
    <div
      className="relative flex flex-col items-center select-none"
      aria-label={`Current time ${hh}:${minutes} ${ampm}`}
    >
      {/* Casing body */}
      <div
        className="relative rounded-xl px-4 py-2 border flex items-center gap-2.5"
        style={{
          background: isDark
            ? 'linear-gradient(180deg, #3c2c21 0%, #241a13 100%)'
            : 'linear-gradient(180deg, #5c3f2b 0%, #3d281a 100%)',
          borderColor: isDark ? 'rgba(255,220,170,0.16)' : 'rgba(255,235,205,0.28)',
          boxShadow:
            '0 10px 18px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,240,210,0.24)',
        }}
      >
        {/* Recessed matte glass screen */}
        <div
          className="rounded-lg px-3.5 py-1.5 flex items-baseline gap-2 border"
          style={{
            background: 'linear-gradient(180deg, #101216 0%, #191d24 100%)',
            borderColor: 'rgba(0,0,0,0.55)',
            boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.68)',
          }}
        >
          <span
            className="font-mono-num text-[20px] sm:text-[22px] font-bold tracking-[0.06em] leading-none"
            style={{
              color: '#ffe0a3',
              textShadow: '0 0 10px rgba(255, 200, 102, 0.55)',
            }}
          >
            {hh}
            <span style={{ opacity: colonVisible ? 1 : 0.28, transition: 'opacity 180ms ease' }}>
              :
            </span>
            {minutes}
          </span>
          <div className="flex flex-col items-start leading-none gap-0.5">
            <span
              className="font-mono-num text-[9px] font-semibold tracking-wider"
              style={{ color: 'rgba(255,224,163,0.72)' }}
            >
              {ampm}
            </span>
            <span
              className="font-mono-num text-[9px]"
              style={{ color: 'rgba(255,224,163,0.48)' }}
            >
              {seconds}
            </span>
          </div>
        </div>
      </div>

      {/* Subtle brass resting feet on the wooden crown ledge */}
      <div className="flex justify-between w-24 px-1 -mt-[1px]">
        <div className="h-1 w-4 rounded-b-sm" style={{ background: '#b58d4d' }} />
        <div className="h-1 w-4 rounded-b-sm" style={{ background: '#b58d4d' }} />
      </div>
    </div>
  );
};

// Brass L-bookend keeping spines grounded
const Bookend: React.FC<{ side?: 'left' | 'right' }> = ({ side = 'right' }) => (
  <div
    className="shrink-0 pointer-events-none"
    aria-hidden="true"
    style={{
      width: 12,
      height: 112,
      borderRadius: side === 'right' ? '0 3px 3px 0' : '3px 0 0 3px',
      background: 'linear-gradient(180deg, #d7b26d 0%, #a57f3d 100%)',
      boxShadow: '2px 0 6px rgba(0,0,0,0.32)',
      borderBottom: '4px solid #7f602b',
    }}
  />
);

type ShelfItem =
  | { kind: 'journal'; id: 'journal-book'; title: string; style: SpineStyle }
  | { kind: 'book'; id: string; title: string; book: Book; style: SpineStyle };

const SPINES_PER_SHELF = 9;

interface StudyRoomShelfProps {
  books: Book[];
  theme: ThemeId;
  onOpenJournalBook: () => void;
  onOpenBook: (book: Book) => void;
  onDeleteBook: (book: Book) => void;
}

export const StudyRoomShelf: React.FC<StudyRoomShelfProps> = ({
  books,
  theme,
  onOpenJournalBook,
  onOpenBook,
  onDeleteBook,
}) => {
  const palette = getRoomPalette(theme);

  // Build ordered shelf rows keeping books upright and well-proportioned
  const rows: ShelfItem[][] = useMemo(() => {
    const all: ShelfItem[] = [
      { kind: 'journal', id: 'journal-book', title: 'My Journal Book', style: JOURNAL_SPINE },
      ...books.map((b) => ({
        kind: 'book' as const,
        id: b.id,
        title: b.title,
        book: b,
        style: getSpineStyle(b.id),
      })),
    ];

    const chunked: ShelfItem[][] = [];
    for (let i = 0; i < all.length; i += SPINES_PER_SHELF) {
      chunked.push(all.slice(i, i + SPINES_PER_SHELF));
    }
    // Always display at least 2 shelf tiers so the bookcase feels like furniture in a study
    if (chunked.length < 2) {
      chunked.push([]);
    }
    return chunked;
  }, [books]);

  return (
    <section
      className="relative overflow-hidden rounded-3xl border shadow-sm"
      style={{
        borderColor: 'var(--border)',
        background: `linear-gradient(180deg, ${palette.wallTop} 0%, ${palette.wallBottom} 100%)`,
        minHeight: '540px',
      }}
      aria-label="Study room bookshelf"
    >
      {/* Subtle room plaster light vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(255,250,235,0.12) 0%, rgba(0,0,0,0.16) 100%)',
        }}
      />

      {/* Ambient warm lamp glow breathing softly across wall & bookcase */}
      <motion.div
        className="pointer-events-none absolute -top-12 right-[12%] sm:right-[18%] h-[420px] w-[420px] rounded-full"
        animate={{ opacity: [0.82, 1, 0.86], scale: [1, 1.03, 1] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          background: `radial-gradient(circle, ${palette.lampGlow} 0%, rgba(255,190,100,0) 70%)`,
        }}
      />

      {/* Wainscoting / lower study wall paneling */}
      <div
        className="pointer-events-none absolute left-0 right-0 bottom-10 h-[155px] border-t"
        style={{
          background: palette.wainscot,
          borderColor: palette.wainscotLine,
          backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 48px, ${palette.wainscotLine} 48px, ${palette.wainscotLine} 49px)`,
        }}
      />

      {/* Baseboard & warm wooden floor strip */}
      <div
        className="pointer-events-none absolute left-0 right-0 bottom-0 h-10 border-t"
        style={{
          background: `linear-gradient(180deg, ${palette.floorTop} 0%, ${palette.floorBottom} 100%)`,
          borderColor: 'rgba(0,0,0,0.22)',
          boxShadow: 'inset 0 6px 14px rgba(0,0,0,0.2)',
        }}
      />

      {/* Subtle framed botanical print on left wall (hidden on very narrow screens) */}
      <div
        className="pointer-events-none hidden lg:flex absolute top-20 left-8 w-28 h-36 rounded-md p-2 items-center justify-center"
        style={{
          background: palette.frameBg,
          border: '6px solid #6b4b34',
          boxShadow: '4px 10px 22px rgba(0,0,0,0.22)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 80 110" className="w-full h-full opacity-75">
          <path
            d="M40 96 C40 68 38 40 42 18"
            stroke={palette.frameArt}
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
          />
          <ellipse cx="30" cy="40" rx="11" ry="5" transform="rotate(-32 30 40)" fill={palette.frameArt} />
          <ellipse cx="52" cy="52" rx="11" ry="5" transform="rotate(28 52 52)" fill={palette.frameArt} />
          <ellipse cx="29" cy="68" rx="10" ry="4.5" transform="rotate(-24 29 68)" fill={palette.frameArt} />
          <ellipse cx="50" cy="78" rx="9" ry="4" transform="rotate(22 50 78)" fill={palette.frameArt} />
        </svg>
      </div>

      {/* Hanging brass & linen reading lamp casting warm study light */}
      <div
        className="pointer-events-none hidden sm:flex flex-col items-center absolute top-0 right-[18%] lg:right-[22%] z-20"
        aria-hidden="true"
      >
        <div className="w-[2px] h-10" style={{ background: palette.lampMetal }} />
        <div
          className="w-5 h-3 rounded-t-md"
          style={{ background: palette.lampMetal }}
        />
        <div
          className="w-24 h-11 rounded-t-[44px] rounded-b-lg"
          style={{
            background: palette.lampShade,
            boxShadow: `0 12px 30px ${palette.lampGlow}, inset 0 -6px 10px rgba(255,238,195,0.5)`,
          }}
        />
      </div>

      {/* Subtle wall-mounted bookcase centered in the room */}
      <div className="relative z-10 w-full flex flex-col items-center justify-end px-4 sm:px-8 pt-12 sm:pt-14 pb-12">
        <div className="w-full max-w-[680px]">
          {/* Live Digital Watch resting on top of the bookcase */}
          <div className="relative z-20 flex justify-center sm:justify-start sm:pl-8 mb-0">
            <ShelfDigitalWatch isDark={palette.isDark} />
          </div>

          {/* Bookcase Crown Cap */}
          <div
            className="h-3.5 -mx-2 rounded-t-md"
            style={{
              background: palette.woodFrame,
              borderTop: `1px solid ${palette.woodHighlight}`,
              boxShadow: '0 -2px 10px rgba(0,0,0,0.18), 0 6px 12px rgba(0,0,0,0.22)',
            }}
          />

          {/* Bookcase Side Stiles & Recessed Interior */}
          <div
            className="relative px-3.5 pt-2 pb-4 rounded-b-sm"
            style={{
              background: palette.woodFrame,
              boxShadow: '0 22px 46px rgba(0,0,0,0.34), inset 0 2px 4px rgba(255,240,210,0.12)',
            }}
          >
            <div className="flex flex-col gap-0">
              {rows.map((rowItems, rowIdx) => {
                const isEmptyRow = rowItems.length === 0;
                return (
                  <div key={`shelf-${rowIdx}`} className="flex flex-col">
                    {/* Recessed interior cavity holding vertical spines */}
                    <div
                      className="relative px-4 sm:px-6 pt-10 pb-0 flex items-end justify-start gap-[5px] sm:gap-[6px] overflow-x-auto min-h-[244px]"
                      style={{
                        background: palette.shelfBack,
                        boxShadow:
                          'inset 0 10px 18px rgba(0,0,0,0.42), inset 8px 0 14px rgba(0,0,0,0.22), inset -8px 0 14px rgba(0,0,0,0.22)',
                      }}
                    >
                      {rowItems.map((item) => {
                        const isJournal = item.kind === 'journal';
                        const spine = item.style;
                        return (
                          <div
                            key={item.id}
                            className="relative group shrink-0 flex items-end"
                            style={{ transformOrigin: 'bottom center' }}
                          >
                            <motion.button
                              type="button"
                              onClick={() =>
                                isJournal ? onOpenJournalBook() : onOpenBook(item.book)
                              }
                              whileHover={{
                                y: -14,
                                rotate: spine.tiltDir * 3.5,
                                scale: 1.03,
                                zIndex: 25,
                              }}
                              whileTap={{ y: -6, scale: 0.99 }}
                              transition={calmSpring}
                              title={item.title}
                              aria-label={`Open ${item.title}`}
                              className="relative flex items-center justify-center rounded-t-[4px] rounded-b-[1px] cursor-pointer overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                              style={{
                                width: spine.width,
                                height: spine.height,
                                background: spine.bg,
                                boxShadow:
                                  'inset 3px 0 5px rgba(255,255,255,0.14), inset -4px 0 7px rgba(0,0,0,0.38), 3px 0 8px rgba(0,0,0,0.35)',
                                transformOrigin: 'bottom center',
                              }}
                            >
                              {/* Subtle cloth texture highlight */}
                              <div
                                className="pointer-events-none absolute inset-0"
                                style={{
                                  background:
                                    'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, transparent 18%, transparent 82%, rgba(0,0,0,0.28) 100%)',
                                }}
                              />

                              {/* Embossed top foil band */}
                              <div
                                className="pointer-events-none absolute left-1.5 right-1.5 h-[2px] opacity-65"
                                style={{
                                  top: spine.bandOffset,
                                  background: spine.foilColor,
                                  boxShadow: '0 4px 0 rgba(0,0,0,0.25)',
                                }}
                              />

                              {/* Embossed Title ONLY */}
                              <span
                                className="relative z-10 font-display text-[12px] font-bold tracking-[0.06em] leading-none px-0.5 py-2 truncate select-none"
                                style={{
                                  writingMode: 'vertical-rl',
                                  transform: 'rotate(180deg)',
                                  maxHeight: spine.height - spine.bandOffset * 2 - 20,
                                  color: spine.foilColor,
                                  textShadow:
                                    '0 -1px 0 rgba(0,0,0,0.65), 0 1px 0 rgba(255,248,220,0.18)',
                                }}
                              >
                                {item.title}
                              </span>

                              {/* Embossed bottom foil band */}
                              <div
                                className="pointer-events-none absolute left-1.5 right-1.5 h-[2px] opacity-65"
                                style={{
                                  bottom: spine.bandOffset,
                                  background: spine.foilColor,
                                  boxShadow: '0 -1px 0 rgba(0,0,0,0.45)',
                                }}
                              />
                            </motion.button>

                            {/* Subtle delete button shown only on hover for custom books */}
                            {item.kind === 'book' && (
                              <button
                                type="button"
                                aria-label={`Delete ${item.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteBook(item.book);
                                }}
                                className="absolute -top-2 -right-2 z-30 grid h-5 w-5 place-items-center rounded-full bg-black/75 text-white opacity-0 group-hover:opacity-100 hover:bg-red-600 transition-opacity cursor-pointer"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {/* Bookend to keep spines neatly grounded */}
                      {rowItems.length > 0 && rowItems.length < SPINES_PER_SHELF && (
                        <Bookend side="right" />
                      )}

                      {isEmptyRow && (
                        <div className="w-full flex items-end justify-between px-4 pb-0">
                          <div className="text-[11px] font-medium tracking-wide pb-5 opacity-45" style={{ color: palette.isDark ? '#e8dcc8' : '#f3e5cc' }}>
                            Room for more stories…
                          </div>
                          <ShelfPlant />
                        </div>
                      )}
                    </div>

                    {/* Solid wooden shelf plank */}
                    <div
                      className="h-3.5 w-full relative z-10"
                      style={{
                        background: palette.woodShelf,
                        borderTop: `1px solid ${palette.woodHighlight}`,
                        boxShadow: '0 6px 12px rgba(0,0,0,0.36)',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Wall mounting drop shadow beneath bookcase */}
          <div
            className="mx-3 h-5 rounded-full pointer-events-none"
            style={{
              background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.34) 0%, transparent 72%)',
            }}
          />
        </div>
      </div>
    </section>
  );
};
