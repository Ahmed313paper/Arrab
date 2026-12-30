export const APP_VERSION = '2.6.1';
export const APP_PHASE_AR = 'المرحلة الثانية';
export const APP_PHASE_EN = 'Phase 2';
export const ANDROID_PACKAGE_ID = 'com.mirva.arrab';
export const BRAND_EN = 'MIRVA';
export const BRAND_AR = 'ميرفا';
export const APP_EN = 'ARRAB';
export const APP_AR = 'عَرّاب';
export const ECOSYSTEM_URL = 'https://mirvax.vercel.app';
export const ANDROID_APK_URL =
  'https://github.com/Ahmed313paper/project/releases/download/arrab-v2.6.0/arrab-v2.6.0.apk';
export const RELEASES_API_URL =
  'https://api.github.com/repos/Ahmed313paper/project/releases';
export const UPDATE_CACHE_TTL_MS = 90 * 60 * 1000; // 90 minutes

export const BRAND_ASSETS = {
  mirvaLogoDark: '/assets/aistudio/1798460966276_b4e35a19.jpg',
  arrabIcon: '/assets/aistudio/1798460817366_961481a6.jpg',
  arrabPosterAr: '/assets/aistudio/1798457028033_b34c9ae5.jpg',
  arrabPosterEn: '/assets/aistudio/1798457030983_70fd2738.jpg',
} as const;

export const BUILD_SHA: string =
  typeof __BUILD_SHA__ !== 'undefined' && __BUILD_SHA__ ? __BUILD_SHA__ : 'dev';

export const ROLE_META = {
  nominative: {
    ar: 'مرفوع',
    en: 'Nominative',
    colorVar: 'var(--role-nominative)',
    softVar: 'var(--role-nominative-soft)',
  },
  accusative: {
    ar: 'منصوب',
    en: 'Accusative',
    colorVar: 'var(--role-accusative)',
    softVar: 'var(--role-accusative-soft)',
  },
  genitive: {
    ar: 'مجرور',
    en: 'Genitive',
    colorVar: 'var(--role-genitive)',
    softVar: 'var(--role-genitive-soft)',
  },
  verb_particle: {
    ar: 'فعل / حرف',
    en: 'Verb / Particle',
    colorVar: 'var(--role-verb-particle)',
    softVar: 'var(--role-verb-particle-soft)',
  },
  indeclinable: {
    ar: 'مبني',
    en: 'Indeclinable',
    colorVar: 'var(--role-indeclinable)',
    softVar: 'var(--role-indeclinable-soft)',
  },
} as const;

export type VisualRole =
  | 'nominative'
  | 'accusative'
  | 'genitive'
  | 'verb'
  | 'particle'
  | 'indeclinable';

export const VISUAL_ROLE_META: Record<
  VisualRole,
  { ar: string; en: string; colorVar: string; softVar: string }
> = {
  nominative: {
    ar: 'مرفوع',
    en: 'Nominative',
    colorVar: 'var(--role-nominative)',
    softVar: 'var(--role-nominative-soft)',
  },
  accusative: {
    ar: 'منصوب',
    en: 'Accusative',
    colorVar: 'var(--role-accusative)',
    softVar: 'var(--role-accusative-soft)',
  },
  genitive: {
    ar: 'مجرور',
    en: 'Genitive',
    colorVar: 'var(--role-genitive)',
    softVar: 'var(--role-genitive-soft)',
  },
  verb: {
    ar: 'فعل',
    en: 'Verb',
    colorVar: 'var(--role-verb)',
    softVar: 'var(--role-verb-soft)',
  },
  particle: {
    ar: 'حرف',
    en: 'Particle',
    colorVar: 'var(--role-particle)',
    softVar: 'var(--role-particle-soft)',
  },
  indeclinable: {
    ar: 'مبني',
    en: 'Indeclinable',
    colorVar: 'var(--role-indeclinable)',
    softVar: 'var(--role-indeclinable-soft)',
  },
};

export function resolveVisualRole(word: {
  role: 'nominative' | 'accusative' | 'genitive' | 'verb_particle' | 'indeclinable';
  shortTag?: string;
  lexicon?: { wordClass?: string };
}): VisualRole {
  const wc = word.lexicon?.wordClass;
  const tag = word.shortTag || '';
  if (word.role === 'verb_particle') {
    if (wc === 'verb' || tag.includes('فعل')) return 'verb';
    return 'particle';
  }
  if (
    word.role === 'indeclinable' &&
    (wc === 'particle' || tag.includes('حرف') || tag.includes('لا النافية') || tag.includes('لا الناهية'))
  ) {
    return 'particle';
  }
  return word.role;
}

export function shouldShowReaderSubtitle(
  title: string,
  subtitle: string | undefined
): boolean {
  if (!subtitle) return false;
  const norm = (s: string) =>
    s
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  const a = norm(title);
  const b = norm(subtitle);
  return Boolean(b) && a !== b;
}

export const SOURCE_META = {
  verified_local: {
    ar: 'قاعدة محلية موثّقة',
    en: 'Verified Local',
    tone: 'ok' as const,
  },
  morphology_local: {
    ar: 'تحليل صرفي',
    en: 'Local Morphology',
    tone: 'neutral' as const,
  },
  local_engine: {
    ar: 'تحليل محلي — للتحقّق',
    en: 'Local analysis — verify',
    tone: 'warn' as const,
  },
  neural_hybrid: {
    ar: 'تحليل ذكي محلي — للتحقّق',
    en: 'On-device AI — verify',
    tone: 'brand' as const,
  },
  imported_json: {
    ar: 'مستورد (JSON)',
    en: 'Imported JSON',
    tone: 'brand' as const,
  },
  ai_byok: {
    ar: 'تحليل مساعد — للتحقّق',
    en: 'Assistant — Verify',
    tone: 'warn' as const,
  },
} as const;
