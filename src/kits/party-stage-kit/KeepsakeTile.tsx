import type { JSX } from 'react';
import { KeepsakeGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { keepsakeKind } from './logic';
import type { KeepsakeTileProps } from './types';

/** Something play left behind: a square tile for the shelf. */
export function KeepsakeTile(p: KeepsakeTileProps): JSX.Element {
  const labels = useStageLabels();
  const kind = keepsakeKind(p.kind);
  return (
    <button type="button" onClick={p.onOpen} data-stage="KeepsakeTile" data-kind={kind}
      aria-label={labels.keepsake.name(p.title, labels.keepsake.kinds[kind], p.subtitle)}
      aria-description={p.isNew ? labels.keepsake.new : undefined}
      className="relative flex aspect-square w-full min-w-[6rem] flex-col overflow-hidden rounded-card bg-surface text-left text-ink shadow-card">
      <span aria-hidden="true" className="pointer-events-none relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-surface-2 text-primary">
        {p.preview ?? <KeepsakeGlyph kind={kind} size={40} />}
      </span>
      <span aria-hidden="true" className="flex min-h-[40%] w-full flex-none flex-col justify-center border-t-2 border-line px-3 py-1.5">
        <span className="psk-clamp-2 text-[0.875rem] font-bold leading-tight [overflow-wrap:anywhere]">{p.title}</span>
        {p.subtitle ? <span className="mt-0.5 block truncate text-[0.75rem] font-semibold leading-tight text-ink-2">{p.subtitle}</span> : null}
      </span>
      {p.isNew ? (
        <span aria-hidden="true" data-new="" className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-pill bg-surface px-2 py-1 text-[0.6875rem] font-extrabold leading-none text-accent shadow-card">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          {labels.keepsake.new}
        </span>
      ) : null}
    </button>
  );
}
