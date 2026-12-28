export const APP_VERSION = '1.2.0';
export const ANDROID_PACKAGE_ID = 'com.mirva.arrab';
export const BRAND_EN = 'MIRVA';
export const BRAND_AR = 'ميرفا';
export const APP_EN = 'ARRAB';
export const APP_AR = 'عَرّاب';
export const ECOSYSTEM_URL = 'https://mirvax.vercel.app';
export const ANDROID_APK_URL =
  'https://github.com/mirva-apps/arrab/releases/latest';
export const RELEASES_API_URL =
  'https://api.github.com/repos/mirva-apps/arrab/releases?per_page=10';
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
