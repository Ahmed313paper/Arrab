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
      className="fixed bottom-0 inset-x-0 z-40 border-t md:hidden overflow-visible"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
        paddingBottom: 'max(env(safe-area-inset-bottom), 1.15rem)',
      }}
    >
      <div className={showSixthPortal ? 'grid grid-cols-5 overflow-visible' : 'grid grid-cols-4 overflow-visible'}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 px-0.5 pt-2.5 pb-1 text-[12px] font-medium transition-opacity overflow-visible"
              style={{
                color: active ? 'var(--accent-text)' : 'var(--ink-secondary)',
              }}
            >
              <span
                className="flex items-center justify-center rounded-xl px-3.5 py-1.5 transition-opacity"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                }}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap leading-[1.55] pb-0.5 overflow-visible">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
