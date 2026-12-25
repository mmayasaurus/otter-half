// The couple's shared purse, on a driftwood plank at the waterline: Shells, Pearls and the Bond level.
// Opens a kit's own purse screen when one is installed, otherwise a small sheet that explains the three.
import { useState } from 'react';
import { Currency, ListRow, ProgressBar, Sheet, formatRelative } from '@/core/ui';
import { useLedger, useWallet } from '@/core/services';
import { useFeatures, useShellRoute } from '@/core/registry';
import { useMembers } from '@/core/sdk';
import { go } from '@/core/nav';

function signed(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

function amounts(entry: { shells: number; pearls: number }): string {
  const parts: string[] = [];
  if (entry.shells) parts.push(`${signed(entry.shells)} 🐚`);
  if (entry.pearls) parts.push(`${signed(entry.pearls)} 🫧`);
  return parts.join('  ');
}

function PurseSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const wallet = useWallet();
  const { entries } = useLedger(12);
  const members = useMembers();
  const { features } = useFeatures();
  const lines = entries.filter((e) => e.shells !== 0 || e.pearls !== 0);
  return (
    <Sheet open={open} onClose={onClose} title="What you two have gathered">
      <div className="flex flex-col gap-4 pb-2">
        <dl className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <dt className="w-24 shrink-0"><Currency kind="shells" amount={wallet.shells} /></dt>
            <dd className="text-sm text-ink-2">Shells come from everyday things: goals, games, little rituals.</dd>
          </div>
          <div className="flex items-center gap-3">
            <dt className="w-24 shrink-0"><Currency kind="pearls" amount={wallet.pearls} /></dt>
            <dd className="text-sm text-ink-2">Pearls are rare. They only turn up when you both do something.</dd>
          </div>
        </dl>
        <div>
          <ProgressBar value={wallet.levelProgress} label={`Bond level ${wallet.level}`} />
          <p className="mt-1.5 text-sm text-ink-2">
            {Math.max(0, wallet.xpForNext - wallet.xpIntoLevel)} to go until level {wallet.level + 1}. It only ever grows.
          </p>
        </div>
        {lines.length > 0 && (
          <div>
            <h3 className="mb-1 font-display text-lg font-semibold text-ink">Lately</h3>
            {lines.slice(0, 8).map((e) => (
              <ListRow
                key={e.id}
                leading={features.find((f) => f.id === e.feature)?.icon ?? '🐚'}
                title={e.reason}
                subtitle={`${members.find((m) => m.id === e.by)?.name ?? 'One of you'}, ${formatRelative(e.at)}`}
                trailing={<span className="nums text-sm font-extrabold text-ink">{amounts(e)}</span>}
              />
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function WalletPlank() {
  const wallet = useWallet();
  const { match } = useShellRoute('/purse');
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => (match ? go('/purse') : setOpen(true))}
        aria-label={`${wallet.shells} Shells, ${wallet.pearls} Pearls, Bond level ${wallet.level}`}
        className="relative flex min-h-[3.6rem] w-full items-center gap-4 rounded-[1.1rem_1.6rem_1.2rem_1.5rem] border border-line bg-surface px-4 py-2 text-left shadow-pop transition-transform active:scale-[0.985]"
      >
        <Currency kind="shells" amount={wallet.shells} />
        <Currency kind="pearls" amount={wallet.pearls} />
        <span className="ml-auto flex w-[7.2rem] flex-col gap-1">
          <span className="text-right text-sm font-extrabold leading-none text-ink">Bond level {wallet.level}</span>
          <span aria-hidden="true" className="h-2 overflow-hidden rounded-pill bg-surface-2">
            <span className="block h-full rounded-pill bg-accent transition-[width] duration-700" style={{ width: `${Math.round(Math.max(0.04, wallet.levelProgress) * 100)}%` }} />
          </span>
        </span>
      </button>
      <PurseSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
