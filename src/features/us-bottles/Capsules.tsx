// /capsules — the Year Capsule, and any other tins we have buried.
import { useState, type ReactElement } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { useReducedMotion } from '@/core/fx';
import { Button, Card, EmojiPicker, ListRow, OtterAvatar, Screen, Section, Sheet, Skeleton, TextField, formatDate, toast } from '@/core/ui';
import { useSealedPair } from '@/kits/us-seal-kit';
import { CapsuleDayPicker } from './CapsuleDay';
import { customView, openInstant, type Season, type YearCard } from './capsule';
import { createCustom, startYear } from './capsuleStore';
import { CAPSULE_LINES } from './copy';
import { hasInk, pickLine } from './logic';
import { LIMITS, PARTS, routes, type CapsuleHalf, type CapsuleRow } from './model';
import { onDay, dayWord } from './Paper';
import { addDays, dayDiff, inDaysWords, isDay } from './time';
import { TinArt } from './TinArt';
import type { Us } from './useNotes';
import { useYear } from './useYear';

function CurrentCard({ card, us, setMd }: { card: YearCard; us: Us; setMd(md: string): void }): ReactElement {
  if (card.kind === 'setup') {
    return (
      <Card className="flex flex-col gap-3">
        <div className="flex items-center gap-3"><TinArt size={84} badge="🗓️" /><div><h2 className="font-display text-xl">Pick your capsule day</h2>
          <p className="text-sm text-ink-2">Once a year you each answer the same six questions, seal them, and read them together a year later.</p></div></div>
        <CapsuleDayPicker us={us} onPick={setMd} />
      </Card>
    );
  }
  if (card.kind === 'off') {
    return (
      <Card className="flex flex-col items-center gap-2 text-center">
        <TinArt size={130} badge="🐚" />
        <h2 className="font-display text-xl text-balance">Capsule season opens {dayWord(card.opensOn)}</h2>
        <p className="text-ink-2">Until then the tin is having a nap.</p>
      </Card>
    );
  }
  if (card.kind === 'season') return <SeasonCard season={card.season} />;
  return <CapsuleCard c={card.capsule} card={card} us={us} />;
}

function SeasonCard({ season }: { season: Season }): ReactElement {
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const { online } = useConnection();
  const start = async (): Promise<void> => {
    setBusy(true);
    // Without a connection the writing can begin anyway; the record is made when the page can reach the Raft.
    if (online) await startYear(season).catch(() => undefined);
    setBusy(false);
    nav.go(routes.capsule(season.id));
  };
  return (
    <Card className="flex flex-col items-center gap-2 text-center">
      <TinArt size={130} badge="✨" />
      <h2 className="font-display text-2xl">It's capsule season</h2>
      <p className="text-ink-2">Six questions each. Sealed until {formatDate(season.openDay)}, then opened side by side.</p>
      <Button block className="mt-2" loading={busy} onClick={() => void start()}>Start this year's capsule</Button>
    </Card>
  );
}

function CapsuleCard({ c, card, us }: { c: CapsuleRow; card: Exclude<YearCard, { kind: 'setup' | 'off' | 'season' }>; us: Us }): ReactElement {
  const nav = useNav();
  const { state } = useSealedPair<CapsuleHalf>(PARTS, c.id, { rule: { type: 'at', when: openInstant(c) } });
  const days = Math.max(0, dayDiff(us.today, c.openDay));
  const line = card.kind === 'write' ? 'Write your half' : card.kind === 'soft' ? 'Sealed. The wax is still soft.'
    : card.kind === 'sealed' ? `Sealed ${dayWord(state.mine?.sealedAt ?? c.createdAt)}. No peeking until ${dayWord(c.openDay)}.` : `It opens ${onDay(c.openDay)}.`;
  return (
    <Card className="flex flex-col items-center gap-2 text-center" data-year-card={card.kind}>
      <TinArt size={150} days={days} peek={state.theirs?.exists && us.partner ? <OtterAvatar look={us.partner.otter} size={72} mood="happy" /> : undefined} />
      <h2 className="font-display text-2xl">{c.title}</h2>
      <p className="font-bold">{line}</p>
      {state.theirs?.exists && <p className="text-ink-2">{us.Name}'s half is in.</p>}
      {card.kind === 'sealed' && <p className="text-sm text-ink-2">{pickLine(c.id, 'capsule', CAPSULE_LINES)}</p>}
      {(card.kind === 'write' || card.kind === 'soft') && <Button block className="mt-2" variant={card.kind === 'write' ? 'primary' : 'secondary'} onClick={() => nav.go(routes.capsule(c.id))}>{card.kind === 'write' ? 'Open the pages' : 'Read or tweak my half'}</Button>}
    </Card>
  );
}

function NewCapsule({ open, onClose, us }: { open: boolean; onClose(): void; us: Us }): ReactElement {
  const nav = useNav();
  const first = addDays(us.today, 1);
  const last = addDays(us.today, LIMITS.capsuleMaxDays);
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('⏳');
  const [openDay, setOpenDay] = useState('');
  const [choosing, setChoosing] = useState(false);
  const [tried, setTried] = useState(false);
  const dayOk = isDay(openDay) && openDay >= first && openDay <= last;
  const ok = hasInk(title) && dayOk;
  const create = async (): Promise<void> => {
    setTried(true);
    if (!ok) return;
    try {
      const id = await createCustom({ title, emoji, openDay });
      onClose();
      nav.go(routes.capsule(id));
    } catch {
      toast("That didn't save. Try again?", { tone: 'warn' });
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="New capsule" description="A tin you both drop things into until its day." footer={<Button block onClick={() => void create()}>Start the capsule</Button>}>
      <div className="flex flex-col gap-4 pb-2">
        <div className="flex items-end gap-2">
          <Button variant="secondary" aria-label={`Emoji: ${emoji}. Change`} aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}><span className="text-2xl">{emoji}</span></Button>
          <TextField label="Name" placeholder="For the move" value={title} maxLength={LIMITS.capsuleTitle} onChange={setTitle} error={tried && !hasInk(title) ? 'Give it a name.' : undefined} />
        </div>
        {choosing && <EmojiPicker label="Capsule emoji" value={emoji} onChange={(e) => { setEmoji(e); setChoosing(false); }} />}
        <TextField label="Opens on" type="date" value={openDay} min={first} max={last} onChange={setOpenDay} hint="This day can't be changed afterwards." error={tried && !dayOk ? 'Pick a day from tomorrow, up to ten years ahead.' : undefined} />
      </div>
    </Sheet>
  );
}

export function Capsules({ us }: { us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const { view, custom, setMd, loading } = useYear(us);
  const [adding, setAdding] = useState(false);
  return (
    <Screen title="Capsules" subtitle="Sealed now, read together later">
      {loading ? <Skeleton variant="card" height={260} /> : (
        <div className="flex flex-col gap-4" data-still={still ? '' : undefined}>
          {view.ready.map((c) => (
            <Card key={c.id} tone="accent" className="flex flex-col items-center gap-2 text-center" data-year-card="ready">
              <TinArt size={130} days={0} />
              <h2 className="font-display text-2xl">Your {c.startDay.slice(0, 4)} capsule is ready</h2>
              <Button block onClick={() => nav.go(routes.capsule(c.id))}>Go to the tin</Button>
            </Card>
          ))}
          <CurrentCard card={view.current} us={us} setMd={setMd} />
          {view.also && <CurrentCard card={view.also} us={us} setMd={setMd} />}
          <Section title="Other capsules">
            <Card padded={false}>
              {custom.map((c) => {
                const state = customView(c, us.today, us.me.id);
                return <ListRow key={c.id} title={c.title} leading={c.emoji ?? '⏳'} onClick={() => nav.go(routes.capsule(c.id))} trailing={<ChevronRight size={18} aria-hidden="true" className="text-ink-3" />}
                  subtitle={state === 'ready' ? 'Ready to open' : state === 'opened' ? `Opened ${dayWord(c.opened[us.me.id])}` : `Opens ${onDay(c.openDay)} · ${inDaysWords(dayDiff(us.today, c.openDay))}`} />;
              })}
              <ListRow title="New capsule" subtitle={custom.length ? undefined : 'For a trip, a move, or a someday'} leading={<span className="grid size-10 place-items-center rounded-control bg-surface-2"><Plus size={20} aria-hidden="true" /></span>} chevron={false} onClick={() => setAdding(true)} />
            </Card>
          </Section>
          {view.opened.length > 0 && (
            <Section title="Opened years">
              <Card padded={false}>{view.opened.map((c) => <ListRow key={c.id} title={c.title} subtitle={`Opened ${dayWord(c.opened[us.me.id])}`} leading="🏺" onClick={() => nav.go(routes.capsule(c.id))} />)}</Card>
            </Section>
          )}
        </div>
      )}
      <NewCapsule open={adding} onClose={() => setAdding(false)} us={us} />
    </Screen>
  );
}
