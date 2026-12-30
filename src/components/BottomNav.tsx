import React from 'react';
import { BookOpenText, Library, GraduationCap, BookA, ClipboardCheck } from 'lucide-react';
import type { LangMode, RootTab } from '../types/arrab';
import { useStrings } from '../lib/i18n';
import { SIXTH_TAB_LABEL } from './SixthScientificView';

interface BottomNavProps {
  activeTab: RootTab;
  lang: LangMode;
  hidden?: boolean;
  showSixthPortal?: boolean;
  onSelect: (tab: RootTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  lang,
  hidden = false,
  showSixthPortal = true,
  onSelect,
}) => {
  const s = useStrings(lang);

  if (hidden) return null;

  const baseItems: Array<{ id: RootTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: s.nav.home, icon: BookOpenText },
    { id: 'library', label: s.nav.library, icon: Library },
    { id: 'grammar', label: s.nav.grammar, icon: GraduationCap },
    { id: 'lexicon', label: s.nav.lexicon, icon: BookA },
  ];
  const items = showSixthPortal
    ? [
        ...baseItems,
        { id: 'sixth' as RootTab, label: lang === 'ar' ? SIXTH_TAB_LABEL : s.nav.sixth, icon: ClipboardCheck },
      ]
    : baseItems;

  return (
    <nav
      aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Primary Navigation'}
      className="fixed bottom-0 inset-x-0 z-40 border-t md:hidden"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className={showSixthPortal ? 'grid grid-cols-5' : 'grid grid-cols-4'}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-0.5 py-2 text-[11px] font-medium transition-opacity"
              style={{
                color: active ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              <span
                className="flex h-7 w-10 items-center justify-center rounded-lg transition-opacity"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                }}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="truncate whitespace-nowrap leading-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
