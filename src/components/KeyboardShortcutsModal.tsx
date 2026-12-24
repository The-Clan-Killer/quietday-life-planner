import React, { useMemo } from 'react';
import { NAV_TABS } from '../types/softhour';
import { getSearchShortcutSpec, getViewShortcutKey } from '../utils/helpers';
import { AnimatedModal } from './MotionPrimitives';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  label: string;
  keys: string[];
  separator?: '/' | '+';
}

const KeyCap: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd
    className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md border font-mono text-[11px] font-semibold leading-none whitespace-nowrap shrink-0 select-none"
    style={{
      background: 'var(--surface-2)',
      borderColor: 'var(--border)',
      color: 'var(--text)',
    }}
  >
    {children}
  </kbd>
);

const ShortcutGroup: React.FC<{
  title: string;
  rows: ShortcutRow[];
}> = ({ title, rows }) => (
  <section className="flex flex-col">
    <h3
      className="text-xs font-bold tracking-tight pb-2 border-b"
      style={{ color: 'var(--muted)', borderColor: 'var(--border)' }}
    >
      {title}
    </h3>
    <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
      {rows.map((row) => (
        <div
          key={`${title}-${row.label}`}
          className="flex items-center justify-between gap-3 py-2 text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          <span style={{ color: 'var(--text)' }}>{row.label}</span>
          <span className="inline-flex items-center gap-1 shrink-0 select-none">
            {row.keys.map((k, idx) => (
              <React.Fragment key={`${row.label}-${k}-${idx}`}>
                {idx > 0 && row.separator && (
                  <span
                    className="text-[11px] font-medium px-0.5"
                    style={{ color: 'var(--muted)' }}
                  >
                    {row.separator}
                  </span>
                )}
                <KeyCap>{k}</KeyCap>
              </React.Fragment>
            ))}
          </span>
        </div>
      ))}
    </div>
  </section>
);

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  open,
  onClose,
}) => {
  const searchShortcut = useMemo(() => getSearchShortcutSpec(), []);

  const searchAndHelpRows: ShortcutRow[] = useMemo(
    () => [
      {
        label: 'Open or close Quick Search',
        keys: searchShortcut.isApple ? ['⌘', 'K'] : ['Ctrl', 'K'],
        separator: '+',
      },
      {
        label: 'Open or close Keyboard Shortcuts',
        keys: ['?'],
      },
    ],
    [searchShortcut.isApple]
  );

  const modalRows: ShortcutRow[] = useMemo(
    () => [
      { label: 'Move through Quick Search results', keys: ['↑', '↓'], separator: '/' },
      { label: 'Open selected result', keys: ['Enter'] },
      { label: 'Close modal, menu, or expanded view', keys: ['Esc'] },
    ],
    []
  );

  const readerRows: ShortcutRow[] = useMemo(
    () => [
      { label: 'Turn to previous or next page', keys: ['←', '→'], separator: '/' },
      { label: 'Zoom PDF page in or out', keys: ['+', '−'], separator: '/' },
      { label: 'Close thumbnails or exit reader', keys: ['Esc'] },
    ],
    []
  );

  const viewRows: ShortcutRow[] = useMemo(
    () =>
      NAV_TABS.map((tab, idx) => ({
        label: tab.label,
        keys: [getViewShortcutKey(idx)],
      })),
    []
  );

  return (
    <AnimatedModal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      subtitle="Single-key shortcuts pause automatically while typing or inside modals."
      maxWidthClass="max-w-2xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex flex-col gap-5">
          <ShortcutGroup title="Search & Help" rows={searchAndHelpRows} />
          <ShortcutGroup title="Quick Search & Modals" rows={modalRows} />
          <ShortcutGroup title="Book & PDF Readers" rows={readerRows} />
        </div>
        <div>
          <ShortcutGroup title="View Navigation" rows={viewRows} />
        </div>
      </div>
    </AnimatedModal>
  );
};
