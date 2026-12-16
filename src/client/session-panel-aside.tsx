/**
 * The reading view's Session panel layer.
 *
 * The Host's Session panel mounts only inside the Chat view's aside slot
 * (`conversation.chat.aside`), and the header toggle stays unavailable while no Chat view
 * shows the Session. Mirroring that slot into the reading view lets the same panel —
 * subagents, background work, environment — open here, and the shared dock probe makes
 * the header toggle available again.
 *
 * The layer mirrors ChatView's `.asideSlot`: a zero-height sticky layer at the top of the
 * view that spans the scrollport (including the end padding the Conversation body reserves)
 * and publishes the `--dsh-chat-aside-gutter` the Host's Session panel measures for its
 * dock. The panel's own stylesheet then decides whether it docks beside the transcript or
 * floats over it, exactly as in the Chat view.
 *
 * The geometry is inline rather than a CSS module rule for two reasons: the z-index must
 * stay above every reader lane (toolbar 7, jump dock 8) so the sticky reading toolbar can
 * never paint over the panel, and the Host loads a plugin's stylesheet only at startup —
 * an updated JS module can be hot-replaced while the old CSS stays in the document, so a
 * stacking rule added to CSS alone would not take effect until a full restart.
 *
 * @module
 */
import type { CSSProperties, ReactNode } from 'react';
import css from './Reader.module.css';
import { OFFICIAL_SEATS } from './official-slots.js';
import type { ReaderProps } from './types.js';

/** The layer's inline style, including the Host-facing CSS variable. */
type LayerStyle = CSSProperties & {
  readonly '--dsh-chat-aside-gutter': string;
};

/**
 * Top-layer geometry of the aside layer. Reads the Conversation body's inherited variables
 * (`--dsh-chat-end-inset`, `--dsh-chat-content-width`), so the docked panel and its dock
 * probe land where ChatView puts them.
 */
const LAYER_STYLE: LayerStyle = {
  position: 'sticky',
  top: 0,
  zIndex: 20,
  flex: 'none',
  height: 0,
  marginInlineEnd: 'calc(-1 * var(--dsh-chat-end-inset, 0px))',
  pointerEvents: 'none',
  containerType: 'inline-size',
  '--dsh-chat-aside-gutter':
    'calc(var(--dsh-chat-end-inset, 0px) + max(0px, (100% - var(--dsh-chat-end-inset, 0px) - var(--dsh-chat-content-width, 100%)) / 2))'
};

/**
 * Render the mirrored Session panel inside its Chat-compatible aside layer.
 * @param props.renderSlot - the reading view's slot renderer.
 * @returns the zero-height aside layer.
 */
export function SessionPanelAside({ renderSlot }: Pick<ReaderProps, 'renderSlot'>): ReactNode {
  return (
    <div className={css.sessionPanelAside} style={LAYER_STYLE} data-reader-session-panel-aside="">
      {renderSlot(OFFICIAL_SEATS.aside, {})}
    </div>
  );
}