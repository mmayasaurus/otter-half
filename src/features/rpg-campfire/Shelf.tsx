// The Kettle shelf: questions with one answer in, evenings both of you kept, and the camp book.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Button, Skeleton } from '@/core/ui';
import { manifest } from '@/kits/rpg-content';
import { rpgLinks } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { COMBO_IDS } from './camp';
import { regionName } from './Camp';
import { COMBOS } from './content/combos';
import { onShelf, underLid } from './keep';
import { ACTION_COPY, t } from './strings';
import type { ActionId, NightDoc } from './types';
import { useNights } from './useNight';

const MOST = 20;
const newest = (x: NightDoc, y: NightDoc): number => y.openedAt - x.openedAt || (x.runId < y.runId ? 1 : -1);

/** What the shelf shows, newest first. */
export function shelfOf(all: Pick<ReturnType<typeof useNights>, 'nights' | 'pair'>): { lid: NightDoc[]; kept: { chapterId: string; nights: NightDoc[] }[]; found: Set<string> } {
  const sorted = [...all.nights].sort(newest);
  const kept = new Map<string, NightDoc[]>();
  for (const n of sorted) if (onShelf(all.pair(n.runId))) kept.set(n.chapterId, [...(kept.get(n.chapterId) ?? []), n]);
  const order = (id: string): number => { const i = manifest.chapters.findIndex((c) => c.id === id); return i < 0 ? 99 : i; };
  return {
    lid: sorted.filter((n) => underLid(all.pair(n.runId))).slice(0, MOST),
    kept: [...kept].map(([chapterId, nights]) => ({ chapterId, nights })).sort((x, y) => order(y.chapterId) - order(x.chapterId)),
    found: new Set(all.nights.flatMap((n) => (n.camp ? [n.camp.comboId] : []))),
  };
}
export const chapterStar = (id: string): string => manifest.chapters.find((c) => c.id === id)?.title ?? '';

function Part({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5" aria-label={title}>
      <header><h2 className="font-display text-xl leading-tight font-semibold">{title}</h2><p className="text-sm text-ink-2">{sub}</p></header>
      {children}
    </section>
  );
}
function Page({ night, tag, onOpen }: { night: NightDoc; tag?: string; onOpen(): void }) {
  return (
    <button type="button" onClick={onOpen} className="flex min-h-14 w-full flex-col items-start gap-1 rounded-card border-2 border-line bg-surface px-4 py-3 text-left">
      <span className="text-sm text-ink-2">⭐ {[regionName(night.regionId), chapterStar(night.chapterId)].filter(Boolean).join(' · ')}</span>
      <span className="font-display text-base leading-snug font-semibold wrap-anywhere">{night.prompt.text}</span>
      {tag && <span className="rounded-pill bg-adventure-soft px-2.5 py-0.5 text-sm font-bold">{tag}</span>}
    </button>
  );
}

function Tile({ id, found }: { id: string; found: boolean }) {
  const [a, b] = id.split('+') as [ActionId, ActionId];
  const combo = COMBOS[id]!;
  const names = { first: ACTION_COPY[a].name, second: ACTION_COPY[b].name };
  return (
    <li className={found ? 'flex flex-col gap-1 rounded-card border-2 border-line bg-surface p-3' : 'flex flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed border-line-strong p-3'} data-found={found || undefined}>
      <span className={found ? 'text-xl' : 'text-2xl opacity-70'} aria-hidden="true">{ACTION_COPY[a].icon}{found ? ' ' : ' + '}{ACTION_COPY[b].icon}</span>
      {found ? (
        <><span className="font-display leading-tight font-semibold wrap-anywhere">{combo.name}</span><span className="text-sm leading-snug text-ink-2 wrap-anywhere">{combo.lines[0]}</span></>
      ) : <span className="oh-sr">{a === b ? t('shelf.unfound.twice', names) : t('shelf.unfound', names)}</span>}
    </li>
  );
}

export function Shelf() {
  const nav = useNav();
  const partner = usePartner();
  const all = useNights();
  const { lid, kept, found } = shelfOf(all);
  const at = (n: NightDoc): string => `/${n.kind === 'festival' ? 'evening' : 'r'}/${encodeURIComponent(n.runId)}`;
  return (
    <RpgScreen title={t('title.shelf')} back={rpgLinks.hub()} actions={<Button variant="ghost" size="sm" onClick={() => nav.open('rpg-hub', '/settings')}>{t('shelf.depth')}</Button>}>
      <div className="flex flex-col gap-7 pb-4">
        {all.loading ? <div className="flex flex-col gap-3" role="status"><Skeleton variant="card" height={84} /><Skeleton variant="card" height={84} /></div> : (
          <>
            {!lid.length && !kept.length && (
              <div className="flex flex-col items-center gap-2 py-4 text-center"><span className="text-5xl" aria-hidden="true">🫖</span><p className="font-display text-lg">{t('shelf.empty')}</p></div>
            )}
            {lid.length > 0 && (
              <Part title={t('shelf.lid')} sub={t('shelf.lid.sub')}>
                {lid.map((n) => <Page key={n.runId} night={n} tag={all.pair(n.runId).mine ? t('shelf.mine') : t('shelf.theirs', { partner: partner?.name ?? t('fray') })} onOpen={() => nav.go(at(n))} />)}
              </Part>
            )}
            {kept.length > 0 && (
              <Part title={t('shelf.kept')} sub={t('shelf.kept.sub')}>
                {kept.map(({ chapterId, nights }) => (
                  <div key={chapterId} className="flex flex-col gap-2">
                    <h3 className="font-display font-semibold text-ink-2">{chapterStar(chapterId)}</h3>
                    {nights.map((n) => <Page key={n.runId} night={n} onOpen={() => nav.go(`/night/${encodeURIComponent(n.runId)}`)} />)}
                  </div>
                ))}
              </Part>
            )}
          </>
        )}
        <Part title={t('shelf.book')} sub={`${t('shelf.book.sub')} ${t('shelf.found', { n: found.size })}`}>
          <ul className="grid grid-cols-2 gap-2.5">{COMBO_IDS.map((id) => <Tile key={id} id={id} found={found.has(id)} />)}</ul>
        </Part>
      </div>
    </RpgScreen>
  );
}
