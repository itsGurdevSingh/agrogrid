/**
 * Legacy routes that now redirect to the Today page ('/').
 * Pure module: no React or browser dependencies.
 * Relative imports only, so next.config.ts can use it.
 */
export const LEGACY_ROUTES = ['/my-feeders', '/fairness'] as const;

/**
 * Returns '/' when the path (ignoring query string, hash and a trailing
 * slash) is a legacy route, otherwise null.
 */
export function resolveLegacyRoute(path: string): '/' | null {
  const hashAt = path.indexOf('#');
  const noHash = hashAt === -1 ? path : path.slice(0, hashAt);
  const queryAt = noHash.indexOf('?');
  const pathname = queryAt === -1 ? noHash : noHash.slice(0, queryAt);
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return (LEGACY_ROUTES as readonly string[]).includes(normalized) ? '/' : null;
}

/** Routes that moved to another page: old path to its new home. */
export const MOVED_ROUTES: Readonly<Record<string, string>> = { '/map': '/feeders/find' };

