import { RELEASES_API_URL, APP_VERSION } from './constants';

export const UPDATE_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours

export interface AvailableUpdateInfo {
  version: string;
  tagName: string;
  downloadUrl: string | null;
  releaseUrl: string | null;
  releaseNotes: string | null;
  checkedAt: number;
}

export interface UpdateCheckResult {
  checkedAt: number;
  currentVersion: string;
  latestVersion: string | null;
  tagName?: string | null;
  releaseUrl: string | null;
  downloadUrl?: string | null;
  releaseNotes?: string | null;
  hasUpdate: boolean;
  error?: string;
}

function extractVersion(tag: string): string | null {
  const match = tag.trim().match(/^arrab-v?(\d+\.\d+\.\d+)/i);
  return match ? match[1] : null;
}

export function compareSemver(a: string, b: string): number {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(Number);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isUpdateNewer(candidateVersion: string, currentVersion: string): boolean {
  return compareSemver(candidateVersion, currentVersion) > 0;
}

export async function checkForUpdates(_force = false): Promise<UpdateCheckResult> {
  try {
    const res = await fetch(RELEASES_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) {
      return {
        checkedAt: Date.now(),
        currentVersion: APP_VERSION,
        latestVersion: null,
        releaseUrl: null,
        downloadUrl: null,
        releaseNotes: null,
        hasUpdate: false,
        error: `HTTP_${res.status}`,
      };
    }
    const releases = (await res.json()) as Array<{
      tag_name?: string;
      name?: string;
      body?: string;
      html_url?: string;
      draft?: boolean;
      prerelease?: boolean;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    }>;

    // Filter strictly to published Arrab releases (ignore other apps in Ahmed313paper/project)
    const match = releases.find(
      (r) =>
        !r.draft &&
        !r.prerelease &&
        Boolean(r.tag_name) &&
        /^arrab-v\d+\.\d+\.\d+/i.test(r.tag_name!.trim())
    );

    if (!match || !match.tag_name) {
      return {
        checkedAt: Date.now(),
        currentVersion: APP_VERSION,
        latestVersion: null,
        tagName: null,
        releaseUrl: null,
        downloadUrl: null,
        releaseNotes: null,
        hasUpdate: false,
      };
    }

    const latestVersion = extractVersion(match.tag_name);
    const hasUpdate = latestVersion ? isUpdateNewer(latestVersion, APP_VERSION) : false;
    const assets = Array.isArray(match.assets) ? match.assets : [];
    const arrabApk =
      assets.find((a) => /arrab/i.test(a.name || '') && /\.apk$/i.test(a.name || '')) ||
      assets.find((a) => /\.apk$/i.test(a.name || ''));

    return {
      checkedAt: Date.now(),
      currentVersion: APP_VERSION,
      latestVersion,
      tagName: match.tag_name,
      releaseUrl: match.html_url || null,
      downloadUrl: arrabApk?.browser_download_url || null,
      releaseNotes: match.body ? match.body.trim().slice(0, 600) : null,
      hasUpdate,
    };
  } catch (err) {
    return {
      checkedAt: Date.now(),
      currentVersion: APP_VERSION,
      latestVersion: null,
      releaseUrl: null,
      downloadUrl: null,
      releaseNotes: null,
      hasUpdate: false,
      error: err instanceof Error ? err.message : 'NETWORK_ERROR',
    };
  }
}
