import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  attemptedImagePath,
  fileMediaUrlForBase,
  localImagePath,
  localPathMediaUrl,
  readerPathImagesFor,
  resolveImagePath
} from '../src/client/platform-media.js';

test('absolute local image paths use the authenticated Host file API, with authored escapes decoded once', () => {
  for (const path of ['/tmp/a.png', '/tmp/中文 图.png', '/tmp/a%20b.png']) {
    const url = localPathMediaUrl('http:', 'http://127.0.0.1:43127', path)!;
    assert.equal(new URL(url).pathname, '/api/file');
    // `%20` is authored escaping; the Host receives the decoded path.
    assert.equal(new URL(url).searchParams.get('path'), path.replace('%20', ' '));
  }
  // A query is not part of the filename. The host splits on `?` before decoding.
  assert.equal(
    new URL(
      localPathMediaUrl('http:', 'http://127.0.0.1:43127', '/tmp/a?x=1.png')!
    ).searchParams.get('path'),
    '/tmp/a'
  );
  // A literal `%` that is not valid escaping still names the file.
  assert.equal(localImagePath('/tmp/100%.png'), '/tmp/100%.png');
});

test('Windows drive paths reach the file API; UNC and protocol-relative URLs do not', () => {
  const drive = String.raw`C:\Users\HSG\ego\plan-10px.png`;
  const driveUrl = localPathMediaUrl('http:', 'http://127.0.0.1:43127', drive)!;
  assert.equal(driveUrl.startsWith('http://127.0.0.1:43127/api/file?path='), true);
  assert.equal(new URL(driveUrl).searchParams.get('path'), drive);
  // Forward slashes name the same file. Mixed separators on a drive path do too.
  assert.equal(localImagePath('C:/Users/HSG/ego/plan-10px.png'), 'C:/Users/HSG/ego/plan-10px.png');
  assert.equal(localImagePath(String.raw`C:/Users\HSG\a.png`), String.raw`C:/Users\HSG\a.png`);
  assert.equal(localImagePath(String.raw`\\server\share\a.png`), undefined);
  assert.equal(localImagePath('//cdn.example.com/a.png'), undefined);
});

test('a Windows drive pasted as /E:/ is normalized to the drive path itself', () => {
  const pasted = '/E:/Data/data_vscode/2026/agentSignin/phanthyworkSignin/phanthywork-account-switcher/preview.png';
  const native = pasted.slice(1);
  assert.equal(localImagePath(pasted), native);
  assert.equal(resolveImagePath(String.raw`E:\work`, pasted), native);
  assert.equal(attemptedImagePath(String.raw`E:\work`, pasted), native);
  assert.equal(
    new URL(localPathMediaUrl('http:', 'http://127.0.0.1:43127', pasted)!).searchParams.get('path'),
    native
  );
  // The decoded form takes the same route; a POSIX absolute keeps its root.
  assert.equal(localImagePath('/%45:/Data/a.png'), 'E:/Data/a.png');
  assert.equal(localImagePath('/tmp/a.png'), '/tmp/a.png');
});

test('the Reader never emits a file URL the host chat view would refuse', () => {
  const page = 'http://127.0.0.1:43127/';
  const resolve = readerPathImagesFor('/repo', page).resolve;
  const refused = [
    String.raw`\\attacker.example\share\x.png`,
    String.raw`/\attacker.example\share\x.png`,
    String.raw`\/attacker.example\share\x.png`,
    String.raw`\\?\UNC\attacker.example\share\x.png`,
    String.raw`\\.\pipe\x.png`,
    String.raw`\\attacker.example/share\x.png`,
    '%5C%5Cattacker.example%5Cshare%5Cx.png',
    '%255C%255Cattacker.example%255Cshare%255Cx.png',
    '%2F%2Fattacker.example/share/x.png',
    '%252F%252Fattacker.example/share/x.png'
  ];
  for (const destination of refused) {
    assert.equal(localImagePath(destination), undefined, destination);
    assert.equal(
      localPathMediaUrl('http:', 'http://127.0.0.1:43127', destination),
      undefined,
      destination
    );
    assert.equal(resolve(destination), undefined, destination);
  }
  // A relative path joined onto a UNC workspace is still a UNC path.
  assert.equal(resolveImagePath(String.raw`\\attacker.example\share`, 'x.png'), undefined);
  assert.equal(
    readerPathImagesFor(String.raw`\\attacker.example\share`, page).resolve('shots/a.png'),
    undefined
  );
  // Drive-relative forms are not opened as a drive. With no workspace they
  // name nothing; joined onto a UNC workspace they stay refused.
  assert.equal(localImagePath(String.raw`C:foo\bar.png`), undefined);
  assert.equal(resolveImagePath(undefined, String.raw`C:foo\bar.png`), undefined);
  assert.equal(
    resolveImagePath(String.raw`\\attacker.example\share`, String.raw`C:foo\bar.png`),
    undefined
  );
  assert.equal(
    resolveImagePath('/repo', String.raw`C:foo\bar.png`),
    String.raw`/repo/C:foo\bar.png`
  );
  // The gate holds even when a caller skips destination parsing.
  assert.equal(fileMediaUrlForBase(page, String.raw`\\attacker.example\share\x.png`), undefined);
  assert.equal(fileMediaUrlForBase(page, '/%5C%5Chost/share/x.png'), undefined);
});

test('line and fragment locators stay display metadata, not part of the filename', () => {
  assert.equal(localImagePath('/tmp/a.png#L12'), '/tmp/a.png');
  assert.equal(localImagePath('/tmp/a.png#L12-L20'), '/tmp/a.png');
  assert.equal(localImagePath(String.raw`C:\shots\a.png:12`), String.raw`C:\shots\a.png`);
  // An authored `%23` is the way to name a file that contains `#`.
  assert.equal(localImagePath('/tmp/a%23b.png'), '/tmp/a#b.png');
});

test('relative destinations resolve against the Session workspace, absolute ones do not need it', () => {  // The host join keeps the relative tail's own separators. A Windows root
  // supplies the separator after the root and does not rewrite `/` inside the tail.
  assert.equal(
    resolveImagePath(String.raw`C:\repo`, 'shots/a.png'),
    String.raw`C:\repo\shots/a.png`
  );
  assert.equal(
    resolveImagePath(String.raw`C:\repo`, String.raw`shots\a.png`),
    String.raw`C:\repo\shots\a.png`
  );
  assert.equal(resolveImagePath('/repo', './shots/a.png'), '/repo/shots/a.png');
  assert.equal(resolveImagePath('/repo', '/abs/a.png'), '/abs/a.png');
  // Nothing with a scheme, a root, or a traversal-free absolute form is relative.
  assert.equal(resolveImagePath('/repo', 'data:image/png;base64,AAAA'), undefined);
  assert.equal(resolveImagePath('/repo', 'https://host/a.png'), undefined);
  assert.equal(resolveImagePath(undefined, 'shots/a.png'), undefined);
});

test('relative, protocol-relative and non-HTTP page paths are not sent to the Host file API', () => {
  for (const path of [
    '',
    'relative.png',
    '//host/image.png',
    'https://host/image.png',
    'data:image/png,x',
    'javascript:alert(1)'
  ]) {
    assert.equal(localPathMediaUrl('http:', 'http://local', path), undefined);
  }
  assert.equal(localPathMediaUrl('file:', 'null', '/tmp/image.png'), undefined);
  assert.equal(localPathMediaUrl('dsh-app:', 'dsh-app://other', '/tmp/image.png'), undefined);
});

test('Desktop file routes use the application file API', () => {
  const url = localPathMediaUrl('dsh-app:', 'dsh-app://app', '/tmp/a.png')!;
  assert.equal(url.startsWith('dsh-app://app/api/file?'), true);
  assert.equal(new URL(url).searchParams.get('path'), '/tmp/a.png');
});

test('the Reader resolver applies the workspace and keeps a stable identity per cwd', () => {
  const page = 'http://127.0.0.1:43127/';
  const withCwd = readerPathImagesFor(String.raw`C:\repo`, page);
  assert.equal(
    withCwd.resolve('shots/a.png'),
    'http://127.0.0.1:43127/api/file?path=' + encodeURIComponent(String.raw`C:\repo\shots/a.png`)
  );
  // The renderer asks the resolver only for destinations that failed the
  // remote-URL allowlist, so a remote URL is never rewritten here.
  assert.equal(withCwd.resolve('https://host/remote.png'), undefined);
  assert.equal(withCwd.resolve('data:image/png;base64,AAAA'), undefined);
  assert.equal(
    readerPathImagesFor('/repo', page).resolve('/abs/a.png'),
    'http://127.0.0.1:43127/api/file?path=' + encodeURIComponent('/abs/a.png')
  );
});

test('a deployment prefix and the desktop origin both keep the file route reachable', () => {
  // document.baseURI normally carries the prefix; the official renderer joins
  // `api/file` against it, and so does this resolver.
  const prefixed = readerPathImagesFor(undefined, 'http://127.0.0.1:43127/dsh/');
  assert.equal(
    prefixed.resolve('/tmp/a.png'),
    'http://127.0.0.1:43127/dsh/api/file?path=' + encodeURIComponent('/tmp/a.png')
  );
  const desktop = readerPathImagesFor(undefined, 'dsh-app://app/');
  assert.equal(
    desktop.resolve('/tmp/a.png'),
    'dsh-app://app/api/file?path=' + encodeURIComponent('/tmp/a.png')
  );
});

test('a destination that climbs out of the workspace is folded before the file route sees it', () => {
  // `resolveWorkspacePath` only joins text and strips a leading `./`, so a relative
  // destination such as `..\docs\a.png` came back as `<cwd>/..\docs\a.png`. The host
  // file route refuses a path holding `..`, and the reader showed 图片加载失败 instead.
  assert.equal(
    resolveImagePath('E:/Data/project/sub', String.raw`..\docs\ui\shot.png`),
    String.raw`E:/Data\project\docs\ui\shot.png`
  );
  // Two levels up.
  assert.equal(
    resolveImagePath('E:/Data/a/b/c', String.raw`..\..\docs\x.png`),
    String.raw`E:/Data\a\docs\x.png`
  );
  // Climbing past the root stops at the root rather than leaving `..` behind.
  assert.equal(resolveImagePath('/repo', '../../../../etc/passwd'), '/etc/passwd');
  // A line locator on a relative destination is display metadata, not part of the name.
  assert.equal(resolveImagePath('/repo', '../a.png:12'), '/a.png');
});

test('folding leaves a path without dot segments byte-for-byte', () => {
  // The fold must not rewrite separators or otherwise touch a path the host already
  // produced: `C:\repo\shots/a.png` is what `resolveWorkspacePath` returns, mixed
  // separators and all, and the file route accepts it.
  assert.equal(resolveImagePath(String.raw`C:\repo`, 'shots/a.png'), String.raw`C:\repo\shots/a.png`);
  assert.equal(resolveImagePath('/repo', 'docs/a.png'), '/repo/docs/a.png');
  assert.equal(resolveImagePath('/repo', '/abs/a.png'), '/abs/a.png');
});

test('the failure placeholder can name the path that was tried', () => {
  // A relative destination is joined onto the Session workspace, and that join is where a
  // mistake hides: from a workspace one level above the project, `..\docs\a.png` points
  // outside it and nothing renders. Showing only the authored text leaves the reader with
  // a path that looks correct, so the resolver exposes the joined one for the placeholder.
  const resolver = readerPathImagesFor('E:/Data/proj', 'http://127.0.0.1:1/');
  assert.equal(resolver.attempted('../docs/a.png'), 'E:/Data/docs/a.png');
  assert.equal(
    resolver.attempted('sub/docs/a.png'),
    'E:/Data/proj/sub/docs/a.png'
  );
  // A destination that never became a path — a remote URL — has nothing to report.
  assert.equal(resolver.attempted('https://host/a.png'), undefined);
});

test('the attempted path is the same join the resolver uses', () => {
  // Whatever `resolve` accepted, `attempted` must describe; a diagnostic that disagreed
  // with the real resolution would send the reader after the wrong file.
  const resolver = readerPathImagesFor('E:/Data/proj', 'http://127.0.0.1:1/');
  const value = 'sub/a.png';
  const url = resolver.resolve(value);
  const tried = resolver.attempted(value);
  assert.ok(url !== undefined && tried !== undefined);
  const encoded = /[?&]path=([^&]+)/u.exec(url)?.[1];
  assert.ok(encoded !== undefined, 'the URL carries the path');
  assert.equal(decodeURIComponent(encoded), tried, 'both describe one path');
});
