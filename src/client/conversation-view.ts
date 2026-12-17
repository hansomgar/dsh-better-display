/**
 * Switching the Conversation shell's active view from the reading view.
 *
 * A `conversation.input.dock` entry holds the framework's own conversation store
 * instance, and that instance is the one whose `actions.setView` the shell follows. The
 * reading view is a different slot, so it cannot create its own store and expect the
 * shell to move; the dock remembers its writer here and the reading view calls it.
 *
 * `openView` is not a substitute: 0.3 routes it through a `ConversationFocus` object, and a
 * focus kind the target View does not accept is ignored, which leaves the shell where it
 * was. The dock's `setView` is what actually changes tabs.
 *
 * @module
 */
const selectors = new Map<string, (view: string) => void>();

/**
 * Remember the live conversation store writer for this session.
 * The dock entry holds the framework instance; a new `create()` would not.
 * @param sessionId - Session whose shell this writer updates.
 * @param select - `actions.setView` from that instance.
 * @returns a dispose function for the dock effect.
 */
export function bindConversationView(
  sessionId: string,
  select: (view: string) => void
): () => void {
  selectors.set(sessionId, select);
  return () => {
    if (selectors.get(sessionId) === select) selectors.delete(sessionId);
  };
}

/**
 * Switch the conversation shell to a view id.
 * A click before the dock mounts does nothing.
 * @param sessionId - Session whose shell should change.
 * @param view - Registered conversation view id, such as `chat`.
 */
export function selectConversationView(sessionId: string, view: string): void {
  selectors.get(sessionId)?.(view);
}

/**
 * Call a 0.2 `openView(view, focus)` where focus is a bare string.
 *
 * 0.3's `ConversationFocus` has no overlap with that string, and the Host ignores a focus
 * whose `kind` the target View does not accept, so the old call shape still selects the
 * view. Hosts that publish `inspectCall` / `inspectRequest` are called through those
 * instead; this stays as the fallback for 0.2 and for a host without them.
 * @param openView - The view prop, either signature.
 * @param view - Conversation view id.
 * @param focus - 0.2 entity key, such as a node key or call id.
 */
export function callStringOpenView(openView: unknown, view: string, focus: string): void {
  if (typeof openView !== 'function') return;
  (openView as (view: string, focus: string) => void)(view, focus);
}