import React from 'react';
import { Type } from 'lucide-react';
import { JOURNAL_FONTS, type JournalFontDef, type JournalFontId } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';

export function getJournalFontDef(id?: JournalFontId): JournalFontDef {
  return JOURNAL_FONTS.find((f) => f.id === id) || JOURNAL_FONTS[0];
}

interface JournalFontSelectProps {
  variant?: 'surface' | 'reader';
  compactMobile?: boolean;
}

export const JournalFontSelect: React.FC<JournalFontSelectProps> = ({
  variant = 'surface',
  compactMobile = false,
}) => {
  const { state, setJournalFont } = useSoftHour();
  const active = getJournalFontDef(state.journalFont);
  const isReader = variant === 'reader';

  return (
    <label
      className={`relative inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap ${
        compactMobile ? 'h-9 w-9 sm:w-auto sm:px-2.5' : 'px-2.5 py-1.5'
      } ${isReader ? 'border-white/20 bg-white/12 text-white' : ''}`}
      style={
        isReader
          ? undefined
          : {
              borderColor: 'var(--border)',
              background: compactMobile ? 'var(--card)' : 'var(--surface-2)',
              color: 'var(--text)',
            }
      }
      title={`Journal font: ${active.label}`}
      aria-label={`Journal font: ${active.label}`}
    >
      <Type className="h-3.5 w-3.5 shrink-0 opacity-80 pointer-events-none" />
      <select
        value={active.id}
        onChange={(e) => setJournalFont(e.target.value as JournalFontId)}
        aria-label="Journal font"
        className={`bg-transparent outline-none cursor-pointer text-xs font-semibold ${
          compactMobile
            ? 'absolute inset-0 h-full w-full opacity-0 sm:static sm:h-auto sm:w-auto sm:opacity-100 sm:pr-1'
            : 'pr-1'
        }`}
        style={{
          fontFamily: active.family,
          color: isReader ? '#ffffff' : 'var(--text)',
        }}
      >
        {JOURNAL_FONTS.map((f) => (
          <option
            key={f.id}
            value={f.id}
            style={{
              fontFamily: f.family,
              color: '#16181d',
              background: '#ffffff',
            }}
          >
            {f.label}
            {f.note ? ` · ${f.note}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
};
