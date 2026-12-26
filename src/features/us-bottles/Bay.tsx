// / — the bay: what has been left for me, on the water. No counts, no backlog.
import { useMemo, useState, type ReactElement } from 'react';
import { ChevronRight, Settings as Gear } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, IconButton, OtterAvatar, Screen, Sheet, Skeleton } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { Bottle, BottleArt } from './Bottle';
import { BAY_CAPTIONS, NOT_YET_LINES } from './copy';
import { LIMITS, metaOf, routes, type Bottle as BottleRow } from './model';
import { pickLine, sameWords, type BayPlace } from './logic';
import { OpenBottle, ruleLine } from './NoteView';
import { MainTabs } from './Paper';
import { Driftwood, Horizon, Pool } from './Tide';
import { useBay, useBayNews, useNotesLoading, useSeenNotices, type Us } from './useNotes';
import { useCapsuleLine } from './useYear';

const LOOK = { ready: { size: 96, clamp: 1, cols: 'grid-cols-3' }, whenever: { size: 76, clamp: 3, cols: 'grid-cols-3' }, onTheWay: { size: 60, clamp: 2, cols: 'grid-cols-4' } } as const;

export function Bay({ us }: { us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const { pendingWrites } = useConnection();
  const groups = useBay(us.today, us.myTz);
  const loading = useNotesLoading();
  const capsuleLine = useCapsuleLine(us);
  const [wide, setWide] = useState<Partial<Record<BayPlace, boolean>>>({});
  const [peek, setPeek] = useState<BottleRow | null>(null);
  const [peeking, setPeeking] = useState(false);
  const [openId, setOpenId] = useState<string>();
  const [opening, setOpening] = useState(false);

  const news = useBayNews(groups, !loading, us.name, (kind) => {
    if (kind === 'turned') sfx.play('notify', { volume: 0.5 });
    else {
      sfx.play('splash', { volume: 0.4 });
      haptics.tap();
    }
  });
  const ids = useMemo(() => [...groups.ready, ...groups.whenever, ...groups.onTheWay].map((e) => e.id), [groups]);
  useSeenNotices(ids, { whenFrom: groups.whenever.length ? us.partner?.id : undefined, today: us.today });
  const empty = !loading && ids.length === 0;

  const press = (e: BottleRow, place: BayPlace): void => {
    haptics.tap();
    if (place === 'onTheWay') {
      setPeek(e);
      setPeeking(true);
    } else {
      setOpenId(e.id);
      setOpening(true);
    }
  };
  const group = (place: BayPlace): ReactElement | null => {
    const all = groups[place];
    if (!all.length) return null;
    const { size, clamp, cols } = LOOK[place];
    const shown = wide[place] ? all : all.slice(0, LIMITS.groupSize);
    return (
      <section key={place} className="relative px-3 pt-4 pb-3" data-group={place}>
        <h2 className="mb-1 text-center"><span className="ub-caption">{BAY_CAPTIONS[place]}</span></h2>
        <div className={`grid ${cols} items-start justify-items-center gap-x-2 gap-y-5`}>
          {shown.map((e) => {
            const line = ruleLine(e, us);
            return (
              <Bottle key={e.id} id={e.id} kind={place} size={size} clamp={clamp} label={e.label} line={sameWords(line, e.label) || line.startsWith(e.label.replace(/…$/, '')) ? undefined : line}
                sticker={metaOf(e).st} fresh={news.fresh.get(e.id)} name={`Bottle from ${us.name}: ${e.label}. ${line}.`} onPress={() => press(e, place)} />
            );
          })}
        </div>
        {place === 'whenever' && <div className="mt-3"><Driftwood /></div>}
        {all.length > shown.length && <div className="mt-2 text-center"><Button variant="ghost" size="sm" onClick={() => setWide((w) => ({ ...w, [place]: true }))}>Show the rest</Button></div>}
      </section>
    );
  };

  return (
    <Screen title={<span className="inline-flex items-center gap-2">Bottle Notes <SyncWave pending={pendingWrites > 0} /></span>} padded={false}
      actions={<IconButton label="Bottle Notes settings" icon={Gear} onClick={() => nav.go(routes.settings)} />}
      headerExtra={<MainTabs value="/" />}
      footer={(
        <div className="flex gap-2">
          <Button className="min-w-0 flex-1 px-2" onClick={() => nav.go(routes.fresh)}>Write a bottle</Button>
          <Button className="min-w-0 flex-1 px-2" variant="secondary" onClick={() => nav.go(routes.stash)}>Open-when stash</Button>
        </div>
      )}>
      <div className="ub-sea" data-still={still ? '' : undefined}>
        <Horizon behindRock={ids.length > 0 && us.partner ? <OtterAvatar look={us.partner.otter} size={72} mood="happy" /> : undefined} />
        <p className="sr-only" role="status" aria-live="polite">{news.said}</p>
        {loading && (
          <div className="grid grid-cols-3 justify-items-center gap-3 px-4 pt-10" aria-hidden="true">
            {[0, 1, 2].map((i) => <Skeleton key={i} width={62} height={104} style={{ borderRadius: '26px 26px 18px 18px' }} />)}
          </div>
        )}
        {empty && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-8 text-center">
            <div className="mb-1 flex flex-col items-center">
              <span className="ub-floating-otter"><span className="inline-block -rotate-[62deg]"><OtterAvatar look={us.me.otter} size={124} mood="sleepy" /></span></span>
              <Pool className="-mt-16" />
            </div>
            <h2 className="font-display text-2xl">The bay's calm</h2>
            <p className="max-w-72 text-ink-2">
              {us.partner ? `Nothing bobbing just now. Bottles ${us.name} leaves for you will float in here.`
                : 'When your partner joins the Raft, their bottles will float in here. You can already write some for them.'}
            </p>
          </div>
        )}
        {(['ready', 'whenever', 'onTheWay'] as const).map(group)}
        {!loading && (
          <div className="mt-auto px-4 pt-6 pb-5">
            <button type="button" onClick={() => nav.go(routes.capsules)}
              className="flex min-h-14 w-full items-center gap-3 rounded-card bg-surface px-4 py-2 text-left text-ink shadow-card transition-transform active:scale-[0.98]">
              <span aria-hidden="true" className="text-2xl">🏺</span>
              <span className="min-w-0 flex-1"><span className="block font-display text-lg leading-tight">Capsules</span><span className="block text-sm text-ink-2">{capsuleLine}</span></span>
              <ChevronRight size={18} aria-hidden="true" className="text-ink-3" />
            </button>
          </div>
        )}
      </div>
      <OpenBottle id={openId} open={opening} us={us} onClose={() => setOpening(false)} />
      <Sheet open={peeking} onClose={() => setPeeking(false)} title="Not yet">
        {peek && (
          <div className="flex flex-col items-center gap-2 pb-2 text-center">
            <BottleArt id={peek.id} size={104} sticker={metaOf(peek).st} />
            <p className="font-display text-xl text-balance">{peek.label}</p>
            <p className="text-ink-2">From {us.name}</p>
            <p className="font-bold">{ruleLine(peek, us)}</p>
            <p className="text-ink-2">{pickLine(peek.id, 'not-yet', NOT_YET_LINES)}</p>
            <Button block className="mt-3" onClick={() => setPeeking(false)}>Okay</Button>
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
