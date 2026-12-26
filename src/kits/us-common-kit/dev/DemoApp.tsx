// Every part of the kit on one page, live and synced. Used by the demo page and by e2e.play.mjs.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { day, useInbox } from '@/core/services';
import { Button, Card, ListRow, Spinner, UiRoot } from '@/core/ui';
import {
  CARE_CURRENTS, SKY_KINDS, STICKERS, SkyBadge, SkyGlyph, Sticker, SyncWave, ThanksStamp, ThreadButton, ReactionRow, RefChip, TwoSkies,
  ProfileSheet, useTogetherProfile, zoneClock, WaveButton, WaveLanding, WhoChips, WhoDot, CurrentChips, canHandoff, clearSky, daysTogether, giveThanks, handoff, keep, moment,
  nextMilestone, saveKeyDate, setMySide, setSky, timeForBoth, unkeep, useHandoff, useIsKept, useKeepsakes, useKeyDates, useThanks, useUs,
  useUsNumbers, whoName,
  type CareCurrent, type SkyKind, type UsRef, type Who,
} from '../index';

export const PICNIC: UsRef = { module: 'us-lists', kind: 'demo', id: 'picnic', title: 'Picnic at the old pier', emoji: '🧺' };
const ABSENT: UsRef = { module: 'us-demo-absent', kind: 'date', id: 'x', title: 'Something from a feature that is not here' };
const job = (id: string, title: string): UsRef => ({ module: 'us-lists', kind: 'job', id, title, emoji: '🧽' });

const query = new URLSearchParams(window.location.search);
const only = query.get('only')?.split(',').filter(Boolean) ?? [];

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  if (only.length && !only.includes(id)) return null;
  return (
    <section id={id} data-part={id} className="flex flex-col gap-3">
      <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

export function DemoApp({ partnerLink }: { partnerLink: string | null }) {
  const session = useSession();
  return (
    <>
      {session.status === 'ready' ? <Page partnerLink={partnerLink} /> : <div className="grid h-dvh place-items-center"><Spinner /></div>}
      <UiRoot />
    </>
  );
}

function Page({ partnerLink }: { partnerLink: string | null }) {
  const us = useUs();
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.documentElement.dataset.ohReady = 'true';
    scroller.current?.scrollTo(0, Number(query.get('y') ?? 0));
  }, []);
  return (
    <div ref={scroller} data-tone="together" className="h-dvh overflow-y-auto overflow-x-hidden bg-bg text-ink">
      <WaveLanding />
      <main className="mx-auto flex max-w-lg flex-col gap-8 px-4 py-6">
        <header>
          <h1 className="font-display text-2xl font-semibold">Together Common</h1>
          <p className="text-sm text-ink-2">
            Signed in as {us.me.name}{us.partner ? `, with ${us.partner.name}` : ', on your own so far'}.{' '}
            {partnerLink ? <a className="font-bold text-primary underline" href={partnerLink} target="_blank" rel="noreferrer">Open the other phone</a> : null}
          </p>
        </header>
        <WhoPart />
        <RefsPart />
        <ThanksPart />
        <SkyPart />
        <Part id="waves" title="Waves">
          <Card className="flex flex-wrap items-center gap-2"><WaveButton about={PICNIC} /><WaveButton variant="ghost" label="Just hi" presets={['wave', 'splash']} /></Card>
        </Part>
        <SkiesPart />
        <KeepPart />
        <MomentsPart />
        <ArtPart />
      </main>
    </div>
  );
}

function WhoPart() {
  const { me, partner } = useUs();
  const [who, setWho] = useState<Who>(me.id);
  return (
    <Part id="who" title="Mine, yours, ours">
      <Card className="flex flex-col gap-3">
        <WhoChips value={who} onChange={setWho} />
        <WhoChips value={who} onChange={setWho} size="sm" label="Whose is it? (small)" />
        <p className="flex flex-wrap gap-4 text-sm">
          {[me.id, partner?.id, 'both'].filter((w): w is Who => w != null).map((w) => <WhoDot key={w} who={w} label />)}
          <span>Chosen: {whoName(who, me, partner)}</span>
        </p>
      </Card>
    </Part>
  );
}

function RefsPart() {
  const { items } = useInbox();
  return (
    <Part id="refs" title="Comments and reactions">
      <Card className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2"><RefChip target={PICNIC} onPress={() => undefined} /><ThreadButton target={PICNIC} /></div>
        <ReactionRow target={PICNIC} />
        <div className="flex items-center justify-between gap-2"><RefChip target={ABSENT} size="sm" /><ThreadButton target={ABSENT} compact /></div>
        <ul aria-label="Inbox" className="text-sm text-ink-2">{items.map((item) => <li key={item.id}>{item.title}</li>)}</ul>
      </Card>
    </Part>
  );
}

function ThanksPart() {
  const { me, partner } = useUs();
  const [current, setCurrent] = useState<CareCurrent>();
  const notes = useThanks({ kind: 'note' });
  // Demo jobs are named by who did them, so both phones agree on the refs.
  const mine = job(`by-${me.id}`, `${me.name} washed up`);
  const theirs = partner ? job(`by-${partner.id}`, `${partner.name} fixed the shelf`) : null;
  return (
    <Part id="thanks" title="Thanks">
      <Card className="flex flex-col gap-2">
        {theirs && partner ? <div data-job="theirs"><p className="font-bold">{theirs.title}</p><ThanksStamp about={theirs} to={partner.id} /></div> : null}
        <div data-job="mine"><p className="font-bold">{mine.title}</p><ThanksStamp about={mine} to={me.id} /></div>
        {theirs && partner ? <ListRow title={theirs.title} trailing={<ThanksStamp about={theirs} to={partner.id} compact />} /> : null}
        <CurrentChips value={current} onChange={setCurrent} />
        {partner ? (
          <Button
            variant="secondary"
            onClick={() => void giveThanks({ kind: 'note', to: partner.id, text: `Thank you for being ${current ? CARE_CURRENTS[current].label.toLowerCase() : 'you'}`, current, holdForJarDay: true })}
          >
            Drop a note in the jar
          </Button>
        ) : null}
        <ul className="text-sm text-ink-2">
          {notes.map((n) => <li key={n.id}>{n.sealed ? `Sealed until ${n.openDay}` : n.text}</li>)}
        </ul>
      </Card>
    </Part>
  );
}

function SkyPart() {
  const { me, partner } = useUs();
  return (
    <Part id="sky" title="Skies">
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <SkyBadge member={me.id} size="md" showEmpty />
          {partner ? <SkyBadge member={partner.id} size="md" /> : null}
          {partner ? <SkyBadge member={partner.id} /> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void setSky({ kind: 'foggy', help: 'space', note: 'Long week, nothing you did' })}>Put up fog</Button>
          <Button size="sm" variant="secondary" onClick={() => void setSky({ kind: 'sunny', away: { label: 'Long run', backAt: Date.now() + 2 * 3_600_000 } }, { tell: true })}>Off for a run</Button>
          <Button size="sm" variant="ghost" onClick={() => void clearSky()}>Clear</Button>
        </div>
      </Card>
    </Part>
  );
}

/** One zone per part of the world, to find one where it is the middle of the day whenever the demo is opened. */
const WORLD = ['Pacific/Honolulu', 'America/Los_Angeles', 'America/New_York', 'America/Sao_Paulo', 'Europe/Lisbon', 'Europe/Athens', 'Asia/Karachi', 'Asia/Bangkok', 'Asia/Tokyo', 'Pacific/Auckland'];
const zoneNear = (hour: number): string => [...WORLD].sort((x, y) => Math.abs(zoneClock(Date.now(), x).hour - hour) - Math.abs(zoneClock(Date.now(), y).hour - hour))[0];

function SkiesPart() {
  const { me, partner, profile } = useUs();
  const [, patch] = useTogetherProfile();
  const move = (mine: string, theirs: string) => patch({ places: { [me.id]: { tz: mine }, ...(partner ? { [partner.id]: { tz: theirs } } : {}) } });
  const [open, setOpen] = useState(false);
  const both = timeForBoth(Date.now());
  return (
    <Part id="skies" title="Two Skies and the profile">
      <TwoSkies />
      <TwoSkies compact />
      <Card className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-ink-2" data-apart={String(profile.apartMode)}>{both.mine} for me, {both.theirs} for them</span>
        <Button size="sm" onClick={() => setOpen(true)}>You two</Button>
        <Button size="sm" variant="secondary" onClick={() => move(zoneNear(13), zoneNear(13))}>Midday for both</Button>
        <Button size="sm" variant="secondary" onClick={() => move(zoneNear(18), zoneNear(1))}>Far apart</Button>
      </Card>
      <ProfileSheet open={open} onClose={() => setOpen(false)} />
    </Part>
  );
}

function KeepPart() {
  const { me, partner, profile, today } = useUs();
  const kept = useIsKept(PICNIC);
  const keepsakes = useKeepsakes();
  const dates = useKeyDates();
  const draft = useHandoff('new-event');
  const next = profile.togetherSince ? nextMilestone(profile.togetherSince, today) : null;
  return (
    <Part id="keep" title="Keepsakes, dates, handoffs">
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void (kept ? unkeep(PICNIC) : keep({ kind: 'date', day: today, title: PICNIC.title, by: 'both', source: PICNIC }))}>{kept ? 'Kept. Let it go' : 'Keep this'}</Button>
          {kept ? <Button size="sm" variant="secondary" onClick={() => void setMySide(PICNIC, `${me.name} remembers the gulls`)}>Add my side</Button> : null}
          <Button size="sm" variant="secondary" onClick={() => void saveKeyDate({ kind: 'countdown', title: 'Boat trip', day: day.add(today, 12), yearly: false, who: 'both', emoji: '⛵' })}>Add a date</Button>
          {canHandoff('us-calendar', 'new-event') ? <Button size="sm" variant="secondary" onClick={() => handoff({ to: 'us-calendar', action: 'new-event', draft: { title: PICNIC.title, minutes: 90, from: PICNIC } })}>Plan it</Button> : null}
        </div>
        {draft ? <p data-draft className="flex items-center gap-2 text-sm">Draft: {draft.draft.title}, {draft.draft.minutes} minutes <Button size="sm" variant="ghost" onClick={draft.done}>Done</Button></p> : null}
        <ul className="flex flex-col gap-1 text-sm" data-keepsakes>
          {keepsakes.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-2"><span className="font-bold">{k.title}</span><SyncWave pending={k.pending ?? false} />{Object.entries(k.sides ?? {}).map(([id, line]) => <span key={id} className="text-ink-2">{line}</span>)}</li>
          ))}
        </ul>
        <ul className="text-sm text-ink-2">{dates.map((d) => <li key={d.id}>{d.emoji} {d.title}, {d.day}</li>)}</ul>
        <p className="text-sm text-ink-2">{profile.togetherSince ? `${daysTogether(profile.togetherSince, today)} days together. Next: ${next?.label ?? 'nothing planned'}` : `${me.name}${partner ? ` and ${partner.name}` : ''}: set "together since" to see milestones.`}</p>
      </Card>
    </Part>
  );
}

function MomentsPart() {
  const { today } = useUs();
  const numbers = useUsNumbers();
  const shown = Object.entries(numbers).filter(([, n]) => n > 0);
  return (
    <Part id="moments" title="Moments and our numbers">
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => moment('question.pair', { key: today })}>Both answered</Button>
          <Button size="sm" variant="secondary" onClick={() => moment('ripple.sent')}>Sent a ripple</Button>
        </div>
        <ul data-numbers className="text-sm text-ink-2">{shown.length ? shown.map(([k, n]) => <li key={k}>{k}: {n}</li>) : <li>All at zero</li>}</ul>
      </Card>
    </Part>
  );
}

function ArtPart() {
  const [pending, setPending] = useState(true);
  return (
    <Part id="art" title="Art">
      <Card className="grid grid-cols-3 gap-4">
        {STICKERS.map((s) => <figure key={s.id} className="flex flex-col items-center gap-1 text-center text-xs text-ink-2"><Sticker id={s.id} /><figcaption>{s.label}</figcaption></figure>)}
        <figure className="flex flex-col items-center gap-1 text-xs text-ink-2"><Sticker id="from-a-newer-version" /><figcaption>Unknown id</figcaption></figure>
      </Card>
      <Card className="grid grid-cols-4 gap-4">
        {(Object.keys(SKY_KINDS) as SkyKind[]).map((k) => <figure key={k} className="flex flex-col items-center gap-1 text-xs text-ink-2"><SkyGlyph kind={k} size={48} /><SkyGlyph kind={k} size={20} /><figcaption>{SKY_KINDS[k].label}</figcaption></figure>)}
      </Card>
      <Card className="flex items-center gap-4"><SyncWave pending={pending} size={48} /><SyncWave pending={pending} /><Button size="sm" variant="secondary" onClick={() => setPending(!pending)}>{pending ? 'Land it' : 'Start again'}</Button></Card>
    </Part>
  );
}
