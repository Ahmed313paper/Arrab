import { RELEASES_API_URL, UPDATE_CACHE_TTL_MS, APP_VERSION } from './constants';

export interface UpdateCheckResult {
  checkedAt: number;
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string | null;
  hasUpdate: boolean;
  error?: string;
}

const CACHE_KEY = 'arrab-update-cache-v1';

function extractVersion(tag: string): string | null {
  const match = tag.match(/^(?:arrab-)?v?(\d+\.\d+\.\d+)/i);
  return match ? match[1] : null;
}

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function checkForUpdates(force = false): Promise<UpdateCheckResult> {
  if (!force) {
    try {
      const cachedRaw = localStorage.getItem(CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as UpdateCheckResult;
        if (Date.now() - cached.checkedAt < UPDATE_CACHE_TTL_MS) {
          return cached;
        }
      }
    } catch {
      // Ignore cache error
    }
  }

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
        hasUpdate: false,
        error: `HTTP_${res.status}`,
      };
    }
    const releases = (await res.json()) as Array<{
      tag_name?: string;
      html_url?: string;
      draft?: boolean;
      prerelease?: boolean;
    }>;
    const match = releases.find(
      (r) => !r.draft && !r.prerelease && r.tag_name && /^(arrab-)?v\d+\.\d+\.\d+/i.test(r.tag_name)
    );
    const latestVersion = match?.tag_name ? extractVersion(match.tag_name) : null;
    const hasUpdate = latestVersion ? compareSemver(latestVersion, APP_VERSION) > 0 : false;
    const result: UpdateCheckResult = {
      checkedAt: Date.now(),
      currentVersion: APP_VERSION,
      latestVersion,
      releaseUrl: match?.html_url || null,
      hasUpdate,
    };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(result));
    } catch {
      // Ignore storage quota
    }
    return result;
  } catch (err) {
    return {
      checkedAt: Date.now(),
      currentVersion: APP_VERSION,
      latestVersion: null,
      releaseUrl: null,
      hasUpdate: false,
      error: err instanceof Error ? err.message : 'NETWORK_ERROR',
    };
  }
}
