// The next tiny thing: one big button that always works, a line above it, and up to two others (spec 3.2).
import { Button } from '@/core/ui';
import type { Resolved, Thing } from './resolve';
import { S } from './strings';

/** Rows whose names come from content that may still be on its way. */
const NAMED: readonly Thing['kind'][] = ['my-half', 'together-now', 'resume', 'swear-in', 'follow-up', 'fork', 'next-node', 'set-out', 'tie-up'];

export function NextThing({ resolved, caption, loading, busy, run }: {
  resolved: Resolved; caption?: string; loading: boolean; busy: string | null; run(thing: Thing): void;
}) {
  const { primary, also } = resolved;
  const label = loading && NAMED.includes(primary.kind) ? S['line.go'] : primary.label;
  return (
    <div className="flex flex-col gap-1.5" data-testid="hub-next">
      {caption && <p className="nums text-center text-sm leading-snug font-semibold text-ink-2">{caption}</p>}
      <div className={busy ? undefined : 'hub-breathe'}>
        <Button
          block size="lg" loading={busy === primary.key} onClick={() => run(primary)} data-testid="hub-go" data-kind={primary.kind}
          aria-label={caption ? `${label}. ${caption}` : label} className="h-auto min-h-14 py-2"
        >
          <span key={label} className="text-balance whitespace-normal transition-opacity duration-150 starting:opacity-0">{label}</span>
        </Button>
      </div>
      {also.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-x-1">
          <span className="text-sm text-ink-2">{S['next.or']}</span>
          {also.map((t) => (
            <button
              key={t.key} type="button" onClick={() => run(t)} disabled={busy !== null} data-kind={t.kind}
              className="min-h-11 rounded-pill px-2.5 text-sm leading-tight font-bold text-adventure-ink underline decoration-line-strong underline-offset-4 active:opacity-70 disabled:opacity-60"
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
