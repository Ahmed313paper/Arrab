import React from 'react';
import { ShieldCheck, Cpu, FileJson, BookMarked, Scale } from 'lucide-react';
import type { LangMode, SourceBadge as SourceBadgeType } from '../types/arrab';
import { SOURCE_META } from '../lib/constants';

interface SourceBadgeProps {
  source: SourceBadgeType;
  lang: LangMode;
}

export const SourceBadge: React.FC<SourceBadgeProps> = ({ source, lang }) => {
  const meta = SOURCE_META[source];
  const label = lang === 'ar' ? meta.ar : meta.en;

  const toneStyle: React.CSSProperties =
    meta.tone === 'ok'
      ? { color: 'var(--ok)', backgroundColor: 'var(--ok-soft)' }
      : meta.tone === 'brand'
      ? { color: 'var(--accent-text)', backgroundColor: 'var(--brand-soft)' }
      : meta.tone === 'warn'
      ? { color: 'var(--warn)', backgroundColor: 'var(--warn-soft)' }
      : { color: 'var(--ink-secondary)', backgroundColor: 'var(--surface-subtle)' };

  const Icon =
    source === 'verified_local'
      ? ShieldCheck
      : source === 'local_engine'
      ? Scale
      : source === 'imported_json'
      ? FileJson
      : source === 'ai_byok'
      ? Cpu
      : BookMarked;

  return (
    <span
      style={toneStyle}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0"
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
