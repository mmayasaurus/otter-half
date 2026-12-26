import type { JSX } from 'react';
import { Button, cx } from '@/core/ui';
import { T } from '../content/lines';
import { say } from '../say';
import { useFishing, type LandNews, type Tag } from '../state/useFishing';
import { FishArt } from './FishArt';
import { useMaterialName } from './parts';

const TAGS: Record<Tag, (hero: string) => string> = {
  book: () => say(T.tagBook), both: () => say(T.tagBoth), first: (hero) => say(T.tagFirst, { hero }), best: (hero) => say(T.tagBest, { hero }),
};
/** What came up. Not a dialog: the thumb below it casts again. */
export function LandingCard({ news, onPin, onPage }: { news: LandNews; onPin(): void; onPage(): void }): JSX.Element {
  const f = useFishing();
  const material = useMaterialName();
  const { entry: { def }, plan: { mm }, tags } = news;
  const [stamp, ...rest] = tags;
  return (
    <section aria-label={def.name} data-nopress className={cx('pointer-events-auto relative rounded-card border-2 border-line-strong bg-surface px-4 pt-3 pb-2 shadow-card', tags.includes('book') ? 'fish-shake' : 'fish-card')}>
      <div className="flex items-center gap-3">
        <div className="shrink-0 rounded-control bg-adventure-soft px-1.5 py-2.5"><FishArt id={def.id} size={96} /></div>
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight font-semibold">{def.name}</h2>
          {mm !== null && <p className="nums font-bold text-ink-2">{f.settings.size(mm)}</p>}
          {stamp && <p className="fish-stamp mt-1 inline-block rounded-control border-2 border-accent px-2 py-0.5 text-sm leading-tight font-extrabold text-accent">{TAGS[stamp](f.me.name)}</p>}
        </div>
      </div>
      <p className="mt-2 leading-snug text-ink-2">{def.desc}</p>
      {rest.map((t) => <p key={t} className="mt-1 leading-snug font-bold">{TAGS[t](f.me.name)}</p>)}
      {news.parcels.flatMap((p) => Object.entries(p.mats)).map(([id, n]) => <p key={id} className="mt-1 text-sm font-bold text-ink-2">{say(T.intoCrate, { n, thing: material(id) })}</p>)}
      <div className="mt-1 flex items-center gap-2">
        <Button variant="secondary" onClick={onPin}>{say(T.pinIt)}</Button>
        <Button variant="ghost" onClick={onPage}>{say(T.seePage)}</Button>
      </div>
    </section>
  );
}
