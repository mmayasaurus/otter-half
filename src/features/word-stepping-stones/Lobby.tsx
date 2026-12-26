// The lobby (spec 3.1): what waits for me, what waits for my partner, new crossings, practice and the history.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, Gift, HandHeart, Package, Settings2, Undo2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import {
  AvatarPair, Badge, Button, Card, IconButton, ListRow, Menu, PartnerGate, Screen, Section, SegmentedControl, Sheet, Skeleton, Switch, formatDay, toast,
} from '@/core/ui';
import { VouchInbox, WordPrefsSection } from '@/kits/word-play-kit';
import { TIER_HINT, TIER_NAME, banks, count, outcomeChip, stepsPar, t } from './copy';
import { useTossing } from './gifts';
import { HowTo } from './HowTo';
import { mailResult, mailStatus, takeBack } from './Mail';
import { foldTrail } from './meet';
import { GradeBadge, OfflineChip } from './parts';
import { LENGTHS, PUT_AWAY_MS, TIERS, crossingOfMail, gradeOf, readRun, soloKey } from './rules';
import type { Crossing, Grade, Len } from './rules';
import { LEN_SETTING } from './Solo';
import { mailOver, mayNudge, nudge, putAway, usePractice } from './store';
import type { Mail, RoundView, Stream } from './store';

const PAGE = 20;

function OurCard({ stream }: { stream: Stream }) {
  const { tally, rounds, partner } = stream;
  const record = useMemo(() => {
    const seen = rounds.filter((r) => r.outcome && r.flags.seenAt !== undefined);
    const won = (who: 'me' | 'them') => seen.filter((r) => r.outcome?.kind === 'win' && r.outcome.winner === who).length;
    return { any: seen.length > 0, me: won('me'), them: won('them'), step: seen.filter((r) => r.outcome?.kind === 'in-step').length };
  }, [rounds]);
  return (
    <Card tone="good" className="flex flex-col items-center gap-2 text-center">
      <AvatarPair size={56} />
      {tally.crossings === 0 ? <p className="font-bold text-ink-2">{t('noCrossings')}</p> : (
        <dl className="nums flex justify-center gap-8">
          {([[tally.crossings === 1 ? 'crossing' : 'crossings', tally.crossings], ['at par', tally.atPar]] as const).map(([label, n]) => (
            <div key={label} className="flex flex-col-reverse"><dt className="text-sm text-ink-2">{label}</dt><dd className="font-display text-2xl leading-tight font-bold text-ink">{n}</dd></div>
          ))}
        </dl>
      )}
      {record.any && partner && (
        <p className="nums font-display font-bold text-ink">You {record.me} · In step {record.step} · {partner.name} {record.them}</p>
      )}
    </Card>
  );
}

const Small = ({ x }: { x: Pick<Crossing, 'start' | 'target'> }) => <span className="font-display tracking-wide">{banks(x)}</span>;

function ForYou({ stream, partner }: { stream: Stream; partner: Member }) {
  const nav = useNav();
  const fresh = <Badge tone="accent" variant="solid">New</Badge>;
  const { rounds, relays, mail, meets, mailGifts } = stream;
  const unseen = (id: string) => stream.flagsOf(id).seenAt === undefined;
  const rows: ReactNode[] = [];
  for (const r of rounds) if (r.state === 'reveal' && r.flags.seenAt === undefined) rows.push(<ListRow key={r.id} leading="🐚" title={t('revealReady')} subtitle={`Versus · ${banks(r.data.x)}`} trailing={fresh} onClick={() => nav.go(`/v/${r.id}`)} />);
  for (const m of meets) if (m.data.done && m.flags.seenAt === undefined) rows.push(<ListRow key={m.id} leading="🐾" title={m.data.done.kind === 'met' ? 'You met in the middle!' : 'A meet has ended'} subtitle={banks(m.data.x)} trailing={fresh} onClick={() => nav.go(`/x/${m.id}`)} />);
  for (const m of mail.sent) if (mailOver(m) && unseen(m.id)) rows.push(<ListRow key={m.id} leading="💌" title={mailStatus(m, partner.name)} subtitle={`You wrote ${banks(m.pub)}`} clamp={false} trailing={fresh} onClick={() => nav.go(`/mail/${m.id}`)} />);
  for (const m of relays.active) if (m.myTurn) rows.push(<ListRow key={m.id} leading="🪨" title={<>Your stone · <Small x={m.data.state.x} /></>} subtitle={`step ${m.data.state.steps}, par ${m.data.state.x.par}`} clamp={false} onClick={() => nav.go(`/m/${m.id}`)} />);
  for (const r of rounds) {
    if (r.state !== 'ready' && r.state !== 'crossing') continue;
    rows.push(<ListRow key={r.id} leading="🤫" title={r.state === 'ready' ? `Versus · ${r.data.x.len} letters · par ${r.data.x.par}` : <>Versus · <Small x={r.data.x} /></>} subtitle={r.state === 'ready' ? t('secret') : 'Under way'} clamp={false} onClick={() => nav.go(`/v/${r.id}`)} />);
  }
  for (const m of mail.inbox) if (!mailOver(m)) rows.push(<ListRow key={m.id} leading="💌" title={`${partner.name} wrote you a crossing`} subtitle={`${m.pub.len} letters · par ${m.pub.par}`} clamp={false} onClick={() => nav.go(`/mail/${m.id}`)} />);
  for (const m of meets) {
    if (m.data.done) continue;
    const [mine, theirs] = m.side === 'n' ? [m.near, m.far] : [m.far, m.near];
    rows.push(<ListRow key={m.id} leading="🐾" title={`Meet ${partner.name}`} subtitle={`${banks(m.data.x)} · you ${count(foldTrail(mine).path.length, 'stone')}, ${partner.name} ${foldTrail(theirs).path.length}`} clamp={false} onClick={() => nav.go(`/x/${m.id}`)} />);
  }
  const gift = (id: string, sub: string) => rows.push(<ListRow key={`g${id}`} leading="🎁" title={`${partner.name} tossed you a stone`} subtitle="Waiting on the crossing it belongs to" clamp={false} onClick={() => nav.go(sub)} />);
  for (const r of rounds) if (r.gifts > 0 && (r.state === 'crossing' || r.state === 'ready')) gift(r.id, `/v/${r.id}`);
  for (const m of mail.inbox) if (!mailOver(m) && (mailGifts[m.id] ?? 0) > 0) gift(m.id, `/mail/${m.id}`);
  if (rows.length === 0) return null;
  return <Section title="For you"><Card padded={false}>{rows}</Card></Section>;
}

type Item = Exclude<Parameters<typeof Menu>[0]['items'][number], null | undefined | false | 'divider'>;

/** A row that opens, with a menu beside it: a button may not live inside another. */
function MenuRow({ items, ...row }: Parameters<typeof ListRow>[0] & { items: (Item | false)[] }) {
  const some = items.filter((i): i is Item => i !== false);
  return (
    <div className="flex items-center">
      <div className="min-w-0 flex-1"><ListRow {...row} chevron={some.length === 0} /></div>
      {some.length > 0 && <span className="flex-none pr-2"><Menu label="Options" items={some} /></span>}
    </div>
  );
}

function SealedRow({ round, partner }: { round: RoundView; partner: Member }) {
  const nav = useNav();
  const since = round.mine?.endedAt ?? round.at;
  const { left, toss } = useTossing('v', round.id);
  return (
    <MenuRow
      leading="🤫" clamp={false} title={t('sealed', { p: partner.name })} subtitle={banks(round.data.x)} onClick={() => nav.go(`/v/${round.id}`)}
      items={[
        left > 0 && { label: 'Toss a stone', icon: Gift, onSelect: toss },
        mayNudge(since, round.flags) && { label: t('nudge'), icon: HandHeart, onSelect: () => void nudge(round.id, `/v/${round.id}`, round.flags).then((ok) => ok && toast(t('nudged', { p: partner.name }))) },
        now() - since >= PUT_AWAY_MS && { label: t('putAway'), icon: Package, onSelect: () => putAway(round) },
      ]}
    />
  );
}

function SentRow({ mail, stream, partner }: { mail: Mail; stream: Stream; partner: Member }) {
  const nav = useNav();
  const { left, toss } = useTossing('m', mail.id);
  const flags = stream.flagsOf(mail.id);
  return (
    <MenuRow
      leading="💌" clamp={false} title={<Small x={mail.pub} />} subtitle={mailStatus(mail, partner.name)} onClick={() => nav.go(`/mail/${mail.id}`)}
      items={[
        left > 0 && { label: 'Toss a stone', icon: Gift, onSelect: toss },
        mayNudge(mail.sentAt, flags) && { label: t('nudge'), icon: HandHeart, onSelect: () => void nudge(mail.id, `/mail/${mail.id}`, flags).then((ok) => ok && toast(t('nudged', { p: partner.name }))) },
        mail.status === 'sent' && { label: 'Take it back', icon: Undo2, onSelect: () => void takeBack(stream, mail.id, partner.name) },
      ]}
    />
  );
}

function WaitingOn({ stream, partner }: { stream: Stream; partner: Member }) {
  const nav = useNav();
  const relays = stream.relays.active.filter((m) => !m.myTurn);
  const sealed = stream.rounds.filter((r) => r.state === 'waiting');
  const sent = stream.mail.sent.filter((m) => !mailOver(m));
  if (relays.length + sealed.length + sent.length === 0) return null;
  return (
    <Section title={`Waiting on ${partner.name}`}>
      <Card padded={false} variant="flat">
        {relays.map((m) => <ListRow key={m.id} leading="🪨" title={<Small x={m.data.state.x} />} subtitle={`Relay · step ${m.data.state.steps}, par ${m.data.state.x.par}`} onClick={() => nav.go(`/m/${m.id}`)} />)}
        {sealed.map((r) => <SealedRow key={r.id} round={r} partner={partner} />)}
        {sent.map((m) => <SentRow key={m.id} mail={m} stream={stream} partner={partner} />)}
      </Card>
    </Section>
  );
}

function StartGrid({ stream, partner }: { stream: Stream; partner: Member }) {
  const nav = useNav();
  const { full } = stream;
  const cards = [
    { icon: '🪨', title: 'Relay', text: 'Take turns on one path', to: '/new?mode=relay', no: full.relay && t('relayFull') },
    { icon: '🤫', title: 'Versus', text: 'Same stream, secret routes', to: '/new?mode=versus', no: full.versus && t('versusFull') },
    { icon: '🐾', title: 'Meet in the Middle', text: 'Start from opposite banks', to: '/new?mode=meet', no: full.meet && t('meetFull') },
    { icon: '💌', title: 'Write one', text: `Pick both banks for ${partner.name}`, to: '/write', no: full.mail && t('mailFull', { p: partner.name }) },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {cards.map((c) => (
        <Card key={c.title} padded="sm" disabled={Boolean(c.no)} onClick={() => nav.go(c.to)}>
          <span className="flex h-full flex-col gap-0.5">
            <span className="text-2xl" aria-hidden="true">{c.icon}</span>
            <span className="font-display text-lg leading-tight font-bold text-ink">{c.title}</span>
            <span className="text-sm leading-snug text-ink-2">{c.no || c.text}</span>
          </span>
        </Card>
      ))}
    </div>
  );
}

function PractiseSection() {
  const nav = useNav();
  const { doc } = usePractice();
  const [len, setLen] = useMySetting<Len>(LEN_SETTING, 4);
  return (
    <Section title="Practise">
      <div className="flex flex-col gap-3">
        <SegmentedControl label="Letters" value={len} onChange={(n: Len) => void setLen(n)} options={LENGTHS.map((n) => ({ value: n, label: `${n} letters` }))} />
        <div className="grid grid-cols-3 gap-2">
          {TIERS.map((tier) => {
            const cur = doc?.cur?.[soloKey(len, tier)];
            const going = cur ? readRun(cur.run).end === null : false;
            const totals = doc?.totals?.[soloKey(len, tier)];
            const over = totals && totals.crossed > 0 ? (totals.steps - totals.par) / totals.crossed : null;
            return (
              <button
                key={tier} type="button" onClick={() => nav.go(`/solo?len=${len}&dist=${tier}`)}
                className="relative flex min-h-16 flex-col items-center justify-center rounded-card border border-line bg-surface px-1 py-2 text-center"
              >
                <span className="font-bold text-ink">{TIER_NAME[tier]}</span>
                <span className="text-xs leading-tight text-ink-2">{going ? 'under way' : totals ? `${totals.crossed} crossed${over !== null ? `, +${Math.max(0, over).toFixed(1)}` : ''}` : TIER_HINT[tier]}</span>
                {going && <span className="absolute top-2 right-2 size-2.5 rounded-full bg-accent" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

interface Past { id: string; at: number; icon: string; mode: string; x: Pick<Crossing, 'start' | 'target' | 'par'>; steps: number; crossed: boolean; ears: boolean; gifts: number; chip?: string; to: string }

function usePast(stream: Stream): Past[] {
  const { relays, rounds, meets, mail, partner, flagsOf } = stream;
  return useMemo(() => {
    const all: Past[] = [];
    for (const m of relays.finished) {
      if (m.data.status !== 'finished') continue;
      const s = m.data.state;
      all.push({ id: m.id, at: m.data.finishedAt ?? m.data.updatedAt, icon: '🪨', mode: 'Relay', x: s.x, steps: s.steps, crossed: s.end === 'across', ears: s.ears, gifts: 0, to: `/m/${m.id}` });
    }
    for (const r of rounds) {
      if (!r.mine || (r.state !== 'away' && (r.state !== 'reveal' || r.flags.seenAt === undefined))) continue;
      const { mine } = r;
      all.push({ id: r.id, at: r.at, icon: '🤫', mode: 'Versus', x: r.data.x, steps: mine.steps, crossed: mine.crossed, ears: mine.ears, gifts: mine.gifts, chip: r.outcome ? outcomeChip(r.outcome, partner?.name ?? 'They') : 'Put away', to: `/v/${r.id}` });
    }
    for (const m of meets) {
      const { done, x } = m.data;
      if (done && m.flags.seenAt !== undefined) all.push({ id: m.id, at: done.at, icon: '🐾', mode: 'Meet', x, steps: done.total, crossed: done.kind === 'met', ears: done.ears, gifts: 0, to: `/x/${m.id}` });
    }
    for (const m of [...mail.inbox, ...mail.sent]) {
      const result = mailOver(m) ? mailResult(m.result) : null;
      const theirs = mail.sent.includes(m);
      if (!result || (theirs && flagsOf(m.id).seenAt === undefined)) continue;
      all.push({ id: m.id, at: m.finishedAt ?? m.sentAt, icon: '💌', mode: theirs ? `${partner?.name ?? 'Your partner'} crossed yours` : 'Written for you', x: crossingOfMail(m.pub), ...result, to: `/mail/${m.id}` });
    }
    return all.sort((a, b) => b.at - a.at);
  }, [relays.finished, rounds, meets, mail, partner, flagsOf]);
}

function History({ past }: { past: readonly Past[] }) {
  const nav = useNav();
  const [limit, setLimit] = useState(PAGE);
  if (past.length === 0) return null;
  return (
    <Section title="History">
      <div className="flex flex-col gap-2">
        {past.slice(0, limit).map((p) => {
          const grade: Grade = gradeOf(p.steps, p.x.par, p.crossed);
          return (
            <Card key={p.id} padded="sm" onClick={() => nav.go(p.to)}>
              <span className="flex flex-col gap-1.5">
                <span className="flex items-baseline justify-between gap-2 text-sm text-ink-2"><span>{p.icon} {p.mode}</span><span className="flex-none">{formatDay(p.at)}</span></span>
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><Small x={p.x} /><span className="nums text-sm font-bold text-ink-2">{stepsPar(p.steps, p.x.par)}</span></span>
                <span className="flex flex-wrap gap-1.5">
                  <GradeBadge grade={grade} />
                  {p.chip && <Badge>{p.chip}</Badge>}
                  {p.ears && <Badge icon="👂">ears</Badge>}
                  {p.gifts > 0 && <Badge icon="🪨">×{p.gifts}</Badge>}
                </span>
              </span>
            </Card>
          );
        })}
        {past.length > limit && <Button variant="ghost" onClick={() => setLimit((n) => n + PAGE)}>Show more</Button>}
      </div>
    </Section>
  );
}

function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [ears, setEars] = useMySetting('word-stepping-stones.ears', false);
  const [match, setMatch] = useMySetting('word-stepping-stones.match', true);
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-5">
        <WordPrefsSection />
        <Switch label="Otter's ears on by default" description="Warmer or colder after every step." value={ears} onChange={(on) => void setEars(on)} />
        <Switch label="Underline letters that match the far bank" value={match} onChange={(on) => void setMatch(on)} />
      </div>
    </Sheet>
  );
}

export function Lobby({ stream }: { stream: Stream }) {
  const nav = useNav();
  const [howTo, setHowTo] = useState(false);
  const [settings, setSettings] = useState(false);
  const past = usePast(stream);
  const { loading, partner, relays, rounds, meets, mail } = stream;
  const empty = relays.active.length + rounds.length + meets.length + mail.inbox.length + mail.sent.length + past.length === 0;
  return (
    <Screen
      title={t('title')} subtitle={t('tagline')} back={() => nav.back()}
      actions={
        <>
          <OfflineChip />
          <IconButton label="How to play" icon={BookOpen} onClick={() => setHowTo(true)} />
          <IconButton label="Settings" icon={Settings2} onClick={() => setSettings(true)} />
        </>
      }
    >
      <div className="mx-auto flex max-w-lg flex-col gap-6">
        <OurCard stream={stream} />
        <div className="empty:hidden"><VouchInbox /></div>
        {loading && partner ? <Skeleton lines={4} /> : partner && (
          <>
            <ForYou stream={stream} partner={partner} />
            <WaitingOn stream={stream} partner={partner} />
          </>
        )}
        {empty && !loading && <p className="-mb-3 text-center font-bold text-ink-2">{t('pickWay')}</p>}
        <Section title="Start a crossing">
          <PartnerGate title="Two otters needed" body="Relay, Versus, Meet and written crossings want the both of you. Practice is open any time.">{(p) => <StartGrid stream={stream} partner={p} />}</PartnerGate>
        </Section>
        <PractiseSection />
        <History past={past} />
      </div>
      <HowTo open={howTo} onClose={() => setHowTo(false)} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
