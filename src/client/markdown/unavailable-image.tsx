/**
 * The placeholder an image falls back to when it cannot be shown.
 *
 * Two cases reach it: a destination the resolver could not turn into a URL (`unresolved`),
 * and a URL whose bytes never arrived (`failed`). Both stay visible, because a silently
 * missing picture is indistinguishable from an answer that never had one.
 *
 * `attempted` is the absolute path the destination resolved to. A relative destination is
 * joined onto the Session workspace, and that join is where a mistake hides — only the
 * joined path shows that `..\docs\a.png` landed outside the project.
 *
 * Kept out of `render.tsx`, which sits at its `max-lines` cap.
 *
 * @module
 */
import type { ReactNode } from 'react'
import css from './MarkdownText.module.css'

/**
 * A picture that cannot be displayed, with the paths that explain why.
 * @param props.alt - the image's alt text.
 * @param props.destination - the authored destination.
 * @param props.state - whether the resolver failed or the bytes did.
 * @param props.attempted - the absolute path the resolver tried, when there is one.
 * @returns the placeholder.
 */
export function UnavailableImage({
  alt,
  destination,
  state,
  attempted
}: {
  alt: string
  destination: string
  state: 'unresolved' | 'failed'
  attempted?: string
}): ReactNode {
  // Only when it adds something: an absolute destination would just repeat the line above.
  const extra = attempted !== undefined && attempted !== destination ? attempted : undefined
  return (
    <span
      className={css.imageUnavailable}
      data-markdown-image-unavailable={state}
      role="img"
      aria-label={alt || destination}
    >
      <span className={css.imageUnavailableGlyph} aria-hidden="true">
        🖼
      </span>
      <span className={css.imageUnavailableCopy}>
        <span>{state === 'failed' ? '图片加载失败' : '此图片无法在阅读页显示'}</span>
        {alt && <span className={css.imageUnavailableAlt}>{alt}</span>}
        {destination && <code className={css.imageUnavailablePath}>{destination}</code>}
        {extra !== undefined && (
          <span className={css.imageUnavailablePath} data-markdown-image-attempted>
            请求路径：{extra}
          </span>
        )}
      </span>
    </span>
  )
}
