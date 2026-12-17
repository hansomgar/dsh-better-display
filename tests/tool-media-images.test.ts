import assert from 'node:assert/strict';
import { test } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ToolCallBlock } from '@deepseek-ai/dsh-client-ui-conversation/client';
import { ToolMedia } from '../src/client/ToolActivity.js';
import type { BlockRenderProps } from '../src/client/types.js';

const picture = (id: string) => ({
  type: 'image',
  attachment: { attachmentId: id, mediaType: 'image/png', width: 1325, height: 748, name: 'shot.png', bytes: 10 }
});
const block = (content: unknown[], subCalls: unknown[] = []) =>
  ({ kind: 'tool-result', isError: false, content, subCalls }) as unknown as ToolCallBlock;
const render = {
  renderSlotChain: (...args: unknown[]) => ((args[2] as { fallback?: unknown } | undefined)?.fallback ?? null),
  loadImage: async () => ({ data: new Uint8Array(), mediaType: 'image/png' }),
  fillComposer: () => {}
} as unknown as BlockRenderProps;
const pictureCount = (node: unknown) =>
  (renderToStaticMarkup(node as never).match(/data-reader-image/g) ?? []).length;

test('a picture a programmatic subcall repeats from the parent result renders once', () => {
  const shared = picture('sha256:shared');
  const root = block(
    [{ type: 'text', text: '{"pixelWidth":1325,"pixelHeight":748}' }, shared],
    [block([shared])]
  );
  assert.equal(pictureCount(createElement(ToolMedia, { ...render, block: root })), 1);
});

test('a subcall picture the parent does not repeat still renders', () => {
  const root = block([picture('sha256:root')], [block([picture('sha256:child')])]);
  assert.equal(pictureCount(createElement(ToolMedia, { ...render, block: root })), 2);
});

test('the same picture reused by two subcalls renders once', () => {
  const shared = picture('sha256:twin');
  const root = block([], [block([shared]), block([shared])]);
  assert.equal(pictureCount(createElement(ToolMedia, { ...render, block: root })), 1);
});