import React from 'react';
import { Type } from 'lucide-react';
import { JOURNAL_FONTS, type JournalFontDef, type JournalFontId } from '../types/softhour';
import { useSoftHour } from '../store/useSoftHour';

export function getJournalFontDef(id?: JournalFontId): JournalFontDef {
  return JOURNAL_FONTS.find((f) => f.id === id) || JOURNAL_FONTS[0];
}

export function getJournalFontStyle(
  pageFont: JournalFontId | undefined,
  defaultFont: JournalFontId | undefined,
  basePx: number,
  lineHeightOverride?: string
): React.CSSProperties {
  const def = getJournalFontDef(pageFont || defaultFont);
  return {
    fontFamily: def.family,
    fontSize: def.scale ? `${Math.round(basePx * def.scale)}px` : undefined,
    lineHeight: lineHeightOverride ?? (def.scale ? '1.68' : undefined),
  };
}

interface JournalFontSelectProps {
  variant?: 'surface' | 'paper' | 'reader';
  compactMobile?: boolean;
  size?: 'sm' | 'xs';
  /** Controlled per-page font override. Omit onChange to control global default. */
  value?: JournalFontId;
  onChange?: (font: JournalFontId | undefined) => void;
  /** When controlled, include an explicit "Default (<name>)" choice that clears override. */
  allowDefaultOption?: boolean;
  ariaLabel?: string;
  title?: string;
  isDarkPaper?: boolean;
}

export const JournalFontSelect: React.FC<JournalFontSelectProps> = ({
  variant = 'surface',
  compactMobile = false,
  size = 'sm',
  value,
  onChange,
  allowDefaultOption = false,
  ariaLabel,
  title,
  isDarkPaper = false,
}) => {
  const { state, setJournalFont } = useSoftHour();
  const isControlled = onChange !== undefined;
  const defaultDef = getJournalFontDef(state.journalFont);
  const effectiveDef = getJournalFontDef(isControlled ? value || state.journalFont : state.journalFont);
  const isUsingDefault = isControlled && allowDefaultOption && !value;
  const isReader = variant === 'reader';
  const isPaper = variant === 'paper';

  const selectValue = isControlled
    ? allowDefaultOption
      ? value || ''
      : effectiveDef.id
    : defaultDef.id;

  const labelText =
    ariaLabel ||
    (isControlled
      ? isUsingDefault
        ? `Page font: Default (${defaultDef.label})`
        : `Page font: ${effectiveDef.label}`
      : `Default journal font: ${defaultDef.label}`);

  const stopEvent = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const sizeClass =
    compactMobile
      ? 'h-9 w-9 sm:w-auto sm:px-2.5 text-xs'
      : size === 'xs'
      ? 'px-2 py-1 text-[11px]'
      : 'px-2.5 py-1.5 text-xs';

  const colorStyle: React.CSSProperties | undefined = isReader
    ? undefined
    : isPaper
    ? {
        borderColor: isDarkPaper ? 'rgba(232,237,245,0.16)' : 'rgba(38,33,27,0.16)',
        background: isDarkPaper ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.55)',
        color: isDarkPaper ? '#e8edf5' : '#26211b',
      }
    : {
        borderColor: 'var(--border)',
        background: compactMobile ? 'var(--card)' : 'var(--surface-2)',
        color: 'var(--text)',
      };

  return (
    <label
      onClick={stopEvent}
      onMouseDown={stopEvent}
      onPointerDown={stopEvent}
      className={`relative inline-flex items-center justify-center gap-1 rounded-lg border font-medium cursor-pointer shrink-0 whitespace-nowrap transition-colors ${sizeClass} ${
        isReader ? 'border-white/20 bg-white/12 text-white hover:bg-white/18' : ''
      }`}
      style={colorStyle}
      title={title || labelText}
      aria-label={labelText}
    >
      <Type className={`${size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} shrink-0 opacity-75 pointer-events-none`} />
      <select
        value={selectValue}
        onClick={stopEvent}
        onChange={(e) => {
          const raw = e.target.value;
          if (isControlled) {
            onChange(raw ? (raw as JournalFontId) : undefined);
          } else if (raw) {
            setJournalFont(raw as JournalFontId);
          }
        }}
        aria-label={ariaLabel || (isControlled ? 'Page font' : 'Default journal font')}
        className={`bg-transparent outline-none cursor-pointer font-semibold max-w-[140px] truncate ${
          size === 'xs' ? 'text-[11px]' : 'text-xs'
        } ${
          compactMobile
            ? 'absolute inset-0 h-full w-full opacity-0 sm:static sm:h-auto sm:w-auto sm:opacity-100 sm:pr-0.5'
            : 'pr-0.5'
        }`}
        style={{
          fontFamily: effectiveDef.family,
          color: isReader
            ? '#ffffff'
            : isPaper
            ? isDarkPaper
              ? '#e8edf5'
              : '#26211b'
            : 'var(--text)',
        }}
      >
        {isControlled && allowDefaultOption && (
          <option
            value=""
            style={{
              fontFamily: defaultDef.family,
              color: '#16181d',
              background: '#ffffff',
            }}
          >
            Default ({defaultDef.label})
          </option>
        )}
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
            {f.note && !isPaper ? ` · ${f.note}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
};
