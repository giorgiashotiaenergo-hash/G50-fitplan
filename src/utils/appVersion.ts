export interface ServerVersionPayload {
  version: string;
  buildId: string;
  builtAt: string;
}

export interface VersionCheckResult {
  ok: boolean;
  hasNewer: boolean;
  currentVersion: string;
  currentBuildId: string;
  currentBuiltAt: string;
  serverVersion: string | null;
  serverBuildId: string | null;
  serverBuiltAt: string | null;
  error?: string;
}

const rawVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.5.0';
export const APP_VERSION_NUMBER = rawVersion.replace(/^v/i, '');
export const APP_VERSION = `v${APP_VERSION_NUMBER}`;
export const APP_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? __APP_BUILD_ID__ : 'dev';
export const APP_BUILD_TIME = typeof __APP_BUILD_TIME__ !== 'undefined' ? __APP_BUILD_TIME__ : '';

const AUTO_RELOAD_GUARD_KEY = 'g50_auto_reloaded_build_v1';

export function formatBuildDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('ka-GE', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export async function fetchServerVersion(): Promise<ServerVersionPayload | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data.version !== 'string' || typeof data.buildId !== 'string') {
      return null;
    }
    return {
      version: data.version.replace(/^v/i, ''),
      buildId: data.buildId,
      builtAt: typeof data.builtAt === 'string' ? data.builtAt : '',
    };
  } catch {
    return null;
  }
}

export async function checkServerVersion(): Promise<VersionCheckResult> {
  const server = await fetchServerVersion();
  if (!server) {
    return {
      ok: false,
      hasNewer: false,
      currentVersion: APP_VERSION,
      currentBuildId: APP_BUILD_ID,
      currentBuiltAt: APP_BUILD_TIME,
      serverVersion: null,
      serverBuildId: null,
      serverBuiltAt: null,
      error: 'სერვერთან კავშირი ვერ შედგა',
    };
  }

  const normalizedServerVersion = `v${server.version}`;
  const hasNewer =
    normalizedServerVersion !== APP_VERSION || server.buildId !== APP_BUILD_ID;

  return {
    ok: true,
    hasNewer,
    currentVersion: APP_VERSION,
    currentBuildId: APP_BUILD_ID,
    currentBuiltAt: APP_BUILD_TIME,
    serverVersion: normalizedServerVersion,
    serverBuildId: server.buildId,
    serverBuiltAt: server.builtAt,
  };
}

export async function clearAppCachesAndServiceWorkers(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            await reg.update();
          } catch {
            // ignore
          }
          try {
            await reg.unregister();
          } catch {
            // ignore
          }
        })
      );
    }
  } catch {
    // ignore
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // ignore
  }
}

export async function forceUpdateAndReload(preserveParams = true): Promise<never> {
  await clearAppCachesAndServiceWorkers();

  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    if (!preserveParams) {
      url.search = '';
    }
    url.searchParams.set('_upd', String(Date.now()));
    window.location.replace(url.toString());
  }

  return new Promise<never>(() => {});
}

let isAutoRefreshing = false;

export async function performAutoRefreshIfOutdated(): Promise<boolean> {
  if (isAutoRefreshing || typeof window === 'undefined') return false;

  const check = await checkServerVersion();
  if (!check.ok || !check.hasNewer || !check.serverBuildId) {
    return false;
  }

  const marker = `${check.serverVersion}:${check.serverBuildId}`;
  try {
    if (window.sessionStorage.getItem(AUTO_RELOAD_GUARD_KEY) === marker) {
      return false;
    }
    window.sessionStorage.setItem(AUTO_RELOAD_GUARD_KEY, marker);
  } catch {
    // proceed even if sessionStorage is unavailable
  }

  isAutoRefreshing = true;
  await forceUpdateAndReload(true);
  return true;
}
