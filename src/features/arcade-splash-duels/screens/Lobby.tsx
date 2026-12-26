// The splash pool's front door: the kit's lobby with our hero, recent series and the sit-out sheet (spec 3.1).
import { useEffect, useState } from 'react';
import { Droplets } from 'lucide-react';
import { motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { useMe, usePartner, usePresence } from '@/core/sdk';
import { Badge, Button, Card, ListRow, OtterAvatar, Section, Sheet, Switch } from '@/core/ui';
import { ArcadeLobby } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { CARDS } from '../content/cards';
import { COPY, fill } from '../content/copy';
import { tidySave } from '../data/useGauntletSave';
import { myHalf, usePrefs, useSeriesDocs } from '../data/useSeriesDocs';
import { describeComfort } from '../logic/ease';
import { MAX_SIT_OUT } from '../logic/lineup';
import type { SeriesView } from '../logic/series';
import { SPLASH_IDS } from '../logic/splashes';
import { GAME_ID, VARIANT_ID } from '../logic/types';
import { Sprat } from '../ui/art';
import { HOW_TO } from '../ui/frame';
import { PEBBLE_LOOK } from '../ui/sides';

const RECENT = 5;

function Hero() {
  const me = useMe();
  const partner = usePartner();
  const calm = useCalmEffects();
  return (
    <div className="relative h-44 overflow-hidden rounded-card border-2 border-cove/30 bg-cove-soft" data-testid="sd-hero" aria-hidden="true">
      <svg viewBox="0 0 360 176" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full text-cove">
        <path d="M0 116q30-12 60 0t60 0 60 0 60 0 60 0 60 0v60H0Z" fill="currentColor" opacity=".18" />
        <path d="M0 136q30-10 60 0t60 0 60 0 60 0 60 0 60 0v40H0Z" fill="currentColor" opacity=".25" />
        <g fill="none" stroke="currentColor" strokeWidth="3"><ellipse cx="180" cy="142" rx="30" ry="7" opacity=".7" /><ellipse cx="180" cy="142" rx="58" ry="14" opacity=".45" /><ellipse cx="180" cy="142" rx="88" ry="21" opacity=".25" /></g>
      </svg>
      <div className="absolute bottom-1 left-3"><OtterAvatar look={me.otter} size={112} mood="excited" /></div>
      <div className="absolute bottom-1 right-3 -scale-x-100"><OtterAvatar look={partner?.otter ?? PEBBLE_LOOK} size={112} mood={partner ? 'happy' : 'calm'} /></div>
      <motion.div
        className="absolute left-1/2 top-4 w-24" style={{ marginLeft: -48 }}
        animate={calm ? { y: 14, rotate: -14 } : { y: [70, 6, 6, 70], rotate: [-34, -14, 4, 34], opacity: [0, 1, 1, 0] }}
        transition={calm ? { duration: 0 } : { duration: 1.5, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
      >
        <Sprat className="w-full" />
      </motion.div>
    </div>
  );
}

const DAY_NAME = new Intl.DateTimeFormat('en', { weekday: 'short' });

function RecentRow({ view, onPickUp }: { view: SeriesView; onPickUp: () => void }) {
  const me = useMe();
  const partner = usePartner();
  const when = DAY_NAME.format(view.startedAt);
  const scores = { a: view.a, b: view.b };
  if (view.status === 'open') return <div data-testid="sd-recent-open"><ListRow title={fill(COPY.recent.open, scores)} subtitle={when} onClick={onPickUp} chevron /></div>;
  if (view.status === 'unfinished') return <ListRow title={`${when} · ${fill(COPY.recent.unfinished, scores)}`} />;
  return <div data-testid="sd-recent"><ListRow title={`${when} · ${me.name} ${view.a}, ${partner?.name ?? ''} ${view.b}`} trailing={view.a === view.b ? <Badge>🪢</Badge> : undefined} /></div>;
}

function SitOuts({ open, onClose, prefs }: { open: boolean; onClose: () => void; prefs: ReturnType<typeof usePrefs> }) {
  const partner = usePartner();
  const { mine, theirs, pool, toggle } = prefs;
  const full = mine.sitOut.length >= MAX_SIT_OUT;
  return (
    <Sheet open={open} onClose={onClose} title={COPY.sitOut.title} description={COPY.sitOut.body} tone="play">
      <div className="flex flex-col gap-3" data-testid="sd-sitout-sheet">
        <Card variant="outline" padded={false}>
          {SPLASH_IDS.map((id) => {
            const me = mine.sitOut.includes(id);
            const them = theirs.sitOut.includes(id);
            const who = me && them ? COPY.sitOut.both : me ? COPY.sitOut.mine : them ? fill(COPY.sitOut.theirs, { name: partner?.name ?? '' }) : COPY.sitOut.on;
            return (
              <div key={id} className="border-t border-line px-4 py-1.5 first:border-t-0" data-testid={`sd-sit-${id}`} data-in={pool.includes(id)}>
                <Switch label={`${CARDS[id].icon} ${CARDS[id].title}`} description={who} value={!me} disabled={!me && full} onChange={() => toggle(id)} />
              </div>
            );
          })}
        </Card>
        <p className="font-bold" role="status">{fill(COPY.sitOut.count, { n: pool.length })}{full && ` · ${COPY.sitOut.full}`}</p>
        <p className="text-sm text-ink-2">{COPY.sitOut.note}</p>
      </div>
    </Sheet>
  );
}

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = usePresence();
  const series = useSeriesDocs();
  const prefs = usePrefs();
  const [sheet, setSheet] = useState<'sit' | 'away' | null>(null);

  // Housekeeping, once per visit and only on what is mine.
  const { loading, mine } = series;
  const [tidied, setTidied] = useState(false);
  useEffect(() => {
    if (loading || tidied) return;
    setTidied(true);
    myHalf.tidy(me.id, mine);
    tidySave(me.id);
  }, [loading, tidied, mine, me.id]);
  const { publish } = prefs;
  useEffect(() => {
    publish();
  }, [publish]);

  const away = !!partner && !online;
  const out = prefs.pool.length < SPLASH_IDS.length ? SPLASH_IDS.filter((id) => !prefs.pool.includes(id)).map((id) => CARDS[id].title).join(', ') : COPY.sitOut.none;
  const close = (): void => setSheet(null);
  return (
    <>
      <ArcadeLobby
        gameId={GAME_ID} hero={<Hero />} howTo={HOW_TO} describeComfort={describeComfort}
        modes={[
          { id: 'live', title: COPY.modes.live.title, blurb: away ? COPY.modes.liveAway : COPY.modes.live.blurb, model: 'live-versus', needsPartnerOnline: !away, onSelect: () => (away ? setSheet('away') : nav.go('/live')) },
          { id: 'gauntlet', title: COPY.modes.gauntlet.title, blurb: COPY.modes.gauntlet.blurb, model: 'async-duel', variantId: VARIANT_ID, needsPartner: false, onSelect: () => nav.go('/gauntlet') },
          { id: 'practice', title: COPY.modes.practice.title, blurb: COPY.modes.practice.blurb, model: 'solo', onSelect: () => nav.go('/practice') },
        ]}
        extras={(
          <>
            {partner && (
              <Section title={COPY.recent.title}>
                <Card padded={false} data-testid="sd-recent-list">
                  {series.views.length === 0 ? <p className="p-4 text-ink-2">{COPY.recent.empty}</p>
                    : series.views.slice(0, RECENT).map((v) => <RecentRow key={v.sid} view={v} onPickUp={() => (away ? setSheet('away') : nav.go('/live'))} />)}
                </Card>
              </Section>
            )}
            <Card padded={false} data-testid="sd-sitout"><ListRow leading={<Droplets size={20} />} title={COPY.sitOut.row} subtitle={out} onClick={() => setSheet('sit')} chevron /></Card>
          </>
        )}
      />
      <SitOuts open={sheet === 'sit'} onClose={close} prefs={prefs} />
      <Sheet open={sheet === 'away'} onClose={close} title={COPY.away.title} description={fill(COPY.away.body, { name: partner?.name ?? '' })} tone="play">
        <div className="flex flex-col items-center gap-3" data-testid="sd-away">
          <OtterAvatar look={partner?.otter} size={96} mood="sleepy" />
          <Button block size="lg" onClick={() => nav.go('/practice')}>{COPY.away.practice}</Button>
          <Button block size="lg" variant="secondary" onClick={() => nav.go('/gauntlet')}>{COPY.away.gauntlet}</Button>
          <Button block variant="ghost" onClick={() => nav.go('/live')}>{COPY.away.wait}</Button>
        </div>
      </Sheet>
    </>
  );
}
