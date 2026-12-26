// The lobby (spec 3.1): what needs me, something to start, and everything we have caught so far.
import { useCallback, useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Settings2, Star, Tags, Timer } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { useStats } from '@/core/services';
import { Button, Card, EmptyState, IconButton, ListRow, PartnerGate, Screen, Section, SegmentedControl, Sheet, Skeleton, formatDay } from '@/core/ui';
import { DuoSettings, useBothPlayedTally } from '@/kits/word-duo-kit';
import { OwnerBadge, VouchInbox, WordPrefsSection, useHowTo } from '@/kits/word-play-kit';
import { CLOCKS, MODULE_ID, OPEN_CASTS_MAX, PAST_SHOWN } from '../config';
import { t } from '../data/strings';
import { urgency } from '../logic/phase';
import { HowTo, RoundPips, StyleBadge, clockLabel } from '../parts/bits';
import { NextButton, useStatusLines } from '../parts/next';
import { tallyOf, useCast, useCasts, useCustomCats, usePacks, useSetup, useStars } from '../store';
import type { CastView } from '../store';
import type { GameDoc } from '../types';
import { Setup } from './Setup';

function CastCard({ cast, done }: { cast: CastView; done: readonly Doc<GameDoc>[] }) {
  const lines = useStatusLines(cast);
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <StyleBadge style={cast.game.style} />
          <span className="text-sm text-ink-2">{clockLabel(cast.game.secs)} · {formatDay(cast.game.at)}</span>
        </div>
        <RoundPips cast={cast} />
      </div>
      <p className="mt-3 leading-snug font-bold text-balance text-ink">{lines[0]}</p>
      {lines[1] && <p className="text-sm text-ink-2">{lines[1]}</p>}
      <NextButton cast={cast} done={done} block className="mt-3" />
    </Card>
  );
}

/** Tells the list how urgent its cast is, so the list can put it in its place. */
function CastSlot({ id, order, done, onOrder }: { id: string; order: number; done: readonly Doc<GameDoc>[]; onOrder: (id: string, order: number) => void }) {
  const state = useCast(id);
  const now = state.status === 'ready' ? urgency(state.cast.action) : order;
  useEffect(() => onOrder(id, now), [onOrder, id, now]);
  if (state.status === 'loading') return <Skeleton lines={3} />;
  return state.status === 'ready' ? <CastCard cast={state.cast} done={done} /> : null;
}

function OpenCasts({ open, done }: { open: readonly Doc<GameDoc>[]; done: readonly Doc<GameDoc>[] }) {
  const [orders, setOrders] = useState<Readonly<Record<string, number>>>({});
  const onOrder = useCallback((id: string, order: number) => setOrders((all) => (all[id] === order ? all : { ...all, [id]: order })), []);
  const of = (id: string) => orders[id] ?? 0;
  return (
    <div className="flex flex-col gap-3">
      {[...open].sort((a, b) => of(a.id) - of(b.id)).map((d) => <CastSlot key={d.id} id={d.id} order={of(d.id)} done={done} onOrder={onOrder} />)}
    </div>
  );
}

function resultLine({ style, final }: GameDoc, me: Member, partner: Member): string {
  if (!final) return '';
  return style === 'net' ? t('final.matches', { n: final.matches }) : `${me.name} ${final.totals[me.id] ?? 0} · ${partner.name} ${final.totals[partner.id] ?? 0}`;
}

function PastCasts({ done, me, partner }: { done: readonly Doc<GameDoc>[]; me: Member; partner: Member }) {
  const nav = useNav();
  const [all, setAll] = useState(false);
  return (
    <Section title="Past catches">
      <Card padded={false}>
        {(all ? done : done.slice(0, PAST_SHOWN)).map(({ id, data }) => (
          <ListRow
            key={id} leading={data.style === 'clash' ? '💥' : '🫧'} title={resultLine(data, me, partner)}
            subtitle={`${t(`style.${data.style}`)} · ${formatDay(data.doneAt ?? data.at)}`} chevron onClick={() => nav.go(`/g/${id}/final`)}
          />
        ))}
      </Card>
      {!all && done.length > PAST_SHOWN && <Button variant="ghost" block className="mt-2" iconRight={ChevronDown} onClick={() => setAll(true)}>Show all</Button>}
    </Section>
  );
}

function TallyCard({ done, me, partner }: { done: readonly Doc<GameDoc>[]; me: Member; partner: Member }) {
  const { h2h } = useStats(MODULE_ID);
  const { days } = useBothPlayedTally(MODULE_ID);
  const tally = tallyOf(done, me.id);
  const facts: [string, string | number][] = [
    ['Casts finished', tally.casts],
    ['Matches', tally.matches],
    ...(tally.bestClash === null ? [] : [['Your best Clash', tally.bestClash] as [string, number]]),
    ...(tally.bestNet === null ? [] : [['Best Same Net', `${tally.bestNet} of 18`] as [string, string]]),
    ...(tally.sweeps === 0 ? [] : [['Sweeps', tally.sweeps] as [string, number]]),
  ];
  const played = h2h.me + h2h.partner + h2h.draws;
  return (
    <Section title="Tally">
      <Card tone="good">
        {played > 0 && (
          <p className="nums mb-3 text-center font-display text-lg font-bold text-ink">
            {me.name} {h2h.me} – {h2h.partner} {partner.name}
            {h2h.draws > 0 && <span className="block font-sans text-sm font-semibold text-ink-2">and {h2h.draws} dead level</span>}
          </p>
        )}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt className="text-sm text-ink-2">{name}</dt>
              <dd className="nums font-display text-xl font-bold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-sm text-ink-2">
          <span className="font-bold text-ink">Really?s raised</span>
          {[me, partner].map((m) => (
            <span key={m.id} className="nums inline-flex items-center gap-1.5"><OwnerBadge owner={m.id} size="xs" />{m.name} {tally.reallys[m.id] ?? 0}</span>
          ))}
        </div>
        {days > 0 && <p className="mt-3 text-sm font-semibold text-ink-2">{t('lobby.bothDays', { n: days })}</p>}
      </Card>
    </Section>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNav();
  const [setup, saveSetup] = useSetup();
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-6">
        <div>
          <p className="mb-2 font-bold text-ink">Usual clock</p>
          <SegmentedControl
            label="Usual clock" value={setup.secs} options={CLOCKS.map((secs) => ({ value: secs, label: clockLabel(secs) }))}
            onChange={(secs) => saveSetup({ ...setup, secs })}
          />
        </div>
        <WordPrefsSection />
        <DuoSettings />
        <Button variant="secondary" block icon={Tags} onClick={() => nav.go('/cats')}>Categories</Button>
      </div>
    </Sheet>
  );
}

export function Lobby({ setup }: { setup: boolean }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { open, done, any, loading } = useCasts();
  const { stars } = useStars();
  const { cats } = useCustomCats();
  const { book } = usePacks();
  const howTo = useHowTo(MODULE_ID);
  const [settings, setSettings] = useState(false);
  const full = open.length >= OPEN_CASTS_MAX;
  const builtIn = book ? Object.values(book.cats).reduce((n, list) => n + list.length, 0) : null;
  const castButton = <Button block size="lg" icon="🎣" disabled={full} onClick={() => nav.go('/new')}>{t('btn.cast')}</Button>;

  return (
    <Screen
      title="Quick Catch" subtitle={t('lobby.tagline')}
      actions={
        <>
          <IconButton label="How to play" icon={BookOpen} onClick={howTo.show} />
          <IconButton label="Settings" icon={Settings2} onClick={() => setSettings(true)} />
        </>
      }
    >
      <div className="mx-auto flex max-w-lg flex-col gap-5">
        <div className="empty:hidden"><VouchInbox /></div>
        {loading ? <Skeleton lines={5} /> : (
          <>
            {!any && <EmptyState icon="🎣" title={t('empty.casts.title')} body={t('empty.casts.body')} action={partner ? castButton : undefined} />}
            {!partner && <PartnerGate compact title="Casting takes two">{null}</PartnerGate>}
            {partner && open.length > 0 && <Section title="Your casts"><OpenCasts open={open} done={done} /></Section>}
            {partner && any && (
              <div>
                {castButton}
                {full && <p role="status" className="mt-2 text-center text-sm font-semibold text-ink-2">{t('lobby.full')}</p>}
              </div>
            )}
          </>
        )}
        <Card padded={false}>
          <ListRow leading={<Timer size={22} aria-hidden="true" />} title={t('btn.practice')} subtitle={t('lobby.practice')} chevron onClick={() => nav.go('/practice')} />
          <ListRow leading={<Tags size={22} aria-hidden="true" />} title="Categories" subtitle={builtIn === null ? undefined : t('lobby.cats', { n: builtIn, k: cats.length })} chevron onClick={() => nav.go('/cats')} />
          <ListRow leading={<Star size={22} aria-hidden="true" />} title="Keepers" subtitle={stars.length > 0 ? `${stars.length} on the wall` : t('empty.keepers.title')} chevron onClick={() => nav.go('/keepers')} />
        </Card>
        {partner && done.length > 0 && <PastCasts done={done} me={me} partner={partner} />}
        {partner && done.length > 0 && <TallyCard done={done} me={me} partner={partner} />}
      </div>
      <Setup open={setup} onClose={nav.back} full={full} />
      <HowTo open={howTo.open && !setup} onClose={howTo.hide} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
