// What opens over the lobby: a new duel, the categories, how it works, and the comfort settings.
import { useState } from 'react';
import { useMySetting } from '@/core/services';
import { Button, SegmentedControl, Sheet, Switch, toast } from '@/core/ui';
import { ComfortPanel } from '@/kits/party-deck-kit';
import { MIN_CATEGORIES, type Pace } from '../config';
import { CATEGORIES } from '../content';
import type { Bank } from '../hooks/useBank';

export const PACE_WORDS: Record<Pace, { label: string; line: string }> = {
  brisk: { label: 'Brisk', line: '20 seconds a question, with a little extra for being quick.' },
  easy: { label: 'Easy', line: '40 seconds a question, with a little extra for being quick.' },
  untimed: { label: 'No clock', line: 'As long as you like. Nothing runs out and speed earns nothing.' },
};

export function DuelSheet({ open, live, onClose, onLive, onLeg, busy }: {
  open: boolean; live: boolean; onClose: () => void; onLive: (pace: Pace) => void; onLeg: () => void; busy: boolean;
}) {
  const [pace, setPace] = useMySetting<Pace>('party-trivia.pace', 'brisk');
  return (
    <Sheet open={open} onClose={onClose} title={live ? 'A live Duel' : 'A Duel leg'}
      footer={<Button size="lg" block loading={busy} onClick={() => (live ? onLive(pace) : onLeg())}>{live ? 'Set it up' : 'Deal my leg'}</Button>}>
      <div className="flex flex-col gap-4 text-base leading-relaxed text-ink">
        <p>{live ? 'Seven rounds, side by side or miles apart. You take turns choosing the category, and the last round counts double.'
          : 'Seven questions and a tide-breaker for you now. The very same eight float over for your partner to play whenever they like.'}</p>
        {live ? (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-ink-2">Pace</h3>
            <SegmentedControl<Pace> label="Pace" value={pace} onChange={(value) => void setPace(value)}
              options={(['brisk', 'easy', 'untimed'] as const).map((value) => ({ value, label: PACE_WORDS[value].label }))} />
            <p className="text-sm text-ink-2">{PACE_WORDS[pace].line}</p>
          </div>
        ) : <p className="text-sm text-ink-2">No clock in a leg. 100 points for each one you know, 200 for the seventh.</p>}
      </div>
    </Sheet>
  );
}

export function CategoriesSheet({ open, onClose, bank }: { open: boolean; onClose: () => void; bank: Bank }) {
  const on = new Set(bank.enabled);
  return (
    <Sheet open={open} onClose={onClose} title="Categories" description="Shared by the two of you. Used for Duels, Climbs and the Spar.">
      <ul className="flex flex-col gap-1">
        {CATEGORIES.map((c) => (
          <li key={c.id}>
            <Switch label={c.title} description={`${c.counts[0] + c.counts[1] + c.counts[2]} questions`} leading={c.glyph} value={on.has(c.id)}
              onChange={(value) => { if (!bank.toggle(c.id, value)) toast(`Keep at least ${MIN_CATEGORIES === 6 ? 'six' : MIN_CATEGORIES} in play.`); }} />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function ComfortSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Comfort" size="full"><ComfortPanel /></Sheet>;
}

const HOW: { title: string; glyph: string; lines: string[] }[] = [
  { title: 'Daily Six', glyph: '🐚', lines: [
    'Six questions a day, the same six for both of you.',
    'Two easy, three medium, one hard, all from different categories.',
    'Pick an answer, lock it in, and see at once whether you had it.',
    'Your picks stay sealed until you have both played.',
    'Then you find out what you knew between you. Nobody is ranked.',
  ] },
  { title: 'Duel', glyph: '⚓', lines: [
    'Seven questions, 100 points each, and the last one counts double.',
    'Live: ready up together and take turns picking the category.',
    'As a leg: play yours now and theirs waits for whenever.',
    'Finish level and the nearer guess on the tide-breaker takes it.',
    'You both earn the same Shells, whoever takes the tide.',
  ] },
  { title: 'Climb', glyph: '🧗', lines: [
    'One team, twelve steps, and three ropes for the slips.',
    'You take turns to answer; the questions get harder as you go.',
    'Stuck? Ask for a hand. Your partner can wash two answers away or swap seats, once each.',
    'Steps 4 and 8 are ledges: run out of rope above one and it catches you, once.',
    'Stars wait at steps 6, 9 and 12. The highest step you clear is yours to keep.',
  ] },
  { title: 'Spar with Barnacle', glyph: '🦦', lines: [
    'Just you and the house otter, seven rounds, no clock.',
    'You always choose the category.',
    'He knows a lot. He is also wrong with great confidence.',
    'It works offline and never touches your shared record.',
    'Your first three spars of a day earn a few Shells.',
  ] },
];

export function HowSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [mode, setMode] = useState(0);
  const how = HOW[mode]!;
  return (
    <Sheet open={open} onClose={onClose} title="How it works">
      <div className="flex flex-col gap-4">
        <SegmentedControl<number> label="Mode" value={mode} onChange={setMode} size="sm"
          options={[{ value: 0, label: 'Six' }, { value: 1, label: 'Duel' }, { value: 2, label: 'Climb' }, { value: 3, label: 'Spar' }]} />
        <h3 className="font-display text-xl font-semibold text-ink"><span aria-hidden="true">{how.glyph}</span> {how.title}</h3>
        <ol className="flex flex-col gap-3">
          {how.lines.map((line, i) => (
            <li key={line} className="flex gap-3 text-base leading-snug text-ink">
              <span aria-hidden="true" className="nums flex h-6 w-6 flex-none items-center justify-center rounded-full bg-tone-soft text-sm font-bold">{i + 1}</span>
              <span className="min-w-0">{line}</span>
            </li>
          ))}
        </ol>
      </div>
    </Sheet>
  );
}
