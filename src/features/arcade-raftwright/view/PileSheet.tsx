// The lumber pile, open for inspection at all times.
import { Badge, Sheet } from '@/core/ui';
import { ShapeIcon } from '@/kits/arcade-board-kit';
import { copy } from '../content';
import { FAMILIES, bundle } from '../logic/bundles';
import { finalDelivery } from '../logic/pile';
import type { CoreState } from '../logic/types';

function Bundles({ codes }: { codes: readonly number[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {codes.map((code, i) => <ShapeIcon key={i} shape={bundle(code).shape} tone={bundle(code).tone} cell={10} label="" />)}
    </span>
  );
}

export function PileSheet({ open, onClose, core }: { open: boolean; onClose: () => void; core: CoreState }) {
  const groups = FAMILIES.map((family) => ({ family, codes: core.pile.filter((code) => bundle(code).family === family.id) }))
    .filter((g) => g.codes.length > 0);
  const last = finalDelivery(core);
  return (
    <Sheet open={open} onClose={onClose} title={copy.pile.title(core.pileNo + 1)} tone="play">
      <div className="flex flex-col gap-4 pb-2" data-testid="rw-pile-sheet" data-left={core.pile.length}>
        {groups.length === 0 ? <p className="text-ink-2">{copy.pile.empty}</p> : (
          <ul className="flex flex-col">
            {groups.map(({ family, codes }) => (
              <li key={family.id} className="flex min-h-12 items-center gap-3 border-t border-line py-2 first:border-t-0">
                <span className="w-28 flex-none font-bold">{family.name} <span className="text-ink-2 nums">×{codes.length}</span></span>
                <Bundles codes={codes} />
              </li>
            ))}
          </ul>
        )}
        {last.length > 0 && (
          <div className="rounded-card bg-surface-2 p-3">
            <p className="font-bold">{copy.pile.final}</p>
            <p className="mb-2 text-sm text-ink-2">{copy.pile.finalBody}</p>
            <Bundles codes={last} />
          </div>
        )}
        <div className="flex flex-col gap-2 text-sm text-ink-2">
          <p>{copy.pile.always}</p>
          <p>{copy.pile.promise}</p>
          <p><Badge tone="shell"><span className="nums">{copy.pile.swaps(core.swaps)}</span></Badge></p>
        </div>
      </div>
    </Sheet>
  );
}
