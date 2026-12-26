// Count it yourself: my own cards, tapped together combination by combination (spec 3.5). Totals stay out of sight.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, pulse, sfx } from '@/core/fx';
import { Button, OtterAvatar, cx } from '@/core/ui';
import type { SeatInfo } from '@/kits/table-core-kit';
import { PlayingCard, cardName, sortHand, type CardId } from '@/kits/table-cards-kit';
import { CLAIM_LINES, COUNT, SHOW, fill } from './content';
import { claim, claimed, comboKey, groupCombos, type CountSet } from './score';
import type { Found } from './ShowPanel';

export interface CountPanelProps {
  dealNo: number;
  sets: { kind: 'hand' | 'crib'; set: CountSet }[];
  found: Found;
  onFound(next: Found): void;
  /** Everything has been looked at: `points` were spotted. */
  onDone(points: number): void;
  /** The commit can go out now. */
  ready: boolean;
  offline: boolean;
  look: SeatInfo['otter'];
  why(line: string): void;
  say(line: string): void;
}

export function CountPanel(p: CountPanelProps): ReactElement {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<CardId[]>([]);
  const [cheer, setCheer] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const { kind, set } = p.sets[at]!;
  const last = at === p.sets.length - 1;
  const mine = claimed(set, p.found[kind]);
  const groups = groupCombos(mine.combos);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [at]);

  const submit = (): void => {
    const r = claim(picked, set, p.found[kind]);
    if (!r.ok) {
      p.why(CLAIM_LINES[r.line]);
      return;
    }
    p.onFound({ ...p.found, [kind]: [...p.found[kind], ...r.add.map(comboKey)] });
    for (const c of picked) pulse(row.current?.querySelector(`[data-tc-card="${c}"]`));
    sfx.play('coin');
    haptics.light();
    setCheer((n) => n + 1);
    const words = groupCombos(r.add).map((g) => fill(COUNT.combos[g.kind]!, { k: g.size }).replace(/^A /, r.add.length > 1 ? 'a ' : 'A '));
    const what = words.join(' and ');
    p.say(fill(COUNT.added, { what: what[0]!.toUpperCase() + what.slice(1), n: r.add.reduce((sum, c) => sum + c.pts, 0) }));
    setPicked([]);
  };
  const card = (c: CardId): ReactElement => (
    <PlayingCard
      key={c} id={c} selected={picked.includes(c)} label={`${cardName(c)}${c === set.cut ? `, ${COUNT.cut}` : ''}${picked.includes(c) ? ', lifted' : ''}`}
      onTap={() => {
        haptics.tap();
        setPicked((all) => (all.includes(c) ? all.filter((x) => x !== c) : [...all, c]));
      }}
    />
  );
  return (
    <section aria-labelledby="crib-count" data-testid="count-panel" className="crib-in absolute inset-0 z-[60] flex flex-col rounded-card bg-surface shadow-card">
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-2 pt-2 *:shrink-0">
        <div className="flex items-center gap-2 px-1">
          <OtterAvatar key={`otter${cheer}`} look={p.look} size={44} mood={cheer ? 'happy' : 'calm'} className={cheer ? 'crib-pop' : undefined} />
          <div className="min-w-0 flex-1">
            <h2 id="crib-count" ref={heading} tabIndex={-1} className="font-display text-xl leading-tight outline-none">{COUNT[kind]}</h2>
            <p className="text-sm leading-tight text-ink-2">{p.offline ? COUNT.offline : COUNT.help}</p>
          </div>
          <span key={`sum${mine.pts}`} className="crib-roll nums shrink-0 font-display text-2xl" data-testid="count-found">{fill(COUNT.sofar, { n: mine.pts })}</span>
        </div>
        <div ref={row} key={at} role="group" aria-label={COUNT[kind]} className="crib-in mt-auto flex justify-center gap-1 pt-7">
          {sortHand(set.four, 'rank').map(card)}
          <span className="relative">{card(set.cut)}<span aria-hidden="true" className="absolute inset-x-0 -bottom-5 text-center text-sm font-bold text-ink-2">{COUNT.cut}</span></span>
        </div>
        <div className="mt-5 mb-auto flex min-h-9 flex-wrap justify-center gap-1.5" aria-live="polite">
          {groups.map((g) => (
            <span key={`${g.key}${g.combos.length}`} className="crib-pop inline-flex h-8 items-center gap-1 rounded-pill bg-primary-soft px-2.5 text-sm font-semibold">
              {fill(SHOW.chip[g.kind]![g.combos.length === 1 ? 0 : 1], { k: g.size })}{g.combos.length > 1 && <span className="nums">{`×${g.combos.length}`}</span>}
              <b className="nums">{`· ${g.pts}`}</b>
            </span>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line px-3 py-2">
        <Button variant="secondary" className={cx('flex-1', picked.length > 0 && 'ring-2 ring-primary')} disabled={picked.length === 0} onClick={submit}>{COUNT.submit}</Button>
        {last ? (
          <Button className="flex-1" disabled={!p.ready} onClick={() => p.onDone(p.sets.reduce((sum, x) => sum + claimed(x.set, p.found[x.kind]).pts, 0))}>{COUNT.done}</Button>
        ) : (
          <Button
            className="flex-1"
            onClick={() => {
              setPicked([]);
              setAt(at + 1);
            }}
          >
            {COUNT.next}
          </Button>
        )}
      </div>
    </section>
  );
}
