import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, test } from 'vitest'
import { resolveWorkspaceImage } from '../src/resolve-image.js'

// A workspace shaped like the one that produced the report: the file lives a few levels
// down inside the workspace, while the authored destination climbs out of it.
const root = mkdtempSync(join(tmpdir(), 'resolve-image-'))
const workspace = join(root, 'workspace')
mkdirSync(join(workspace, 'sub', 'docs', 'ui-preview'), { recursive: true })
writeFileSync(join(workspace, 'sub', 'docs', 'ui-preview', 'shot.png'), 'png')
writeFileSync(join(workspace, 'top.png'), 'png')
// A decoy deeper in the tree with the same tail, to prove the shallowest wins.
mkdirSync(join(workspace, 'sub', 'deeper', 'docs', 'ui-preview'), { recursive: true })
writeFileSync(join(workspace, 'sub', 'deeper', 'docs', 'ui-preview', 'shot.png'), 'png')

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

test('a destination that climbs out of the workspace still finds its file', () => {
  // `../docs/ui-preview/shot.png` joins to `<parent>/docs/...`, which does not exist; the
  // file is `<workspace>/sub/docs/ui-preview/shot.png`. Matching the trailing segments is
  // what lets it be found.
  const result = resolveWorkspaceImage(workspace, '../docs/ui-preview/shot.png')
  assert.ok(result.path !== undefined, 'found')
  assert.equal(result.searched, true)
  assert.ok(result.path.endsWith(join('sub', 'docs', 'ui-preview', 'shot.png')), 'the shortest match wins')
})

test('a directory that is right needs no search', () => {
  const result = resolveWorkspaceImage(workspace, 'sub/docs/ui-preview/shot.png')
  assert.equal(result.searched, false, 'the direct join already exists')
  assert.ok(result.path !== undefined)
})

test('a name that is nowhere reports no candidates', () => {
  const result = resolveWorkspaceImage(workspace, 'nothing/like/this.png')
  assert.equal(result.path, undefined)
  assert.equal(result.candidates, 0)
})

test('an absolute destination is not searched for', () => {
  const absolute = join(workspace, 'top.png')
  const found = resolveWorkspaceImage(workspace, absolute)
  assert.equal(found.path, absolute)
  assert.equal(found.searched, false)
  const missing = resolveWorkspaceImage(workspace, join(root, 'nope.png'))
  assert.equal(missing.path, undefined)
  assert.equal(missing.searched, false)
})

test('a file outside the skip list is not reached through one', () => {
  // `node_modules` is skipped, so a picture that only exists there is not offered.
  mkdirSync(join(workspace, 'node_modules', 'pkg', 'ui-preview'), { recursive: true })
  writeFileSync(join(workspace, 'node_modules', 'pkg', 'ui-preview', 'vendored.png'), 'png')
  const result = resolveWorkspaceImage(workspace, 'ui-preview/vendored.png')
  assert.equal(result.path, undefined, 'skipped directory is not searched')
})

test('every image call site passes a workspace, or the rescue never fires', () => {
  // The rescue effect returns early when `cwd` is undefined. A call site that forgets the
  // prop is silent: no request, no error, and the placeholder stays. This reads the render
  // source and checks each `<MarkdownImage` hands one in.
  const source = readFileSync(new URL('../src/client/markdown/render.tsx', import.meta.url), 'utf8');
  const sites = [...source.matchAll(/<MarkdownImage\b[\s\S]*?\/>/g)].map(m => m[0]);
  assert.ok(sites.length >= 2, 'expected image call sites');
  for (const site of sites) {
    assert.match(site, /cwd=\{workspaceOf\(context\)\}/u, 'call site passes cwd:\n' + site.slice(0, 120));
  }
});
