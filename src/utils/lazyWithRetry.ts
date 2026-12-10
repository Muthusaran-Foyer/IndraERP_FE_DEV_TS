import { lazy, ComponentType } from 'react';

const CHUNK_RELOAD_STORAGE_KEY = 'indra-chunk-load-reloaded-at';
const CHUNK_RELOAD_COOLDOWN_MS = 15000;

function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; message?: string };
  return (
    err.name === 'ChunkLoadError' ||
    (typeof err.message === 'string' &&
      (/loading chunk .* failed/i.test(err.message) ||
        /failed to fetch dynamically imported module/i.test(err.message)))
  );
}

/**
 * Wraps React.lazy with transient chunk retries and a single guarded reload
 * when a browser tab holds an outdated webpack chunk manifest.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2,
  retryDelayMs = 500
) {
  return lazy(async () => {
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const mod = await factory();
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
        }
        return mod;
      } catch (error) {
        lastError = error;
        if (!isChunkLoadError(error) || attempt === retries) {
          break;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelayMs * (attempt + 1))
        );
      }
    }

    if (typeof window !== 'undefined' && isChunkLoadError(lastError)) {
      const lastReload = Number(
        window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0'
      );
      const now = Date.now();
      if (!lastReload || now - lastReload > CHUNK_RELOAD_COOLDOWN_MS) {
        window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
    }

    throw lastError;
  });
}

