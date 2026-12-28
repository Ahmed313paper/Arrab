import React from 'react';

interface BlueprintCirclesProps {
  className?: string;
}

/**
 * Architectural concentric circles, crosshairs, and pixel-dissolve SVG accent
 * directly inspired by the attached ARRAB / عَرّاب MIRVA blueprint graphics.
 */
export const BlueprintCircles: React.FC<BlueprintCirclesProps> = ({ className = '' }) => {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 220"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
    >
      <g className="svg-group-transform" stroke="currentColor" strokeWidth="1" opacity="0.22">
        <circle cx="210" cy="110" r="96" />
        <circle cx="210" cy="110" r="76" />
        <circle cx="210" cy="110" r="56" />
        <circle cx="210" cy="110" r="36" strokeDasharray="3 4" />
        <line x1="0" y1="110" x2="420" y2="110" />
        <line x1="210" y1="0" x2="210" y2="220" />
        <line x1="90" y1="0" x2="330" y2="220" opacity="0.45" />
        <line x1="330" y1="0" x2="90" y2="220" opacity="0.45" />
        {/* Measurement ticks */}
        {Array.from({ length: 13 }).map((_, idx) => {
          const x = 114 + idx * 16;
          return <line key={`tx-${idx}`} x1={x} y1="106" x2={x} y2="114" opacity="0.65" />;
        })}
        {Array.from({ length: 9 }).map((_, idx) => {
          const y = 46 + idx * 16;
          return <line key={`ty-${idx}`} x1="206" y1={y} x2="214" y2={y} opacity="0.65" />;
        })}
      </g>
      {/* Subtle target reticle */}
      <g stroke="currentColor" strokeWidth="1" opacity="0.28">
        <circle cx="56" cy="48" r="14" />
        <circle cx="56" cy="48" r="6" />
        <line x1="36" y1="48" x2="76" y2="48" />
        <line x1="56" y1="28" x2="56" y2="68" />
      </g>
      {/* Signature MIRVA pixel-dissolve micro squares */}
      <g fill="currentColor" opacity="0.32">
        <rect x="352" y="152" width="6" height="6" />
        <rect x="362" y="142" width="6" height="6" />
        <rect x="372" y="154" width="5" height="5" />
        <rect x="360" y="164" width="5" height="5" />
        <rect x="380" y="140" width="4" height="4" />
        <rect x="342" y="166" width="4" height="4" />
      </g>
    </svg>
  );
};
