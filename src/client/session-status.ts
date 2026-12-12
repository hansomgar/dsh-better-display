/**
 * Build the `useSessionStatus` selector hook the reading view expects.
 *
 * Harness 0.3.0 stopped injecting that hook into slot props. The same map is still
 * published — as `uiSession.pendingInteractions`, an `ObservableSnapshot` of
 * `SessionId → SessionPendingInteraction` — so the plugin reconstructs the hook here and
 * the caller's `useSessionStatus(snapshot => …)` keeps working unchanged.
 *
 * The returned hook is a plain function usable during render: it subscribes with
 * `useSyncExternalStore` and memoises the selected value so an equal selection does not
 * re-render.
 *
 * @module
 */
import { useRef, useSyncExternalStore } from 'react'
import type { SessionPendingInteraction } from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

/** The observable the Host publishes, as this module needs it. */
interface PendingInteractionsSource {
  getSnapshot(): ReadonlyMap<SessionId, SessionPendingInteraction>
  subscribe(listener: () => void): () => void
}

/** The selector hook signature the reader already calls. */
export type SessionStatusHook = <S>(
  selector: (snapshot: ReadonlyMap<SessionId, SessionPendingInteraction>) => S,
  eq?: (a: S, b: S) => boolean
) => S

/** No interactions: what a Host that does not publish the map behaves as. */
const EMPTY: ReadonlyMap<SessionId, SessionPendingInteraction> = new Map()

/**
 * Read the observable off the client context, tolerating a Host that does not publish it.
 * @param ctx - the client root context.
 * @returns the source, or undefined.
 */
export function pendingInteractionsOf(ctx: unknown): PendingInteractionsSource | undefined {
  const uiSession = (ctx as { uiSession?: { pendingInteractions?: PendingInteractionsSource } })
    .uiSession
  return uiSession?.pendingInteractions
}

/**
 * Build the hook over one source.
 * @param source - the Host observable, when one is available.
 * @returns the selector hook.
 */
export function createSessionStatusHook(
  source: PendingInteractionsSource | undefined
): SessionStatusHook {
  return function useSessionStatus<S>(
    selector: (snapshot: ReadonlyMap<SessionId, SessionPendingInteraction>) => S,
    eq?: (a: S, b: S) => boolean
  ): S {
    const value = useSyncExternalStore(
      listener => (source === undefined ? () => undefined : source.subscribe(listener)),
      () => (source === undefined ? EMPTY : source.getSnapshot()),
      () => (source === undefined ? EMPTY : source.getSnapshot())
    )
    const selected = selector(value)
    // Keep the previous reference while the selection is equal, so a poll that rebuilds the
    // map does not re-render every row that selects one interaction out of it.
    const held = useRef(selected)
    const same = eq === undefined ? held.current === selected : eq(held.current, selected)
    if (!same) held.current = selected
    return held.current
  }
}