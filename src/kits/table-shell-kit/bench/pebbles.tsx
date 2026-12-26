// Bench game 1, open information: take one, two or three from the pile. Whoever takes the last one wins.
import type { ReactElement } from 'react';
import { IllegalMoveError, nextInt, otherSeat } from '@/kits/table-core-kit';
import type { RulePreset, RuleSpec, Seat, TableGame } from '@/kits/table-core-kit';
import type { RulesPage, ShellBotHandle, TableGameDef, ViewProps } from '../types';
import { usePlayEvents } from '../usePlayEvents';

export type Pile = { pile: number; turn: Seat; taken: [number, number]; most: number };
export type Take = { take: number };
export type Took = { t: 'take'; seat: Seat; count: number; from: number };
export type PileRules = { pile: number; most: number; quiet: boolean };

const game: TableGame<Pile, Take, Took, PileRules> = {
  id: 'table-four-in-a-row', version: 1,
  setup: (rules, _seed, ctx) => ({ pile: rules.pile, turn: ctx.firstSeat, taken: [0, 0], most: rules.most }),
  toMove: (s) => (s.pile === 0 ? null : s.turn),
  legalMoves: (s, seat) => (s.turn !== seat ? [] : Array.from({ length: Math.min(s.most, s.pile) }, (_, i) => ({ take: i + 1 }))),
  apply(s, m, seat) {
    if (s.turn !== seat || s.pile === 0) throw new IllegalMoveError('Not this pile, not just now.');
    if (m.take > s.most) throw new IllegalMoveError(`${s.most} is the most you can carry.`);
    if (!Number.isInteger(m.take) || m.take < 1 || m.take > s.pile) throw new IllegalMoveError('There are not that many left.');
    const taken: [number, number] = [s.taken[0], s.taken[1]];
    taken[seat] += m.take;
    return { state: { ...s, pile: s.pile - m.take, taken, turn: otherSeat(seat) }, events: [{ t: 'take', seat, count: m.take, from: s.pile }] };
  },
  outcome: (s) => (s.pile > 0 ? null : { kind: 'win', winner: otherSeat(s.turn), reason: 'last-pebble', margin: Math.abs(s.taken[0] - s.taken[1]) }),
  scores: (s) => s.taken,
  describe: (e, names) => `${names[e.seat]} takes ${e.count === 1 ? 'a pebble' : `${e.count} pebbles`}.`,
  explainIllegal: (s, m) => ((m as Take).take > s.most ? `${s.most} is the most you can carry.` : null),
  encode: (m) => String(m.take),
  decode: (t) => ({ take: Number(t) }),
};

const SPECS: RuleSpec<PileRules>[] = [
  { key: 'pile', kind: 'choice', label: 'Pebbles in the pile', help: 'More pebbles, longer game.', default: 14, options: [7, 14, 21, 28].map((n) => ({ value: n, label: String(n) })) },
  { key: 'most', kind: 'choice', label: 'Most at once', help: 'How many you may carry on one go.', default: 3, options: [2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) })) },
  { key: 'quiet', kind: 'toggle', label: 'Whispering only', help: 'No commentary while the other one is counting.', default: false },
];
const PRESETS: RulePreset<PileRules>[] = [
  { id: 'classic', title: 'Classic', blurb: 'Fourteen pebbles, up to three at a time.', kind: 'classic', rules: {} },
  { id: 'quick', title: 'Handful', blurb: 'Seven pebbles. Over before the kettle boils.', kind: 'quick', rules: { pile: 7 } },
  { id: 'cairn', title: 'Big cairn', blurb: 'Twenty-eight pebbles and bigger pockets.', kind: 'twist', rules: { pile: 28, most: 5 } },
];
const PAGES: RulesPage[] = [
  { title: 'The pile', body: 'There is **one pile** of pebbles between you.\n\nOn your go, take:\n• one pebble\n• or two\n• or three', demo: () => <Pebbles n={9} lit={3} /> },
  { title: 'The last pebble', body: 'Whoever takes the **last pebble** takes the game.', demo: () => <Pebbles n={2} lit={2} /> },
  { title: 'A small secret', body: 'Leave your other half a multiple of **four** and see what happens.', demo: () => <Pebbles n={4} lit={0} /> },
];

function Pebbles({ n, lit, tone = 'fill-primary' }: { n: number; lit: number; tone?: string }): ReactElement {
  const cols = Math.min(7, Math.max(1, n));
  const rows = Math.max(1, Math.ceil(n / cols));
  return (
    <svg viewBox={`0 0 ${cols * 40} ${rows * 40}`} className="mx-auto max-h-full w-full" style={{ maxWidth: cols * 44 }} role="img" aria-label={`${n} pebbles`}>
      {Array.from({ length: n }, (_, i) => (
        <ellipse key={i} cx={(i % cols) * 40 + 20} cy={Math.floor(i / cols) * 40 + 20 + ((i * 7) % 5) - 2} rx="15" ry="12" transform={`rotate(${(i * 37) % 24} ${(i % cols) * 40 + 20} ${Math.floor(i / cols) * 40 + 20})`} className={i >= n - lit ? tone : 'fill-line-strong'} />
      ))}
    </svg>
  );
}

/** Test switches, read from the page's address: ?view=throws | silent | twice */
const quirk = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('view');

function View(p: ViewProps<Pile, Take, Took>): ReactElement {
  usePlayEvents(p.playing, quirk === 'silent' ? () => {} : quirk === 'twice' ? () => [p.onPlayed(), p.onPlayed()] : p.onPlayed, () => new Promise((done) => setTimeout(done, 250)));
  if (quirk === 'throws' && p.view.pile < 12 && !sessionStorage.getItem('mended')) {
    sessionStorage.setItem('mended', '1');
    throw new Error('bench: this View throws once on purpose');
  }
  const going = p.playing?.reduce((n, e) => n + e.count, 0) ?? 0;
  const mark = p.proposed?.take ?? p.ghost?.take ?? p.hint?.take ?? 0;
  return (
    <div
      className="flex size-full flex-col items-center justify-center gap-5 px-4" data-view-pile={p.view.pile} data-interactive={p.interactive} data-proposed={p.proposed?.take ?? ''}
      data-ghost={p.ghost?.take ?? ''} data-hint={p.hint?.take ?? ''} data-playing={p.playing ? 'yes' : ''}
    >
      <div className="flex w-full max-w-[300px] items-center rounded-card bg-surface-2 p-3" style={{ height: 'min(220px, calc(var(--table-view-h) - 96px))' }}>
        <Pebbles n={p.view.pile} lit={going || mark} tone={going ? 'fill-accent' : p.hint && !p.proposed ? 'fill-shell' : 'fill-primary'} />
      </div>
      <div className="flex justify-center gap-3">
        {Array.from({ length: p.view.most + 1 }, (_, i) => i + 1).map((take) => (
          <button
            key={take} type="button" aria-label={`Take ${take}`} aria-pressed={p.proposed?.take === take} onClick={() => p.propose({ take })}
            className={`size-12 rounded-pill border-2 font-display text-lg font-bold ${p.proposed?.take === take ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface'} ${p.hints && p.legal.some((m) => m.take === take) ? 'ring-2 ring-tone-soft' : ''}`}
          >
            {take}
          </button>
        ))}
      </div>
    </div>
  );
}

function connect(): ShellBotHandle<Pile, Take> {
  let gone = false;
  let pace = 1;
  const best = (v: Pile): Take => ({ take: Math.min(v.pile, v.pile % (v.most + 1) || 1) });
  return {
    choose: (view, seat, _level, seed) =>
      new Promise((resolve, reject) => {
        setTimeout(() => {
          if (gone) reject(new Error('gone'));
          else resolve(game.legalMoves(view, seat)[nextInt({ seed, n: 0 }, game.legalMoves(view, seat).length)[0]]!);
        }, 900 * pace);
      }),
    hint: (view) => Promise.resolve(best(view)),
    dispose: () => {
      gone = true;
    },
    setPace: (m) => {
      pace = m;
    },
  };
}

export const pebbles: TableGameDef<Pile, Take, Took, PileRules> = {
  game, ruleSpecs: SPECS, presets: PRESETS, rulesPages: PAGES, View,
  headStarts: [{ id: 'smaller', label: 'a smaller pile', apply: (r) => ({ pile: Math.max(7, r.pile - 7) }) }],
  bot: { connect, levels: ['ripple', 'swell', 'surge'] },
  layout: { cellPx: 44 },
  comfort: {
    looks: [{
      key: 'pieceStyle', label: 'Pebbles',
      options: [
        { id: 'river', label: 'River', swatch: () => <Pebbles n={1} lit={1} /> }, { id: 'amber', label: 'Amber', swatch: () => <Pebbles n={1} lit={1} tone="fill-accent" /> },
        { id: 'shell', label: 'Shell', swatch: () => <Pebbles n={1} lit={1} tone="fill-shell" /> },
      ],
    }],
  },
  scoreLines: (s) => [{ label: 'Pebbles taken', values: [s.taken[0], s.taken[1]] }],
  feats: (final, turns) => (final.pile === 0 && turns.at(-1)?.events[0]?.count === 1 ? [{ id: 'last-one', line: 'One was enough', seat: otherSeat(final.turn), feed: false }] : []),
  coach: (v) => (v.pile % (v.most + 1) === 0 ? 'Tricky pile. Take one and look innocent.' : null),
};
