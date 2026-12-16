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
 * and publishes `--dsh-chat-aside-gutter`. The panel's own stylesheet then decides whether
 * it docks beside the transcript or floats over it, exactly as in the Chat view.
 *
 * @module
 */
import type { ReactNode } from 'react';
import css from './Reader.module.css';
import { OFFICIAL_SEATS } from './official-slots.js';
import type { ReaderProps } from './types.js';

/**
 * Render the mirrored Session panel inside its Chat-compatible aside layer.
 * @param props.renderSlot - the reading view's slot renderer.
 * @returns the zero-height aside layer.
 */
export function SessionPanelAside({ renderSlot }: Pick<ReaderProps, 'renderSlot'>): ReactNode {
  return (
    <div className={css.sessionPanelAside} data-reader-session-panel-aside="">
      {renderSlot(OFFICIAL_SEATS.aside, {})}
    </div>
  );
}