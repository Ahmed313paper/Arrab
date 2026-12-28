import React from 'react';
import type { DependencyLink, GrammarEntry, LangMode } from '../types/arrab';
import { VISUAL_ROLE_META, resolveVisualRole } from '../lib/constants';

interface SentenceTreeProps {
  entry: GrammarEntry;
  links: DependencyLink[];
  selectedWordIndex: number;
  lang: LangMode;
  onSelectWord: (index: number) => void;
}

/**
 * Clean RTL scrollable Visual Sentence Tree (شجرة الجملة) using SVG arcs + tappable word nodes.
 */
export const SentenceTree: React.FC<SentenceTreeProps> = ({
  entry,
  links,
  selectedWordIndex,
  lang,
  onSelectWord,
}) => {
  const words = entry.words;
  if (words.length === 0) return null;

  const nodeWidth = 112;
  const nodeGap = 18;
  const padX = 24;
  const totalWidth = Math.max(320, padX * 2 + words.length * nodeWidth + (words.length - 1) * nodeGap);
  const arcBaseY = 86;
  const nodeY = 96;
  const svgHeight = 166;

  // RTL x-coordinate: index 0 is rightmost
  const getCenterX = (idx: number) =>
    totalWidth - padX - idx * (nodeWidth + nodeGap) - nodeWidth / 2;

  return (
    <div
      className="rounded-xl border p-3.5 space-y-2"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-xs font-bold" style={{ color: 'var(--accent-text)' }}>
          {lang === 'ar' ? 'شجرة الجملة (العلاقات النحوية)' : 'Sentence Dependency Tree'}
        </span>
        <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {lang === 'ar' ? 'انقر أي عقدة لعرض بطاقتها' : 'Tap any node to inspect'}
        </span>
      </div>

      <div className="w-full overflow-x-auto no-scrollbar pb-1" dir="ltr">
        <svg
          width={totalWidth}
          height={svgHeight}
          viewBox={`0 0 ${totalWidth} ${svgHeight}`}
          className="block mx-auto"
          role="img"
          aria-label={lang === 'ar' ? 'شجرة العلاقات النحوية للجملة' : 'Grammatical dependency tree'}
        >
          <defs>
            <marker
              id="arrab-arrow"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-text)" />
            </marker>
          </defs>

          {/* Curved dependency arcs */}
          {links.map((link, i) => {
            if (link.fromIndex < 0 || link.toIndex < 0 || link.fromIndex >= words.length || link.toIndex >= words.length) {
              return null;
            }
            const x1 = getCenterX(link.fromIndex);
            const x2 = getCenterX(link.toIndex);
            const dist = Math.abs(link.toIndex - link.fromIndex);
            const arcHeight = Math.min(72, 24 + dist * 16);
            const midX = (x1 + x2) / 2;
            const ctrlY = arcBaseY - arcHeight;
            const labelY = Math.max(14, arcBaseY - arcHeight * 0.56);

            return (
              <g key={`${link.fromIndex}-${link.toIndex}-${i}`}>
                <path
                  d={`M ${x1} ${arcBaseY} Q ${midX} ${ctrlY} ${x2} ${arcBaseY}`}
                  fill="none"
                  stroke="var(--accent-text)"
                  strokeWidth="1.75"
                  strokeOpacity="0.72"
                  markerEnd="url(#arrab-arrow)"
                />
                <rect
                  x={midX - 34}
                  y={labelY - 11}
                  width="68"
                  height="18"
                  rx="6"
                  fill="var(--surface)"
                  stroke="var(--brand-soft-border)"
                  strokeWidth="1"
                />
                <text
                  x={midX}
                  y={labelY + 2}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="600"
                  fill="var(--accent-text)"
                  style={{ fontFamily: 'var(--font-ui)' }}
                >
                  {link.label}
                </text>
              </g>
            );
          })}

          {/* Tappable word nodes */}
          {words.map((w, idx) => {
            const cx = getCenterX(idx);
            const x = cx - nodeWidth / 2;
            const roleMeta = VISUAL_ROLE_META[resolveVisualRole(w)];
            const selected = idx === selectedWordIndex;

            return (
              <g
                key={w.id}
                onClick={() => onSelectWord(idx)}
                style={{ cursor: 'pointer' }}
                role="button"
                tabIndex={0}
                aria-label={`${w.surface} - ${w.shortTag}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectWord(idx);
                  }
                }}
              >
                <rect
                  x={x}
                  y={nodeY}
                  width={nodeWidth}
                  height={56}
                  rx="12"
                  fill={selected ? 'var(--brand-soft)' : 'var(--bg)'}
                  stroke={selected ? 'var(--accent-text)' : 'var(--border-strong)'}
                  strokeWidth={selected ? '2' : '1.25'}
                />
                <rect
                  x={x + 12}
                  y={nodeY + 51}
                  width={nodeWidth - 24}
                  height="3.5"
                  rx="2"
                  fill={roleMeta.colorVar}
                />
                <text
                  x={cx}
                  y={nodeY + 27}
                  textAnchor="middle"
                  fontSize="17"
                  fill={selected ? 'var(--accent-text)' : 'var(--ink)'}
                  style={{ fontFamily: 'var(--font-reading)' }}
                >
                  {w.surface}
                </text>
                <text
                  x={cx}
                  y={nodeY + 44}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--ink-secondary)"
                  style={{ fontFamily: 'var(--font-ui)' }}
                >
                  {w.shortTag.length > 16 ? `${w.shortTag.slice(0, 15)}…` : w.shortTag}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
