// Three choices and off you go (spec 3.2).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Shuffle } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { connection, now, useMe, usePartner } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, PartnerGate, SegmentedControl, Sheet, Skeleton, Switch, cx, toast } from '@/core/ui';
import { usePackToggles } from '@/kits/party-deck-kit';
import { ChoiceRow, FilterChips, HostLine, WaitingPanel } from '@/kits/party-stage-kit';
import { OFFLINE_START } from '../components/Bits';
import { CANDIDATES, DEFAULTS, KEY, LENGTHS, MAX_ACTIVE } from '../config';
import { useMetas } from '../data';
import { GENRES, genreTitle, openerDeck } from '../deck';
import { useAway, writingNow } from '../hooks/useAway';
import { openerFilter, openerOf, toCandidate, useNewYarn } from '../hooks/useNewYarn';
import type { Candidate } from '../hooks/useNewYarn';
import type { Genre, Vis, YarnDefaults } from '../logic/types';
import { useYarns } from '../store';

const ANY = 'any';
const BLANK = 'blank';
const LENGTH_NAMES: Record<number, string> = { 8: 'Short · 8', 12: 'Classic · 12', 20: 'Long · 20' };
const SEEING: { id: Vis; label: string; sub: string }[] = [
  { id: 'line', label: 'Last line only', sub: 'The classic fold. Just enough to go on.' },
  { id: 'words', label: 'Last five words', sub: 'Chaos. Recommended.' },
  { id: 'all', label: 'The whole story', sub: 'No fold. A proper collaboration.' },
];

export function NewYarnSheet({ onClose }: { onClose: () => void }) {
  const partner = usePartner();
  const { yarns } = useYarns();
  const metas = useMetas();
  const away = useAway();
  // Decided on the way in: my own new yarn must not turn the sheet into the notice while it closes.
  const [full] = useState(() => writingNow(yarns, metas, now()).length >= MAX_ACTIVE);
  if (!partner) return <Sheet open onClose={onClose} title="Start a yarn"><PartnerGate title="A yarn takes two" /></Sheet>;
  if (full) {
    return (
      <Sheet open onClose={onClose} title="Start a yarn">
        <div className="flex flex-col gap-4"><HostLine text="Three yarns on the line. Plenty to knot." /><WaitingPanel headline="Meanwhile" actions={away} /></div>
      </Sheet>
    );
  }
  return <Setup onClose={onClose} />;
}

/** Three dealt openers at a time. What is not picked goes back into the tide. */
function useCandidates(loom: ReturnType<typeof useNewYarn>, genre: Genre | null) {
  const me = useMe();
  const [cards, setCards] = useState<Candidate[] | null>(null);
  const deck = useRef(loom.deck);
  deck.current = loom.deck;
  const table = useRef<string[]>([]);
  const deal = useRef(0);

  const putBack = useCallback((except?: string): void => {
    const ids = table.current.filter((id) => id !== except);
    table.current = [];
    for (const id of ids) deck.current.skip(id).catch((err: unknown) => console.warn('[party-yarn] an opener was not put back', err));
  }, []);
  const shuffle = useCallback(async (from: Genre | null): Promise<void> => {
    const turn = ++deal.current;
    putBack();
    setCards(null);
    const dealt = await deck.current.deal(CANDIDATES, openerFilter(from)).catch(() => []);
    if (turn !== deal.current) { for (const d of dealt) void deck.current.skip(d.id).catch(() => undefined); return; }
    const next = dealt.flatMap((d) => toCandidate(d, me.id) ?? []);
    table.current = next.map((c) => c.id);
    setCards(next);
  }, [putBack, me.id]);

  const ready = loom.deck.status === 'ready';
  useEffect(() => { if (ready) void shuffle(genre); }, [ready, genre, shuffle]);
  useEffect(() => () => { deal.current += 1; putBack(); }, [putBack]);
  return { cards, shuffle: () => shuffle(genre), keep: putBack };
}

function Setup({ onClose }: { onClose: () => void }) {
  const nav = useNav();
  const loom = useNewYarn();
  const { on } = usePackToggles(openerDeck);
  const [defaults, setDefaults] = useMySetting<YarnDefaults>(KEY.defaults, DEFAULTS);
  const [choice, setChoice] = useState<Partial<YarnDefaults>>({});
  const length = choice.length ?? defaults.length;
  const vis = choice.vis ?? defaults.vis;
  const [genre, setGenre] = useState<Genre | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [quiet, setQuiet] = useState(false);
  const [busy, setBusy] = useState(false);
  const { cards, shuffle, keep } = useCandidates(loom, genre);
  const { status } = loom.deck;

  const go = async (): Promise<void> => {
    const card = cards?.find((c) => c.id === picked);
    if (!card && picked !== BLANK) return;
    if (!connection.get().online) { toast(OFFLINE_START, { key: 'yarn-start' }); return; }
    setBusy(true);
    const made = await loom.start({ length, vis, opener: card ? openerOf(card) : null, quiet }).catch((err: unknown) => {
      console.warn('[party-yarn] the yarn did not start', err);
      return { problem: 'other' as const, message: '' };
    });
    if ('problem' in made) {
      setBusy(false);
      toast(made.problem === 'offline' ? OFFLINE_START : made.message || "That didn't go through. Try again.", { key: 'yarn-start' });
      return;
    }
    keep(card?.id);
    void setDefaults({ length, vis });
    sfx.play('whoosh');
    haptics.success();
    nav.go(`/m/${made.id}`, { replace: true });
  };
  const pick = (id: string): void => { haptics.tap(); setPicked(id); };

  return (
    <Sheet open onClose={onClose} title="Start a yarn" size="full"
      footer={<Button block size="lg" loading={busy} disabled={!picked || !loom.ready} onClick={() => void go()}>Start writing</Button>}>
      <div className="flex flex-col gap-7 pb-2">
        <Step title="Length">
          <SegmentedControl label="Length" size="sm" value={String(length)} onChange={(v) => setChoice((c) => ({ ...c, length: Number(v) }))}
            options={LENGTHS.map((n) => ({ value: String(n), label: LENGTH_NAMES[n]! }))} />
        </Step>
        <Step title="What you each see">
          <ChoiceRow<Vis> layout="stack" label="What you each see" value={vis} options={SEEING} onPick={(v) => setChoice((c) => ({ ...c, vis: v }))} />
        </Step>
        <Step title="Opener" action={status === 'ready' && cards && cards.length > 0
          ? <Button size="sm" variant="ghost" icon={Shuffle} disabled={busy} onClick={() => { setPicked(null); sfx.play('flip'); void shuffle(); }}>Shuffle</Button> : null}>
          <FilterChips single label="Shelf" value={[genre ?? ANY]} options={[{ id: ANY, label: 'Any shelf' }, ...GENRES.filter((g) => on.has(g.id)).map((g) => ({ id: g.id, label: g.title }))]}
            onChange={([g]) => { const next = !g || g === ANY ? null : g as Genre; if (next !== genre) { setPicked(null); setGenre(next); } }} />
          {status === 'error' ? (
            <div className="flex flex-col items-center gap-2 rounded-card bg-surface-2 p-4 text-center"><p className="font-semibold">The shelves are out of reach right now.</p><Button size="sm" variant="secondary" onClick={loom.deck.retry}>Try again</Button></div>
          ) : cards?.length === 0 ? <p className="text-center font-semibold text-ink-2">The shelves are resting. A blank page it is.</p> : null}
          <div role="radiogroup" aria-label="Opener" className="flex flex-col gap-3">
            {status !== 'error' && cards === null ? <div role="status" aria-label="Fetching openers" className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={96} />)}</div>
              : cards?.map((c) => (
                <OpenerCard key={c.id} on={picked === c.id} onPick={() => pick(c.id)} eyebrow={c.corked ? 'A bottle washed up' : c.mine ? 'A bottle of yours' : genreTitle(c.genre)}>
                  {c.corked ? 'Start with it, sight unseen?' : c.text}
                </OpenerCard>
              ))}
            <OpenerCard on={picked === BLANK} onPick={() => pick(BLANK)} eyebrow="Blank page" plain>No opener. You write the first line cold.</OpenerCard>
          </div>
        </Step>
        <Switch label="Keep this one quiet" description="No feed line, no preview on the shelf. Either of you can switch this on later; it stays on." value={quiet} onChange={setQuiet} />
      </div>
    </Sheet>
  );
}

function Step({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex min-h-9 items-center justify-between gap-2"><h3 className="font-display text-lg font-semibold">{title}</h3>{action}</div>
      {children}
    </section>
  );
}

function OpenerCard({ on, onPick, eyebrow, plain, children }: { on: boolean; onPick: () => void; eyebrow: string; plain?: boolean; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPick} className={cx(
      'flex w-full flex-col gap-1.5 rounded-card border-2 p-4 text-left transition-[transform,border-color,background-color] active:scale-[0.985]',
      on ? 'border-primary bg-primary-soft' : plain ? 'border-dashed border-line-strong bg-transparent' : 'border-line bg-surface shadow-card',
    )}>
      <span className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-ink-2">
        {eyebrow}
        <span aria-hidden="true" className={cx('grid size-5 place-items-center rounded-pill border-2', on ? 'border-primary bg-primary' : 'border-line-strong')}>{on ? <span className="size-2 rounded-pill bg-primary-ink" /> : null}</span>
      </span>
      <span className={cx('[overflow-wrap:anywhere]', plain ? 'text-ink-2' : 'font-display text-lg leading-snug')}>{children}</span>
    </button>
  );
}
