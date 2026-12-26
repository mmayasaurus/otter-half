// The start screen (spec 3.2): a question, options, a way of deciding. Every way in fills it so that Start is enough.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Pencil } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, useCollection } from '@/core/sdk';
import { Button, Chip, EmptyState, IconButton, PartnerGate, Screen, Section, SegmentedControl, Skeleton, Stack, Switch, TextField, cx } from '@/core/ui';
import { RefChip, useHandoff } from '@/kits/us-common-kit';
import { QUESTIONS } from '../copy';
import { deckMeta } from '../content/meta';
import { clearDraft, getDraft, saveDraft, startPick } from '../data';
import { useDealer, usePicks, useSets, useSpaceId, useWorld } from '../hooks';
import { again, blank, chosen, fromDeck, fromHandoff, fromSet, handSize, settle, toOption, trimPool, withDraft, type Chip as PoolChip, type Prefill } from '../logic/form';
import { MODE_RANGE, TOOL_RANGE, fits, need, toolFits } from '../logic/options';
import { OptionField } from '../parts/OptionField';
import { QUESTION_MAX, SLIPS, type OpenMode, type Tool } from '../types';
import { usePeople, useSaveUsual } from '../useAct';

export type Way = { to: 'blank' } | { to: 'deck'; id: string } | { to: 'set'; id: string } | { to: 'mode'; mode: OpenMode } | { to: 'again'; id: string };

/** Leaving the form ends its draft, however you leave. It waits one tick, because React's development mode unmounts and remounts at once. */
let leaving: ReturnType<typeof setTimeout> | undefined;

export function New({ way }: { way: Way }): ReactElement {
  const nav = useNav();
  const { me, decksFailed, reloadDecks } = useWorld();
  const space = useSpaceId();
  const dealer = useDealer();
  const { picks, loading: picksLoading } = usePicks();
  const { sets, loading: setsLoading } = useSets();
  const { loading: slipsLoading } = useCollection(SLIPS);
  const handed = useHandoff('new-pick');
  const [seed] = useState(newId);
  const [base, setBase] = useState<Prefill | null>(null);

  const origin = nav.path;
  const draft = way.to === 'blank' ? handed?.draft : undefined;
  const make = (): Prefill | 'missing' | null => {
    if (slipsLoading) return null;
    if (draft) return fromHandoff(draft);
    switch (way.to) {
      case 'blank': return blank(origin);
      case 'mode': return blank(origin, way.mode);
      case 'again': {
        const old = picks.find((p) => p.id === way.id && !p.deletedAt);
        return old ? again(old, origin) : picksLoading ? null : 'missing';
      }
      case 'deck': {
        const deck = dealer?.decks.find((d) => d.id === way.id);
        return deck && dealer ? fromDeck(deck, origin, `${space}:${way.id}:${seed}`, dealer) : null;
      }
      case 'set': {
        const set = sets.find((s) => s.id === way.id);
        if (!set) return setsLoading ? null : 'missing';
        return dealer ? fromSet(set, origin, `${space}:${way.id}:${seed}`, dealer) : null;
      }
    }
  };
  // Filled once. A handoff may arrive a moment after the screen does and then takes over.
  const wanted = base && !(draft && !base.origin.startsWith('handoff:')) ? null : make();
  if (wanted && wanted !== 'missing') setBase(withDraft(wanted, getDraft(me.id)));
  const missing = wanted === 'missing';
  const { go } = nav;
  useEffect(() => {
    if (missing) go('/new', { replace: true });
  }, [missing, go]);

  const done = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    done.current = handed?.done;
  });
  useEffect(() => {
    clearTimeout(leaving);
    return () => {
      leaving = setTimeout(() => {
        clearDraft(me.id);
        done.current?.();
      }, 0);
    };
  }, [me.id]);

  if (!base) {
    return (
      <Screen title="New pick">
        {decksFailed ? <EmptyState icon="🌊" title="The decks didn't wash in" body="Check your connection and try again, or type your own options." action={<Button onClick={reloadDecks}>Try again</Button>} /> : (
          <Stack gap={4}>
            <Skeleton height={64} />
            <div className="flex flex-wrap gap-2">{[130, 170, 110, 150, 190, 120, 160, 140].map((w, i) => <Skeleton key={i} width={w} height={44} />)}</div>
            <Skeleton height={180} />
          </Stack>
        )}
      </Screen>
    );
  }
  return <Form key={base.origin} base={base} />;
}

const MODES: { mode: OpenMode; icon: string; name: string; promise: string }[] = [
  { mode: 'swipe', icon: '💞', name: 'Swipe', promise: 'Only what you both want shows up' },
  { mode: 'strike', icon: '🪢', name: 'Strike-out', promise: 'One lists, one strikes, one chooses' },
  { mode: 'tide', icon: '🌊', name: 'Tide', promise: 'Out of your paws' },
];
const TOOLS: { value: Tool; label: string }[] = [{ value: 'coin', label: 'Coin' }, { value: 'wheel', label: 'Wheel' }, { value: 'clams', label: 'Clams' }];

function Form({ base }: { base: Prefill }): ReactElement {
  const nav = useNav();
  const people = usePeople();
  const { me, partner, cards } = useWorld();
  const saveUsual = useSaveUsual();
  const [question, setQuestion] = useState(base.question);
  const [pool, setPool] = useState<PoolChip[]>(base.pool);
  const [mode, setMode] = useState(base.mode);
  const [tool, setTool] = useState(base.tool);
  const [best3, setBest3] = useState(base.best3 ?? false);
  const [theyList, setTheyList] = useState(base.theyList ?? false);
  const [deckId, setDeckId] = useState(base.deckId);
  const [tips] = useState(() => [...QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 4));
  const started = useRef(false);

  const now = settle({ pool, mode, wanted: base.wanted, tool }, partner !== null);
  const they = now.mode === 'strike' && theyList;
  const fit = fits(now.mode, now.n, partner !== null, they);
  const asked = question.trim();

  // A reload loses nothing: the unsent form lives in my own private slip.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => {
      if (!started.current) saveDraft(me.id, { question, pool, best3, theyList, origin: base.origin, ...(mode ? { mode } : {}), ...(tool ? { tool } : {}) });
    }, 600);
    return () => clearTimeout(timer);
  }, [question, pool, mode, tool, best3, theyList, base.origin, me.id]);

  const played = useRef(false);
  useEffect(() => {
    if (played.current || base.pool.length === 0) return;
    played.current = true;
    sfx.play('pop', { volume: 0.5 });
    haptics.tap();
  }, [base.pool.length]);

  const options = useMemo(() => chosen(pool).map((c) => toOption(c, cards)), [pool, cards]);
  const start = (): void => {
    if (started.current || !asked || !fit) return;
    started.current = true;
    haptics.light();
    const id = startPick(people, {
      question: asked, emoji: base.emoji, options, mode: now.mode, tool: now.tool, best3: best3 && now.n === 2,
      lister: they ? partner?.id : me.id, ...(deckId && pool.some((c) => c.src) ? { deckId } : {}), ...(base.setId ? { setId: base.setId } : {}),
      ...(base.from ? { from: base.from } : {}), ...(base.after?.status === 'decided' ? { redoOf: base.after.id } : {}),
    });
    nav.go(`/pick/${id}`, { replace: true });
  };
  const choose = useCallback((m: OpenMode) => {
    haptics.tap();
    setMode(m);
  }, []);

  const range = now.mode === 'tide' ? MODE_RANGE.tide : MODE_RANGE[now.mode];
  const why = !asked ? 'What are you deciding? Give it a few words first.' : fit ? null : !partner && now.mode !== 'tide' ? 'This way takes two.' : need(range, now.n)?.line;
  const verb = now.mode === 'strike' ? 'Send the question' : now.mode === 'tide' ? 'Ask the tide' : 'Start';

  return (
    <Screen title={base.after ? 'Ask again' : 'New pick'} subtitle={base.after ? 'Out loud, both of you can see it' : undefined}
      actions={base.setId && !base.after ? <IconButton label="Edit this usual" icon={Pencil} onClick={() => nav.go(`/sets/${base.setId}`)} /> : undefined}
      footer={
        <Stack gap={1}>
          {why && <p className="text-center text-sm font-semibold text-ink-2" id="up-why">{why}</p>}
          <Button block size="lg" disabled={!asked || !fit} aria-describedby={why ? 'up-why' : undefined} onClick={start}>{verb}</Button>
          {now.n >= 2 && !they && asked && (
            <Button block variant="ghost" size="sm" onClick={() => void saveUsual({ question: asked, emoji: base.emoji, mode: now.mode, options })}>Save as a usual</Button>
          )}
        </Stack>
      }>
      <Stack gap={5}>
        {base.from && <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2"><span>From</span><RefChip target={base.from} /></div>}
        <Stack gap={2}>
          <TextField label="What are we deciding?" value={question} maxLength={QUESTION_MAX} onChange={setQuestion} placeholder="Something small" />
          {!asked && <div className="flex flex-wrap gap-2">{tips.map((q) => <Chip key={q} size="sm" onClick={() => setQuestion(q)}>{q}</Chip>)}</div>}
        </Stack>

        {they ? (
          <Section title="The options"><p className="rounded-card border-2 border-dashed border-line-strong p-4 text-ink-2">{partner?.name} will fill this in.</p></Section>
        ) : (
          <Section title="The options" action={<span className="nums rounded-pill bg-primary-soft px-3 py-1 text-sm font-bold text-ink" data-testid="count">{now.n} in</span>}>
            <OptionField pool={pool} setPool={setPool} deckId={deckId} handSize={handSize(deckMeta(deckId)?.mode ?? now.mode)} onDeck={(id) => setDeckId((d) => d ?? id)} />
          </Section>
        )}

        <Section title="How?">
          <div className="grid gap-2" role="radiogroup" aria-label="How to decide">
            {MODES.filter((m) => partner || m.mode === 'tide').map((m) => {
              const on = now.mode === m.mode;
              const missingLine = fits(m.mode, now.n, true, m.mode === 'strike' && theyList) ? null : need(MODE_RANGE[m.mode], now.n);
              return (
                <div key={m.mode} className={cx('rounded-card border-2 bg-surface transition-colors', on ? 'border-primary shadow-card' : 'border-line', missingLine && !on && 'opacity-80')}>
                  <button type="button" role="radio" aria-checked={on} onClick={() => choose(m.mode)} className="flex min-h-16 w-full items-center gap-3 rounded-card px-4 py-3 text-left">
                    <span aria-hidden="true" className={cx('grid size-11 shrink-0 place-items-center rounded-pill text-2xl', on ? 'bg-primary-soft' : 'bg-surface-2')}>{m.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg font-semibold leading-tight">{m.name}</span>
                      <span className="block text-sm text-ink-2">{m.promise}</span>
                    </span>
                    <span aria-hidden="true" className={cx('size-5 shrink-0 rounded-pill border-2', on ? 'border-[6px] border-primary' : 'border-line-strong')} />
                  </button>
                  {missingLine && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-3 text-sm text-ink-2">
                      <span>{missingLine.line}</span>
                      {missingLine.trimTo !== undefined && (
                        <Button size="sm" variant="secondary" onClick={() => { setPool((p) => trimPool(p, missingLine.trimTo!)); setMode(m.mode); }}>Trim to {missingLine.trimTo}</Button>
                      )}
                    </div>
                  )}
                  {on && m.mode === 'strike' && partner && (
                    <div className="px-4 pb-4">
                      <SegmentedControl label="Who lists?" value={theyList ? 'them' : 'me'} onChange={(v) => setTheyList(v === 'them')}
                        options={[{ value: 'me', label: "I'll list" }, { value: 'them', label: `${partner.name} lists` }]} />
                    </div>
                  )}
                  {on && m.mode === 'tide' && !missingLine && (
                    <div className="grid gap-2 px-4 pb-4">
                      <SegmentedControl label="With what?" value={now.tool} onChange={setTool} options={TOOLS.map((t) => ({ ...t, disabled: !toolFits(t.value, now.n) }))} />
                      <p className="text-sm text-ink-2">{TOOLS.filter((t) => !toolFits(t.value, now.n)).map((t) => `${t.label}: ${TOOL_RANGE[t.value][0] === TOOL_RANGE[t.value][1] ? 'exactly 2' : `${TOOL_RANGE[t.value].join(' to ')}`} options.`).join(' ')}</p>
                      {now.n === 2 && now.tool !== 'clams' && <Switch label="Best of three" value={best3} onChange={setBest3} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {!partner && (
            <div className="mt-3"><PartnerGate compact title="Swipe and Strike-out take two" body="The tide works for one. The other ways open up when your partner joins the Raft." /></div>
          )}
        </Section>
      </Stack>
    </Screen>
  );
}
