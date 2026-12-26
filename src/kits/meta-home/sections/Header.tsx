import { memo } from 'react';
import { useHomeModel } from '../model/useHomeModel';
import { t } from '../logic';
import { port } from '../port';
import { BottleGlyph } from '../touch/TouchGlyph';
import { homeLinks } from '../wiring';

/** Holds the Bond ring's place until the first level-up introduces it. */
function RaftGlyph() {
  return (
    <svg viewBox="0 0 28 28" width={28} height={28} aria-hidden="true" className="shrink-0 text-cove">
      <path d="M4 18.5h20M5.5 22.5q4.2-2.5 8.5 0t8.5 0" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M14 4.5v11" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M15.7 5.5 22 14.5h-6.300ZM12.3 7.5v7H7Z" fill="currentColor" />
    </svg>
  );
}

/** One function for good, so that the wallet chips are not drawn again for nothing. */
function openPurse(): void {
  const { purse } = homeLinks();
  if (purse !== null) port().go(purse);
}

export const Header = memo(function Header() {
  const p = port();
  const { BondRing, WalletChip } = p.ui;
  const model = useHomeModel();
  const bond = p.useBond();
  const inbox = p.useInbox();
  if (!model) return null;
  const links = homeLinks();
  const toPurse = links.purse === null ? undefined : openPurse;
  const raft = model.raft.trim() || t('title.raftFallback');
  const unread = inbox.unread > 0;
  return (
    <header className="flex min-h-14 flex-wrap items-center gap-x-1.5 gap-y-1">
      {/* The ring is a button of its own (it opens the purse), so it stands beside the Raft's button, not in it. */}
      <div className={`flex min-w-28 flex-1 items-center ${bond.introduced ? '-ml-2' : '-ml-1'}`}>
        {bond.introduced && <span className="-mr-1.5 grid size-11 shrink-0 place-items-center"><BondRing size={28} /></span>}
        <button type="button" onClick={() => p.go(links.settings)} aria-label={t('header.raft', { raft })} className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-control pr-1 text-left active:opacity-70 ${bond.introduced ? '' : 'pl-1'}`}>
          {!bond.introduced && <RaftGlyph />}
          <span className="line-clamp-2 min-w-0 break-words font-display text-[1.15rem] font-semibold leading-[1.1] text-ink">{raft}</span>
        </button>
      </div>
      <div className="flex items-center gap-1">
        <WalletChip currency="shells" onPress={toPurse} />
        {model.partner && <WalletChip currency="pearls" onPress={toPurse} />}
        <button type="button" onClick={() => p.go(links.inbox)} aria-label={t(unread ? 'header.bottleNew' : 'header.bottle')} className="relative -mr-2 grid size-11 place-items-center rounded-control text-ink active:opacity-70">
          <BottleGlyph size={26} />
          {unread && <span data-testid="bottle-dot" className="absolute right-2 top-1.5 size-2.5 rounded-pill border-2 border-bg bg-accent box-content" />}
        </button>
      </div>
    </header>
  );
});

