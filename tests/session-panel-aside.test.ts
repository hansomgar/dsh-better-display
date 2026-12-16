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
const css = readFileSync(resolve(root, 'src/client/Reader.module.css'), 'utf8');

test('the Chat beside slot is mirrored as a reader seat', () => {
  assert.equal(OFFICIAL_SLOTS.aside, 'conversation.chat.aside');
  assert.equal(OFFICIAL_SEATS.aside, 'dsh-better-display.official.aside/conversation.chat.aside');
  // Reader declares every mirror as a child of its conversation.view registration; a missing
  // declaration would make renderSlot throw at mount and take the whole reader down.
  const children = officialChildren({ spec: () => undefined });
  assert.ok(OFFICIAL_SEATS.aside in children);
});

test('the Session panel layer renders inside the reader root and below the toolbar', () => {
  const rootTag = readerSource.indexOf('ref={root} className={css.root}');
  const aside = readerSource.indexOf('<SessionPanelAside');
  const rail = readerSource.indexOf('<TimelineRail');
  assert.ok(rootTag > 0 && aside > 0 && rail > 0, 'markers exist');
  // Inside the root so the layer inherits --reader-toolbar-height; before the rail/column
  // so its zero-height sticky box sits at the top of the flow with no layout gap.
  assert.ok(aside > rootTag, 'inside the reader root');
  assert.ok(aside < rail, 'before the timeline rail and column');
});

test('the panel layer stays above the toolbar band and is offset below it', () => {
  const block = /\.sessionPanelAside\s*\{([^}]*)\}/u.exec(css)?.[1] ?? '';
  assert.match(block, /position:\s*sticky/u);
  const zIndex = /z-index:\s*(\d+)/u.exec(block);
  assert.ok(zIndex !== null && Number(zIndex[1]) > 7, 'above the toolbar z-index 7');
  const top = /top:\s*calc\(([^;]*)\)/u.exec(block);
  assert.ok(top !== null, 'sticky top is an offset');
  assert.match(top[1], /--reader-toolbar-height/u);
  assert.match(top[1], /--reader-root-pad-top/u);
  assert.match(css, /--reader-root-pad-top:\s*16px/u);
});
