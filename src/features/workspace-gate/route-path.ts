/**
 * Routes that read/write the workspace and therefore need the gate to be
 * ready before their loaders run. Anything else renders freely without
 * waiting on storage initialization.
 */
export function isStorageProtectedPath(
  pathname: string,
  baseUrl: string = import.meta.env.BASE_URL,
): boolean {
  const basePath = baseUrl.replace(/\/+$/, '')
  const routePath =
    basePath && pathname.startsWith(`${basePath}/`) ? pathname.slice(basePath.length) : pathname
  return routePath.startsWith('/projects') || routePath.startsWith('/editor')
}
