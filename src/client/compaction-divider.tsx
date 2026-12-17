/**
 * The marker row for history compaction.
 *
 * 0.2 always hands this node a settled summary with item and token counts. 0.3 widened it
 * to a run in progress too, which carries a status instead; both shapes render here so the
 * reading view never drops the row silently.
 *
 * @module
 */
import { memo, useState } from 'react';
import { MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives';
import { markdownLabels } from './primitive-labels.js';
import css from './Reader.module.css';

export const CompactionDivider = memo(function CompactionDivider({ data }: {
  data: {
    kind?: string;
    status?: string;
    error?: string;
    summary?: string | null;
    shadowedItemCount?: number | null;
    shadowedTokenCount?: number | null;
  } | null;
}) {
  const [open, setOpen] = useState(false);
  if (!data) return null;
  // 0.3's progress shape: a run in progress or an interrupted/ended attempt without counts.
  if (data.kind === 'compaction-progress') {
    return <div className={css.notice} role="status">
      {data.status === 'running' ? '正在压缩上下文' : data.status === 'interrupted' ? '上下文压缩已中断' : data.error ? `上下文压缩未成功：${data.error}` : '上下文压缩已结束'}
    </div>;
  }

  const hasSummary = typeof data.summary === 'string' && data.summary.trim().length > 0;
  const items = data.shadowedItemCount;
  const tokens = data.shadowedTokenCount;

  let label = '已压缩历史上下文';
  if (items && tokens) {
    const kTokens = tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens);
    label = `已压缩 ${items} 条上下文 · 释放约 ${kTokens} tokens`;
  } else if (items) {
    label = `已压缩 ${items} 条上下文`;
  } else if (tokens) {
    const kTokens = tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens);
    label = `已压缩上下文 · 释放约 ${kTokens} tokens`;
  }

  return (
    <div className={css.compactionRow} data-reader-compaction>
      <div className={css.compactionLine}>
        {hasSummary ? (
          <button
            type="button"
            className={`${css.compactionPill} ${css.compactionButton}`}
            onClick={() => setOpen(v => !v)}
            aria-expanded={open}
            title={open ? '收起历史记忆摘要' : '展开查看此节点提炼的记忆摘要'}
          >
            <svg className={css.compactionIcon} viewBox="0 0 16 16" fill="none" stroke="currentColor">
              <path d="M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z" strokeWidth="1.2" />
              <path d="M8 5v3.2l2 1.8" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{label}</span>
            <span className={css.compactionToggle}>{open ? '收起备忘' : '查看备忘'}</span>
          </button>
        ) : (
          <span className={css.compactionPill}>
            <svg className={css.compactionIcon} viewBox="0 0 16 16" fill="none" stroke="currentColor">
              <path d="M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z" strokeWidth="1.2" />
              <path d="M8 5v3.2l2 1.8" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{label}</span>
          </span>
        )}
      </div>
      {open && hasSummary && (
        <div className={css.compactionSummaryBox} data-reader-anchor>
          <div className={css.compactionSummaryHeader}>前期对话要点备忘</div>
          <MarkdownText text={data.summary!} labels={markdownLabels} />
        </div>
      )}
    </div>
  );
});