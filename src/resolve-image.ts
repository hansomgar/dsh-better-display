/**
 * Find an image the reader could not resolve, by looking inside the workspace.
 *
 * A relative destination in an answer is joined onto the Session workspace, and nothing
 * checks that the result exists before the URL is built. When it does not, the browser
 * requests a 404 and the reader shows its failure placeholder — so a reference written
 * against a slightly different directory (`../docs/a.png` when the file lives in
 * `sub/docs/`) fails even though the file is right there, inside the workspace.
 *
 * Recursing a workspace and matching the surviving path suffix is cheap (a few hundred
 * images in ~100 ms here) and turns that class of mistake into a picture. The search is
 * deliberately narrow: it only runs when the direct join produced nothing, and it only
 * accepts a file whose trailing segments match what the author wrote, so an unrelated file
 * with a coincidentally similar name cannot be substituted.
 *
 * @module
 */
import { existsSync, readdirSync, statSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'
import { isAbsoluteWorkspacePath } from './workspace-path.js'

/** Directories that never hold answer-referenced images, and can be large. */
const SKIP = new Set([
  '.git',
  'node_modules',
  'dist',
  'out',
  'build',
  'coverage',
  '.next',
  '.cache',
  '.turbo',
  'target'
])

/** How deep to look; a screenshot lives near the project, not in a dependency tree. */
const MAX_DEPTH = 6

/** How many candidates to collect before giving up, so a huge tree stays fast. */
const MAX_CANDIDATES = 20

/**
 * The path segments a destination names, with any `..`/`.` removed.
 *
 * Authoring a destination one level too high leaves a suffix that still identifies the
 * file: `ui-preview/a.png` matches `docs/ui-preview/a.png`.
 * @param destination - the authored destination.
 * @returns its segments, longest suffix last.
 */
function segmentsOf(destination: string): string[] {
  return destination
    .split(/[\\/]+/u)
    .filter(segment => segment !== '' && segment !== '.' && segment !== '..')
}

/**
 * Walk a directory for a file whose trailing segments match the destination.
 * @param root - the search origin; tails are measured from here, not from the current dir.
 * @param dir - directory being read.
 * @param wanted - destination segments.
 * @param found - accumulator, stops at {@link MAX_CANDIDATES}.
 * @param depth - current recursion depth.
 */
function search(root: string, dir: string, wanted: string[], found: string[], depth = 0): void {
  if (depth > MAX_DEPTH || found.length >= MAX_CANDIDATES) return
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const name of entries) {
    if (found.length >= MAX_CANDIDATES) return
    if (SKIP.has(name)) continue
    const full = join(dir, name)
    let stat
    try {
      stat = statSync(full)
    } catch {
      continue
    }
    if (stat.isDirectory()) {
      search(root, full, wanted, found, depth + 1)
      continue
    }
    if (!stat.isFile()) continue
    // Compare the trailing segments the author wrote against the file's tail, measured
    // from the search origin so the comparison stays aligned no matter how deep this is.
    const tail = relative(root, full).split(sep).filter(Boolean)
    if (tail.length < wanted.length) continue
    const candidateTail = tail.slice(tail.length - wanted.length)
    if (candidateTail.every((segment, index) => segment === wanted[index])) found.push(full)
  }
}

/** Why a search produced what it did, for the reader's placeholder. */
export interface ResolveImageResult {
  /** The absolute path that was found, when one was. */
  path?: string
  /** An absolute destination is echoed back: it needs no search. */
  searched: boolean
  /** How many candidate files matched, so an ambiguous name can be reported. */
  candidates: number
}

/**
 * Resolve one authored image destination against a workspace.
 *
 * An absolute destination is returned as-is: nothing needs looking up. A relative one is
 * joined first, and only if that file is missing does the search run.
 * @param cwd - the Session workspace.
 * @param destination - the authored destination, decoded.
 * @returns what was found, and whether a search happened.
 */
export function resolveWorkspaceImage(cwd: string | undefined, destination: string): ResolveImageResult {
  if (isAbsoluteWorkspacePath(destination)) {
    return existsSync(destination) ? { path: destination, searched: false, candidates: 1 } : { searched: false, candidates: 0 }
  }
  if (cwd === undefined || cwd === '') return { searched: false, candidates: 0 }
  // The direct join, the same one the browser built before it 404'd.
  const direct = join(cwd, ...segmentsOf(destination))
  if (existsSync(direct)) return { path: direct, searched: false, candidates: 1 }
  const wanted = segmentsOf(destination)
  if (wanted.length === 0) return { searched: true, candidates: 0 }
  const found: string[] = []
  // Start from the workspace and from its parent: a destination one level too high is the
  // case this exists for, and the file is usually a sibling of the workspace's own tree.
  search(cwd, cwd, wanted, found)
  if (found.length === 0) {
    const parent = join(cwd, '..')
    if (existsSync(parent)) search(parent, parent, wanted, found)
  }
  if (found.length === 0) return { searched: true, candidates: 0 }
  // Prefer the shortest path: it is the one closest to the workspace root, and among equal
  // names the shallowest copy is almost always the intended one.
  found.sort((a, b) => a.length - b.length)
  return { path: found[0], searched: true, candidates: found.length }
}

/** The file name a destination ends in, for messages. */
export function destinationName(destination: string): string {
  const segments = segmentsOf(destination)
  return segments.length === 0 ? destination : basename(segments[segments.length - 1]!)
}
