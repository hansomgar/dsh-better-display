import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'vitest';
import {
  OFFICIAL_SEATS,
  OFFICIAL_SLOTS,
  officialChildren
} from '../src/client/official-slots.js';

const root = resolve(import.meta.dirname, '..');
const readerSource = readFileSync(resolve(root, 'src/client/Reader.tsx'), 'utf8');
const asideSource = readFileSync(resolve(root, 'src/client/session-panel-aside.tsx'), 'utf8');
const css = readFileSync(resolve(root, 'src/client/Reader.module.css'), 'utf8');

test('the Chat aside slot is mirrored as a reader seat', () => {
  assert.equal(OFFICIAL_SLOTS.aside, 'conversation.chat.aside');
  assert.equal(OFFICIAL_SEATS.aside, 'dsh-better-display.official.aside/conversation.chat.aside');
  // Reader declares every mirror as a child of its conversation.view registration; a missing
  // declaration would make renderSlot throw at mount and take the whole reader down.
  const children = officialChildren({ spec: () => undefined });
  assert.ok(OFFICIAL_SEATS.aside in children);
});

test('the Session panel layer is a sibling of the reader root at the top of the view', () => {
  const rootTag = readerSource.indexOf('ref={root} className={css.root}');
  const aside = readerSource.indexOf('<SessionPanelAside');
  assert.ok(rootTag > 0 && aside > 0, 'markers exist');
  // Sibling before the root: a flex child of the view area at the view's top, so its sticky
  // top:0 layer sits at the scrollport top (not shifted down under the sticky toolbar).
  assert.ok(aside < rootTag, 'before the reader root');
});

test('the panel layer paints above every reader lane at the top of the view', () => {
  // Inline geometry is the source of truth: it survives the Host serving a cached stylesheet
  // across a hot-replaced JS module, and it keeps the z-index above the reading lanes.
  assert.match(asideSource, /position:\s*'sticky'/u);
  assert.match(asideSource, /top:\s*0,/u, 'pinned to the top of the scrollport, like ChatView asideSlot');
  const zIndex = /zIndex:\s*(\d+)/u.exec(asideSource);
  assert.ok(zIndex !== null, 'explicit z-index');
  // Toolbar lane is 7 and the jump dock 8; the panel must clear both so the sticky reading
  // toolbar can never paint over it.
  assert.ok(Number(zIndex[1]) > 8, `z-index ${zIndex[1]} is above every reader lane`);
  assert.match(asideSource, /'--dsh-chat-aside-gutter':\s*'calc\(/u);
  assert.match(asideSource, /containerType:\s*'inline-size'/u);
  // The only rule left in CSS is the probe-driven transition.
  assert.match(css, /\.sessionPanelAside:has\(\[data-session-panel-moving\]\)/u);
});
