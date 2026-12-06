/**
 * Recovering an image the reader could not load.
 *
 * The reader builds a file URL from the authored destination without checking that the
 * joined path exists, so a destination written against a slightly different directory
 * 404s — `../docs/a.png` from a workspace one level above the project resolves outside it,
 * while the file sits in `<workspace>/sub/docs/a.png`.
 *
 * The Host already has the workspace on disk, so it can look for a file whose path ends the
 * way the author wrote it. This module is the client half: ask, and hand back a URL the
 * image element can retry with.
 *
 * Kept out of `render.tsx`, which sits at its `max-lines` cap.
 *
 * @module
 */
import type { MarkdownRenderContext } from './render.js'
import { localPathMediaUrl } from '../platform-media.js'

/** The route the Host serves; absent on a build that predates it. */
const ROUTE = '/better-display/resolve-image'

/**
 * The Session workspace behind a render context.
 *
 * The resolver is built per workspace and carries it, so this reaches the workspace without
 * every caller threading another prop down. The Host's `MarkdownPathImages` does not
 * declare the field, hence the defensive read.
 * @param context - the render context.
 * @returns the workspace, when the resolver was built with one.
 */
export function workspaceOf(context: MarkdownRenderContext): string | undefined {
  return (context.pathImages as { workspace?: string } | undefined)?.workspace
}

/** The page's protocol, or `http:` outside a browser. */
function pageProtocol(): string {
  return typeof location === 'undefined' ? 'http:' : location.protocol
}

/** The page's origin, or empty outside a browser. */
function pageOrigin(): string {
  return typeof location === 'undefined' ? '' : location.origin
}

/**
 * Ask the Host to find an image the direct URL did not serve.
 *
 * Failure is silent by design: a missing image already has a placeholder, and a Host that
 * does not serve the route leaves that behaviour exactly as it was.
 * @param cwd - the Session workspace, when known.
 * @param destination - the authored destination.
 * @returns a file-route URL the Host confirmed, or undefined.
 */
export async function rescueImage(
  cwd: string | undefined,
  destination: string
): Promise<string | undefined> {
  if (cwd === undefined || cwd === '' || destination === '') return undefined
  try {
    const query = new URLSearchParams({ cwd, destination })
    const response = await fetch(`${ROUTE}?${query.toString()}`, {
      headers: { accept: 'application/json' }
    })
    if (!response.ok) return undefined
    const body = (await response.json()) as { path?: string }
    if (typeof body.path !== 'string') return undefined
    return localPathMediaUrl(pageProtocol(), pageOrigin(), body.path)
  } catch {
    return undefined
  }
}

// Harness 0.2.2-rc.5 render.tsx, ported: a module counter, not useId. useId
// derives from tree position, so images at the same position in two sessions
// would share a URL.
let imageLoads = 0
export const nextImageLoad = (): number => ++imageLoads

/**
 * Tag a Host file-route image URL with its mount's load number. Browsers reuse a same-URL
 * image within one document despite `no-store`, so without the tag a newly rendered image
 * of a rewritten file would show the earlier bytes.
 * @param url - Absolute resolved image URL; URLs outside the `api/file` route stay unchanged.
 * @param load - Number allocated once per mounted image.
 * @returns The URL with a `load` query parameter, or the unchanged URL.
 */
export function freshImageUrl(url: string, load: number): string {
  let fresh: URL
  try { fresh = new URL(url) }
  catch { return url }
  if (!fresh.pathname.endsWith('/api/file')) return url
  // Appending preserves the resolver's existing query encoding.
  fresh.search = `${fresh.search === '' ? '?' : `${fresh.search}&`}load=${load}`
  return fresh.href
}
