import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'

/** The site's origin from the request host (e.g. https://dinnertable.cc), so
 * link-preview tags carry absolute URLs wherever the app is served. */
export const siteOrigin = createIsomorphicFn()
  .server(() => getRequestUrl().origin)
  .client(() => window.location.origin)
