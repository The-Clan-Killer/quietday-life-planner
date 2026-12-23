import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export interface SpreadFaces {
  left: React.ReactNode;
  right: React.ReactNode;
}

export interface PageFlipState {
  fromIdx: number;
  toIdx: number;
  direction: 1 | -1; // 1 = forward, -1 = backward
  id: number;
  fromSide?: 0 | 1; // mobile single-page face (0 = left, 1 = right)
  toSide?: 0 | 1;
}

interface BookPageFlipperProps {
  currentIdx: number;
  flip: PageFlipState | null;
  renderSpread: (idx: number) => SpreadFaces;
  onFlipComplete: () => void;
  paperBg: string;
  paperBorder: string;
  paperInk: string;
  isDarkTheme: boolean;
  isSinglePage?: boolean;
  activeSide?: 0 | 1;
  canGoPrev?: boolean;
  canGoNext?: boolean;
  onRequestPrev?: () => void;
  onRequestNext?: () => void;
  disableTurnGestures?: boolean;
}

const DESKTOP_FLIP_DURATION = 0.62;
const MOBILE_FLIP_DURATION = 0.52;
const REDUCED_FLIP_DURATION = 0.18;
const FLIP_EASE: [number, number, number, number] = [0.34, 0.08, 0.22, 1];
const INTERACTIVE_SELECTOR =
  'input, textarea, select, button, a, label, [contenteditable="true"], [data-no-flip="true"]';

/**
 * Reactive viewport hook that switches readers to single-page mode
 * on Android smartphones and narrow portrait screens (< 768px).
 */
export function useIsCompactReader(): boolean {
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(max-width: 767px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsCompact(e.matches);
    setIsCompact(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isCompact;
}

/**
 * Realistic 3D page-turning book reader.
 * - Desktop / Tablet (>= 768px): Two-page open spread anchored at the center spine.
 * - Mobile / Android (< 768px): Single full-width page anchored at the left spine edge
 *   with a folding 3D leaf, swipe left/right navigation, and outer edge tap zones.
 */
export const BookPageFlipper: React.FC<BookPageFlipperProps> = ({
  currentIdx,
  flip,
  renderSpread,
  onFlipComplete,
  paperBg,
  paperBorder,
  paperInk,
  isDarkTheme,
  isSinglePage = false,
  activeSide = 0,
  canGoPrev = false,
  canGoNext = false,
  onRequestPrev,
  onRequestNext,
  disableTurnGestures = false,
}) => {
  const prefersReduced = useReducedMotion();
  const completeRef = useRef(onFlipComplete);
  const completedFlipIdRef = useRef<number | null>(null);
  completeRef.current = onFlipComplete;

  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    ignored: boolean;
  } | null>(null);

  const finishFlipOnce = (flipId: number) => {
    if (completedFlipIdRef.current === flipId) return;
    completedFlipIdRef.current = flipId;
    completeRef.current();
  };

  // Safety timeout guarantees flips settle even if a mobile browser throttles animation frames
  useEffect(() => {
    if (!flip) return;
    completedFlipIdRef.current = null;
    const duration = prefersReduced
      ? REDUCED_FLIP_DURATION
      : isSinglePage
      ? MOBILE_FLIP_DURATION
      : DESKTOP_FLIP_DURATION;
    const ms = Math.round(duration * 1000) + 140;
    const id = window.setTimeout(() => finishFlipOnce(flip.id), ms);
    return () => window.clearTimeout(id);
  }, [flip, isSinglePage, prefersReduced]);

  const spineShade = isDarkTheme ? 'rgba(0, 0, 0, 0.48)' : 'rgba(72, 52, 26, 0.18)';
  const castShadowColor = isDarkTheme ? 'rgba(0, 0, 0, 0.62)' : 'rgba(42, 30, 14, 0.28)';
  const leafBackBg = isDarkTheme
    ? 'linear-gradient(90deg, #161b26 0%, #1d2332 70%, #141923 100%)'
    : 'linear-gradient(90deg, #efe8da 0%, #faf6ec 65%, #e7decb 100%)';

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isSinglePage || disableTurnGestures || flip) {
      touchStartRef.current = null;
      return;
    }
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const ignored = Boolean(target && target.closest(INTERACTIVE_SELECTOR));
    const t = e.touches[0];
    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: Date.now(),
      ignored,
    };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignored || !isSinglePage || disableTurnGestures || flip) return;
    if (e.changedTouches.length !== 1) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const dt = Date.now() - start.time;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const isQuickFlick = dt < 320 && absX > 32;
    const isSwipe = absX > 48 || isQuickFlick;

    if (!isSwipe || absX < absY * 1.35) return;

    if (dx < 0 && canGoNext && onRequestNext) {
      onRequestNext();
    } else if (dx > 0 && canGoPrev && onRequestPrev) {
      onRequestPrev();
    }
  };

  const fromFaces = renderSpread(flip ? flip.fromIdx : currentIdx);
  const toFaces = flip
    ? flip.toIdx === flip.fromIdx
      ? fromFaces
      : renderSpread(flip.toIdx)
    : null;

  /* ---------------- Mobile Single-Page 3D Folding Leaf Mode ---------------- */
  if (isSinglePage) {
    const fromSide: 0 | 1 = flip ? (flip.fromSide ?? activeSide) : activeSide;
    const toSide: 0 | 1 = flip ? (flip.toSide ?? 0) : activeSide;

    const fromPage = fromSide === 0 ? fromFaces.left : fromFaces.right;
    const toPage = toFaces ? (toSide === 0 ? toFaces.left : toFaces.right) : null;

    const basePage = flip
      ? flip.direction === 1
        ? toPage
        : fromPage
      : fromPage;

    const turningPage = flip
      ? flip.direction === 1
        ? fromPage
        : toPage
      : null;

    return (
      <div
        className="relative w-full flex-1 min-h-0 max-w-5xl mx-auto rounded-2xl overflow-hidden border touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{
          background: paperBg,
          borderColor: paperBorder,
          color: paperInk,
          boxShadow: isDarkTheme
            ? '0 22px 54px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.04)'
            : '0 20px 48px rgba(0,0,0,0.34), 0 4px 12px rgba(0,0,0,0.16)',
          perspective: '1800px',
        }}
      >
        {/* Subtle left spine hinge shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 bottom-0 left-0 w-4 z-30"
          style={{ background: `linear-gradient(90deg, ${spineShade}, transparent)` }}
        />

        {/* Subtle stacked page-edge thickness lines on the right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2 bottom-2 right-0 w-[4px] z-30"
          style={{
            background: isDarkTheme
              ? 'repeating-linear-gradient(90deg, #2b3348 0px, #1e2436 1px, #2b3348 2px)'
              : 'repeating-linear-gradient(90deg, #e5dccb 0px, #f7f1e5 1px, #dcd1bd 2px)',
          }}
        />

        {/* Base Single Page */}
        <div
          className="relative w-full h-full min-h-0 overflow-y-auto"
          style={{ background: paperBg }}
        >
          {basePage}

          {/* Dynamic cast shadow sweeping across base page during fold */}
          {flip && !prefersReduced && (
            <motion.div
              key={`m-shadow-${flip.id}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20"
              initial={{ opacity: flip.direction === 1 ? 0.85 : 0 }}
              animate={{ opacity: flip.direction === 1 ? 0 : 0.72 }}
              transition={{ duration: MOBILE_FLIP_DURATION, ease: FLIP_EASE }}
              style={{
                background: `linear-gradient(90deg, ${castShadowColor} 0%, transparent 72%)`,
              }}
            />
          )}
        </div>

        {/* Mobile 3D Folding Leaf anchored at left spine edge */}
        {flip && turningPage && (
          prefersReduced ? (
            <motion.div
              key={`m-fade-${flip.id}`}
              className="pointer-events-none absolute inset-0 z-40 overflow-hidden"
              style={{ background: paperBg }}
              initial={{ opacity: flip.direction === 1 ? 1 : 0 }}
              animate={{ opacity: flip.direction === 1 ? 0 : 1 }}
              transition={{ duration: REDUCED_FLIP_DURATION, ease: 'easeOut' }}
              onAnimationComplete={() => finishFlipOnce(flip.id)}
            >
              {turningPage}
            </motion.div>
          ) : (
            <motion.div
              key={`m-leaf-${flip.id}`}
              className="pointer-events-none absolute inset-0 z-40"
              style={{
                transformOrigin: 'left center',
                transformStyle: 'preserve-3d',
              }}
              initial={{ rotateY: flip.direction === 1 ? 0 : -180 }}
              animate={{ rotateY: flip.direction === 1 ? -180 : 0 }}
              transition={{ duration: MOBILE_FLIP_DURATION, ease: FLIP_EASE }}
              onAnimationComplete={() => finishFlipOnce(flip.id)}
            >
              {/* Front Face (readable page) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{
                  background: paperBg,
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  borderRight: `1px solid ${paperBorder}`,
                  boxShadow: `12px 0 34px ${castShadowColor}`,
                }}
              >
                {turningPage}
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.55, 0] }}
                  transition={{ duration: MOBILE_FLIP_DURATION, ease: 'easeInOut' }}
                  style={{
                    background:
                      'linear-gradient(90deg, rgba(0,0,0,0.16) 0%, rgba(255,255,255,0.26) 52%, rgba(0,0,0,0.12) 100%)',
                  }}
                />
              </div>

              {/* Back Face (underside of the turning sheet) */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{
                  background: leafBackBg,
                  transform: 'rotateY(180deg)',
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  borderLeft: `1px solid ${paperBorder}`,
                  boxShadow: `-10px 0 28px ${castShadowColor}`,
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-0 right-0 w-10"
                  style={{ background: `linear-gradient(270deg, ${spineShade}, transparent)` }}
                />
              </div>
            </motion.div>
          )
        )}

        {/* Outer left/right edge tap zones for effortless one-handed page turning */}
        {!flip && !disableTurnGestures && canGoPrev && onRequestPrev && (
          <button
            type="button"
            aria-label="Previous page"
            onClick={onRequestPrev}
            className="absolute top-12 bottom-12 left-0 w-[14%] z-30 bg-transparent cursor-pointer focus:outline-none active:bg-black/5"
          />
        )}
        {!flip && !disableTurnGestures && canGoNext && onRequestNext && (
          <button
            type="button"
            aria-label="Next page"
            onClick={onRequestNext}
            className="absolute top-12 bottom-12 right-0 w-[14%] z-30 bg-transparent cursor-pointer focus:outline-none active:bg-black/5"
          />
        )}
      </div>
    );
  }

  /* ---------------- Desktop / Tablet Two-Page Open Spread Mode ---------------- */
  const baseLeft = flip
    ? flip.direction === 1
      ? fromFaces.left
      : toFaces!.left
    : fromFaces.left;

  const baseRight = flip
    ? flip.direction === 1
      ? toFaces!.right
      : fromFaces.right
    : fromFaces.right;

  return (
    <div
      className="relative w-full flex-1 min-h-0 max-w-5xl mx-auto rounded-2xl overflow-hidden border"
      style={{
        background: paperBg,
        borderColor: paperBorder,
        color: paperInk,
        boxShadow: isDarkTheme
          ? '0 28px 70px rgba(0,0,0,0.62), inset 0 0 0 1px rgba(255,255,255,0.04)'
          : '0 28px 70px rgba(0,0,0,0.42), 0 4px 14px rgba(0,0,0,0.2)',
        perspective: '2200px',
      }}
    >
      {/* Subtle outer book page-edge thickness lines on desktop */}
      <div
        className="pointer-events-none hidden md:block absolute top-2 bottom-2 left-0 w-[3px] z-30"
        style={{
          background: isDarkTheme
            ? 'repeating-linear-gradient(90deg, #2b3348 0px, #1e2436 1px, #2b3348 2px)'
            : 'repeating-linear-gradient(90deg, #e5dccb 0px, #f7f1e5 1px, #dcd1bd 2px)',
        }}
      />
      <div
        className="pointer-events-none hidden md:block absolute top-2 bottom-2 right-0 w-[3px] z-30"
        style={{
          background: isDarkTheme
            ? 'repeating-linear-gradient(90deg, #2b3348 0px, #1e2436 1px, #2b3348 2px)'
            : 'repeating-linear-gradient(90deg, #e5dccb 0px, #f7f1e5 1px, #dcd1bd 2px)',
        }}
      />

      {/* Base static two-page spread */}
      <div className="relative w-full h-full grid grid-cols-2">
        {/* Base Left Page */}
        <div
          className="relative min-h-0 h-full overflow-y-auto border-r"
          style={{ background: paperBg, borderColor: paperBorder }}
        >
          {baseLeft}
          <div
            className="pointer-events-none absolute top-0 bottom-0 right-0 w-10"
            style={{ background: `linear-gradient(270deg, ${spineShade}, transparent)` }}
          />
          {flip && flip.direction === -1 && !prefersReduced && (
            <motion.div
              key={`shadow-L-${flip.id}`}
              className="pointer-events-none absolute inset-0 z-20"
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 0 }}
              transition={{ duration: DESKTOP_FLIP_DURATION, ease: FLIP_EASE }}
              style={{
                background: `linear-gradient(270deg, ${castShadowColor} 0%, transparent 65%)`,
              }}
            />
          )}
        </div>

        {/* Base Right Page */}
        <div
          className="relative min-h-0 h-full overflow-y-auto"
          style={{ background: paperBg }}
        >
          {baseRight}
          <div
            className="pointer-events-none absolute top-0 bottom-0 left-0 w-10"
            style={{ background: `linear-gradient(90deg, ${spineShade}, transparent)` }}
          />
          {flip && flip.direction === 1 && !prefersReduced && (
            <motion.div
              key={`shadow-R-${flip.id}`}
              className="pointer-events-none absolute inset-0 z-20"
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 0 }}
              transition={{ duration: DESKTOP_FLIP_DURATION, ease: FLIP_EASE }}
              style={{
                background: `linear-gradient(90deg, ${castShadowColor} 0%, transparent 65%)`,
              }}
            />
          )}
        </div>
      </div>

      {/* Animated 3D Turning Leaf (desktop two-page spread) */}
      {flip && toFaces && (
        prefersReduced ? (
          <motion.div
            key={`d-fade-${flip.id}`}
            className="pointer-events-none absolute inset-0 z-40 grid grid-cols-2"
            style={{ background: paperBg }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: REDUCED_FLIP_DURATION, ease: 'easeOut' }}
            onAnimationComplete={() => finishFlipOnce(flip.id)}
          >
            <div className="border-r overflow-hidden" style={{ borderColor: paperBorder }}>
              {toFaces.left}
            </div>
            <div className="overflow-hidden">{toFaces.right}</div>
          </motion.div>
        ) : (
          <motion.div
            key={`leaf-${flip.id}`}
            className="pointer-events-none absolute top-0 bottom-0 w-1/2 z-40"
            style={{
              left: flip.direction === 1 ? '50%' : '0%',
              transformOrigin: flip.direction === 1 ? 'left center' : 'right center',
              transformStyle: 'preserve-3d',
            }}
            initial={{ rotateY: 0 }}
            animate={{ rotateY: flip.direction === 1 ? -180 : 180 }}
            transition={{ duration: DESKTOP_FLIP_DURATION, ease: FLIP_EASE }}
            onAnimationComplete={() => finishFlipOnce(flip.id)}
          >
            {/* Front Face of turning leaf */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{
                background: paperBg,
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                borderLeft: flip.direction === 1 ? `1px solid ${paperBorder}` : undefined,
                borderRight: flip.direction === -1 ? `1px solid ${paperBorder}` : undefined,
                boxShadow:
                  flip.direction === 1
                    ? `-12px 0 32px ${castShadowColor}`
                    : `12px 0 32px ${castShadowColor}`,
              }}
            >
              {flip.direction === 1 ? fromFaces.right : fromFaces.left}
              <motion.div
                className="pointer-events-none absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.55, 0] }}
                transition={{ duration: DESKTOP_FLIP_DURATION, ease: 'easeInOut' }}
                style={{
                  background:
                    flip.direction === 1
                      ? 'linear-gradient(90deg, rgba(0,0,0,0.18) 0%, rgba(255,255,255,0.22) 48%, rgba(0,0,0,0.08) 100%)'
                      : 'linear-gradient(270deg, rgba(0,0,0,0.18) 0%, rgba(255,255,255,0.22) 48%, rgba(0,0,0,0.08) 100%)',
                }}
              />
            </div>

            {/* Back Face of turning leaf */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{
                background: paperBg,
                transform: 'rotateY(180deg)',
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                borderRight: flip.direction === 1 ? `1px solid ${paperBorder}` : undefined,
                borderLeft: flip.direction === -1 ? `1px solid ${paperBorder}` : undefined,
                boxShadow:
                  flip.direction === 1
                    ? `10px 0 28px ${castShadowColor}`
                    : `-10px 0 28px ${castShadowColor}`,
              }}
            >
              {flip.direction === 1 ? toFaces.left : toFaces.right}
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-10"
                style={{
                  right: flip.direction === 1 ? 0 : undefined,
                  left: flip.direction === -1 ? 0 : undefined,
                  background:
                    flip.direction === 1
                      ? `linear-gradient(270deg, ${spineShade}, transparent)`
                      : `linear-gradient(90deg, ${spineShade}, transparent)`,
                }}
              />
            </div>
          </motion.div>
        )
      )}
    </div>
  );
};
