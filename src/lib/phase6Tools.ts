import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type {
  DependencyLink,
  GrammarEntry,
  GrammarRole,
  LangMode,
  QuizSessionStats,
} from '../types/arrab';
import { isNativePlatform } from './nativeBridge';
import { resolveVisualRole, type VisualRole } from './constants';

/**
 * Returns structured dependencies for any GrammarEntry, falling back gracefully
 * to lightweight role-based inference for stored Quran/Poetry entries.
 */
export function getEntryDependencies(entry: GrammarEntry): DependencyLink[] {
  if (entry.dependencies && entry.dependencies.length > 0) {
    return entry.dependencies;
  }
  const links: DependencyLink[] = [];
  let lastVerb = -1;
  let lastMubtada = -1;
  let lastPrep = -1;

  for (let i = 0; i < entry.words.length; i++) {
    const w = entry.words[i];
    const tag = w.shortTag;
    if (tag.includes('حرف جر')) {
      lastPrep = i;
      continue;
    }
    if (w.lexicon.wordClass === 'verb' || tag.includes('فعل')) {
      if (lastMubtada !== -1 && lastVerb === -1) {
        links.push({ fromIndex: lastMubtada, toIndex: i, label: 'خبر جملة', role: w.role });
      }
      lastVerb = i;
      continue;
    }
    if (tag.includes('مبتدأ')) {
      lastMubtada = i;
      continue;
    }
    if (tag.includes('فاعل') && lastVerb !== -1) {
      links.push({ fromIndex: lastVerb, toIndex: i, label: 'فاعل', role: w.role });
    } else if (tag.includes('مفعول') && lastVerb !== -1) {
      links.push({ fromIndex: lastVerb, toIndex: i, label: 'مفعول به', role: w.role });
    } else if (tag.includes('اسم مجرور') && lastPrep !== -1) {
      links.push({ fromIndex: lastPrep, toIndex: i, label: 'اسم مجرور', role: w.role });
      lastPrep = -1;
    } else if (tag.includes('خبر') && lastMubtada !== -1) {
      links.push({ fromIndex: lastMubtada, toIndex: i, label: 'خبر', role: w.role });
    } else if (tag.includes('مضاف إليه') && i > 0) {
      links.push({ fromIndex: i - 1, toIndex: i, label: 'مضاف إليه', role: w.role });
    } else if ((tag.includes('نعت') || tag.includes('صفة')) && i > 0) {
      links.push({ fromIndex: i - 1, toIndex: i, label: 'نعت', role: w.role });
    } else if (tag.includes('توكيد') && i > 0) {
      links.push({ fromIndex: i - 1, toIndex: i, label: 'توكيد', role: w.role });
    }
  }
  return links;
}

/**
 * Applies estimated grammatical case/mood endings to local-engine prose entries ONLY.
 * NEVER mutates verbatim stored Quran or Poetry entries.
 */
export function applyAutoTashkeelEndings(entry: GrammarEntry): string {
  if (entry.kind === 'quran' || entry.source !== 'local_engine') {
    return entry.vocalizedText;
  }

  return entry.words
    .map((w) => {
      const raw = w.surface.trim();
      if (!raw) return raw;
      // Preserve words that already carry an explicit ending haraka/tanween/sukun
      if (/[\u064B-\u0650\u0652]$/.test(raw)) return raw;
      // Skip indeclinable particles/prepositions and long-vowel endings (ا / ى / و / ي)
      if (w.role === 'indeclinable' || /[اىوي]$/.test(raw)) return raw;

      const summary = w.examSummary;
      const isIndefNoun =
        w.lexicon.wordClass === 'noun' &&
        !raw.startsWith('ال') &&
        !summary.includes('مضاف') &&
        !summary.includes('ممنوع من الصرف') &&
        !summary.includes('مثنى') &&
        !summary.includes('جمع مذكر');

      if (w.lexicon.wordClass === 'verb') {
        if (summary.includes('مجزوم') && summary.includes('السكون')) return `${raw}\u0652`;
        if (summary.includes('منصوب') && summary.includes('الفتحة')) return `${raw}\u064E`;
        if (summary.includes('مرفوع') && summary.includes('الضمة')) return `${raw}\u064F`;
        if (summary.includes('مبني على الفتح')) return `${raw}\u064E`;
        if (summary.includes('مبني على السكون')) return `${raw}\u0652`;
        return raw;
      }

      if (w.role === 'nominative') {
        if (summary.includes('الواو') || summary.includes('الألف') || summary.includes('المقدّرة')) {
          return raw;
        }
        return `${raw}${isIndefNoun ? '\u064C' : '\u064F'}`;
      }
      if (w.role === 'accusative') {
        if (summary.includes('الياء') || summary.includes('الألف') || summary.includes('المقدّرة')) {
          return raw;
        }
        if (summary.includes('الكسرة نيابة')) return `${raw}${isIndefNoun ? '\u064D' : '\u0650'}`;
        return `${raw}${isIndefNoun ? '\u064B' : '\u064E'}`;
      }
      if (w.role === 'genitive') {
        if (summary.includes('الياء') || summary.includes('المقدّرة')) return raw;
        if (summary.includes('الفتحة نيابة')) return `${raw}\u064E`;
        return `${raw}${isIndefNoun ? '\u064D' : '\u0650'}`;
      }
      return raw;
    })
    .join(' ');
}

export interface WeakSpotItem {
  role: GrammarRole;
  missedCount: number;
}

/**
 * Aggregates local quiz weak spots by grammatical role from persisted quizStats.
 * Returns [] when the user has not completed any quiz yet (zero clutter on fresh install).
 */
export function computeQuizWeakSpots(
  statsList: QuizSessionStats[],
  entries: GrammarEntry[]
): WeakSpotItem[] {
  const totalAnswered = statsList.reduce((acc, s) => acc + s.answered, 0);
  if (totalAnswered === 0) return [];

  const wordRoleMap = new Map<string, GrammarRole>();
  for (const e of entries) {
    for (const w of e.words) {
      wordRoleMap.set(w.id, w.role);
    }
  }

  const roleMisses = new Map<GrammarRole, number>();
  for (const st of statsList) {
    for (const wid of st.missedWordIds) {
      const role = wordRoleMap.get(wid);
      if (role) {
        roleMisses.set(role, (roleMisses.get(role) || 0) + 1);
      }
    }
  }

  return Array.from(roleMisses.entries())
    .map(([role, missedCount]) => ({ role, missedCount }))
    .sort((a, b) => b.missedCount - a.missedCount);
}

const ROLE_COLORS_LIGHT: Record<VisualRole, string> = {
  nominative: '#0369A1',
  accusative: '#B45309',
  genitive: '#047857',
  verb: '#9D174D',
  particle: '#7C3AED',
  indeclinable: '#475569',
};

const ROLE_COLORS_DARK: Record<VisualRole, string> = {
  nominative: '#38BDF8',
  accusative: '#FBBF24',
  genitive: '#34D399',
  verb: '#F472B6',
  particle: '#A78BFA',
  indeclinable: '#94A3B8',
};

/**
 * Renders a crisp 2x DPR shareable PNG card of the active i'rab entry onto HTML5 Canvas
 * and shares/downloads it offline (zero API keys, zero network calls).
 */
export async function exportIrabCardPng(
  entry: GrammarEntry,
  resolvedTheme: 'light' | 'dark' | 'oled',
  lang: LangMode
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const isDark = resolvedTheme === 'dark' || resolvedTheme === 'oled';
    const bg = resolvedTheme === 'oled' ? '#000000' : isDark ? '#0E0A0D' : '#FAF8F9';
    const cardBg = isDark ? '#171116' : '#FFFFFF';
    const border = isDark ? '#2B1F27' : '#E8DFE3';
    const ink = isDark ? '#F7F2F5' : '#1A1015';
    const secondary = isDark ? '#BCA9B3' : '#5B4450';
    const accent = isDark ? '#F472B6' : '#9D174D';
    const roleColors = isDark ? ROLE_COLORS_DARK : ROLE_COLORS_LIGHT;

    const width = 960;
    const height = 560;
    const dpr = 2;

    const canvas = document.createElement('canvas');
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, error: 'Canvas unavailable' };

    ctx.scale(dpr, dpr);
    ctx.direction = 'rtl';

    // Outer background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Inner card
    ctx.fillStyle = cardBg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(36, 36, width - 72, height - 72, 24);
    ctx.fill();
    ctx.stroke();

    // Branded top header bar
    ctx.fillStyle = '#9D174D';
    ctx.beginPath();
    ctx.roundRect(68, 66, 170, 38, 10);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('عَرّاب · ARRAB', 68 + 85, 91);

    // Title
    ctx.fillStyle = secondary;
    ctx.font = '600 18px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'right';
    const titleText = entry.title.length > 52 ? `${entry.title.slice(0, 50)}…` : entry.title;
    ctx.fillText(titleText, width - 68, 91);

    // Words with colored role underlines (RTL layout, wrapping cleanly)
    ctx.font = '40px "Amiri", "Noto Naskh Arabic", serif';
    ctx.textAlign = 'right';
    let x = width - 80;
    let y = 215;
    const maxLineLeft = 80;

    for (const w of entry.words.slice(0, 22)) {
      const m = ctx.measureText(w.surface);
      const wordW = m.width + 18;
      if (x - wordW < maxLineLeft) {
        x = width - 80;
        y += 74;
        if (y > 375) break;
      }
      ctx.fillStyle = ink;
      ctx.fillText(w.surface, x, y);

      ctx.fillStyle = roleColors[resolveVisualRole(w)];
      ctx.fillRect(x - m.width, y + 12, m.width, 5);

      x -= wordW + 14;
    }

    // Sentence summary line if available
    const summaryLine = entry.sentences[0]?.iRab;
    if (summaryLine) {
      ctx.fillStyle = secondary;
      ctx.font = '500 17px "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = 'right';
      const clipped = summaryLine.length > 82 ? `${summaryLine.slice(0, 80)}…` : summaryLine;
      ctx.fillText(clipped, width - 68, height - 118);
    }

    // Legend strip at bottom
    const legendItems: Array<[VisualRole, string]> = [
      ['nominative', lang === 'ar' ? 'مرفوع' : 'Nom'],
      ['accusative', lang === 'ar' ? 'منصوب' : 'Acc'],
      ['genitive', lang === 'ar' ? 'مجرور' : 'Gen'],
      ['verb', lang === 'ar' ? 'فعل' : 'Verb'],
      ['particle', lang === 'ar' ? 'حرف' : 'Part'],
      ['indeclinable', lang === 'ar' ? 'مبني' : 'Indec'],
    ];

    let lx = width - 68;
    ctx.font = '600 15px "IBM Plex Sans Arabic", sans-serif';
    for (const [role, label] of legendItems) {
      ctx.fillStyle = roleColors[role];
      ctx.fillRect(lx - 14, height - 78, 14, 6);
      ctx.fillStyle = secondary;
      ctx.textAlign = 'right';
      ctx.fillText(label, lx - 22, height - 70);
      lx -= ctx.measureText(label).width + 52;
    }

    // MIRVA subtle watermark on far left
    ctx.fillStyle = accent;
    ctx.font = '600 14px "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MIRVA · ميرفا', 68, height - 70);

    const dataUrl = canvas.toDataURL('image/png');
    const filename = `arrab-irab-${Date.now().toString(36)}.png`;

    if (isNativePlatform()) {
      const base64 = dataUrl.split(',')[1];
      const saved = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: Directory.Cache,
      });
      await Share.share({
        title: entry.title,
        url: saved.uri,
        dialogTitle: lang === 'ar' ? 'مشاركة بطاقة الإعراب' : 'Share I’rab Card',
      });
      return { ok: true };
    }

    // Web download fallback
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
