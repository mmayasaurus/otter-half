// Two truths and one fib about yourself, saved as you type (spec 3.9, 4.7).
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { Lightbulb } from 'lucide-react';
import { rng } from '@/core/gamekit';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe } from '@/core/sdk';
import { Button, EmptyState, PartnerGate, Screen, SegmentedControl, Skeleton, TextArea, cx, toast } from '@/core/ui';
import { STATEMENT_MAX } from '../config';
import { TELL_TIPS } from '../content/tips';
import { nameOf, usePair } from '../hooks/usePair';
import { draftId, useTaleDraft } from '../hooks/useTaleDraft';
import { landed } from '../logic/tails';
import type { Three } from '../logic/types';
import { CategoryWheel } from './CategoryWheel';

const MISSING: Record<string, string> = {
  short: 'Three statements first, a few words each.', long: 'One statement is too long.', same: 'Two of them say the same thing.', 'no-fib': 'Now choose which one is the fib.',
};
const THREE: Three[] = [0, 1, 2];
/** Wheels that have come to rest since the app was opened: they do not turn again by themselves. */
const turned = new Set<string>();

/** Titles for the reel; the file is only loaded when there is something to spin. */
function useTitles(): readonly string[] {
  const [titles, setTitles] = useState<readonly string[]>([]);
  useEffect(() => {
    let here = true;
    import('../content/categories').then((m) => { if (here) setTitles(m.cards.map((c) => c.text)); }, () => { /* the wheel then shows its result without a reel */ });
    return () => { here = false; };
  }, []);
  return titles;
}

export interface EditorParts { body: ReactNode; footer: ReactNode }

/** The editor without a frame: a new set gives it a screen, a running set puts it inside the match. */
export function useTaleEditor(p: { matchId: string | null; k: number; talesEach?: 1 | 3; onSent: (matchId: string) => void; onSaved: () => void }): EditorParts {
  const me = useMe();
  const { online } = useConnection();
  const { other } = usePair();
  const { matchId, k } = p;
  const desk = useTaleDraft(matchId, k, p.talesEach);
  const titles = useTitles();
  /** The wheel turns for a fresh tale and for every re-spin on this visit, not after a reload. */
  const [turn, setTurn] = useState<boolean | null>(null);
  const { draft } = desk;
  if (turn === null && draft) setTurn(!draft.sent && draft.spin === 0 && draft.fibIndex === null && draft.s.every((t) => t === '') && !turned.has(draftId(matchId, k, me.id)));
  const onLanded = useCallback(() => { turned.add(draftId(matchId, k, me.id)); setTurn(false); }, [matchId, k, me.id]);
  const cat = draft ? landed(draft) : undefined;
  const tip = useMemo(() => rng(`${draftId(matchId, k, me.id)}:tip:${cat?.id ?? ''}`).pick([...TELL_TIPS]), [matchId, k, me.id, cat?.id]);

  if (desk.status === 'resting' || desk.status === 'error') {
    return {
      footer: undefined,
      body: <EmptyState icon="🎡" title={desk.status === 'error' ? 'The net got tangled. Try again.' : 'The wheel is resting. Try again in a moment.'} action={<Button onClick={desk.retry}>Try again</Button>} />,
    };
  }
  if (!draft || !cat || (titles.length === 0 && turn)) return { footer: undefined, body: <><Skeleton variant="card" height="9rem" /><Skeleton variant="card" height="6rem" /></> };

  const send = async (): Promise<void> => {
    haptics.medium();
    const r = await desk.send();
    if (!r) return;
    if (r.ok) { sfx.play('whoosh'); toast(`Off it goes to ${nameOf(other)}.`, { key: 'fishy-tale' }); p.onSent(r.matchId); return; }
    toast(r.message, { tone: 'warn' });
    if (r.matchId && r.matchId !== matchId) p.onSent(r.matchId); // the set exists now: the tale waits inside it
  };
  const body = (
    <div className="flex w-full flex-col gap-4 text-left">
      <CategoryWheel key={cat.id} seed={draftId(matchId, k, me.id)} cat={cat} titles={titles} spinsLeft={desk.spinsLeft} spin={turn === true}
        onLanded={onLanded} onSpinAgain={() => { setTurn(true); haptics.tap(); desk.spinAgain(); }} />
      {THREE.map((i) => (
        <TextArea key={i} label={`Statement ${i + 1}`} value={desk.s[i]} onChange={(t) => desk.write(i, t.replace(/\n/g, ' '))} minRows={2} maxRows={4} maxLength={STATEMENT_MAX} showCount
          onBlur={() => void desk.save()} />
      ))}
      <fieldset className="min-w-0">
        <legend className="mb-2 font-bold">Which one is the fib?</legend>
        <div role="radiogroup" aria-label="Which one is the fib?" className="grid grid-cols-3 gap-2">
          {THREE.map((i) => {
            const on = desk.fibIndex === i;
            return (
              <button key={i} type="button" role="radio" aria-checked={on} aria-label={`Statement ${i + 1}`} onClick={() => { desk.chooseFib(i); haptics.tap(); sfx.play('tap'); }}
                className={cx('min-h-14 rounded-[1.125rem] border-[3px] font-display text-xl font-semibold shadow-card', on ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}>
                {i + 1}{on ? <span className="ml-1.5 font-body text-sm font-bold">Fib</span> : null}
              </button>
            );
          })}
        </div>
      </fieldset>
      {desk.length !== null ? (
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">This set</p>
          <SegmentedControl label="This set" options={[{ value: '3', label: 'Three tales each' }, { value: '1', label: 'One each' }] as const} value={desk.length === 1 ? '1' : '3'} onChange={(v) => desk.setLength(v === '1' ? 1 : 3)} />
        </div>
      ) : null}
      <p className="flex items-start gap-2 px-1 text-[0.9375rem] leading-snug text-ink-2"><Lightbulb size={18} aria-hidden="true" className="mt-0.5 flex-none text-shell" />{tip}</p>
    </div>
  );
  const footer = (
    <div className="w-full">
      {desk.check !== 'ok' ? <p className="mb-2 text-center text-sm text-ink-2">{MISSING[desk.check]}</p> : null}
      <Button size="lg" block disabled={desk.check !== 'ok' || !online} loading={desk.sending} onClick={() => void send()}>{online ? 'Send the tale' : 'Send when back online'}</Button>
      <Button variant="ghost" block className="mt-1" disabled={desk.sending} onClick={() => void desk.save().then(p.onSaved)}>Save for later</Button>
    </div>
  );
  return { body, footer };
}

/** /tails/new: the first tale of a new set. */
export function NewTale(): JSX.Element {
  const nav = useNav();
  const home = (): void => nav.go('/', { replace: true });
  const { partner } = usePair();
  if (!partner) return <Screen title="Tall Tails" back={home}><PartnerGate>{null}</PartnerGate></Screen>;
  return (
      <NewTaleDesk home={home} onSent={(id) => nav.go(`/tails/m/${id}`, { replace: true })} />
  );
}

function NewTaleDesk(p: { home: () => void; onSent: (id: string) => void }): JSX.Element {
  const editor = useTaleEditor({ matchId: null, k: 0, onSent: p.onSent, onSaved: () => { toast('Your tale is on the desk.'); p.home(); } });
  return <Screen title="Tall Tails" subtitle="Two truths, one fib" back={p.home} footer={editor.footer}>{editor.body}</Screen>;
}
