import { useEffect, useMemo, useState, type JSX } from 'react';
import { ChevronDown } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Badge, Button, cx, Sheet } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { hash32 } from '@/kits/rpg-engine';
import type { HeroBuild, PartySnapshot, StandingOrders } from '@/kits/rpg-engine';
import { ORDERS, say, STANCE_NAME, TRY_HEADER } from '../../content/copy';
import { sentence } from '../../orders';
import { RopeGlyph } from '../../parts/RopeQuote';
import { useIndex } from '../../saveReads';
import { tryOrders, type TryLine, type TryReport, type TryResult } from '../../tryOrders';

/** "Everything as the player reads it, minus the full stop": a quote inside a sentence. */
const quote = (s: string): string => s.replace(/\.$/, '');

function Line({ line, orders }: { line: TryLine; orders: StandingOrders }): JSX.Element {
  const c = useIndex();
  const m = line.mine;
  const rule = m?.why === 'rule' ? orders.rules[m.rule] : undefined;
  return (
    <li className="leading-snug">
      {line.text}
      {m && (
        <span className={cx('mt-0.5 flex items-start gap-1.5 text-sm', rule ? 'font-bold' : 'text-ink-2')} data-quote={m.why}>
          {rule && <RopeGlyph />}
          <span className="min-w-0">
            {rule && m.why === 'rule' ? <>{say(ORDERS.slot, { n: m.rule + 1 })}: <q>{quote(sentence(c, rule))}</q></> : m.why === 'splice' ? say(ORDERS.splice) : say(ORDERS.instinct, { stance: say(STANCE_NAME[orders.stance]) })}
          </span>
        </span>
      )}
    </li>
  );
}

function Fight({ fight, orders, open, onToggle, id }: { fight: TryResult; orders: StandingOrders; open: boolean; onToggle(): void; id: string }): JSX.Element {
  const end = fight.outcome === 'settled' ? say(ORDERS.settledIn, { n: fight.rounds.length }) : say(fight.outcome === 'regroup' ? ORDERS.regroup : ORDERS.long);
  return (
    <div className="overflow-hidden rounded-card border-2 border-line bg-surface">
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left">
          <span className="min-w-0 flex-1"><span className="block font-display text-base leading-tight font-semibold">{fight.title}</span><span className="block text-sm text-ink-2">{end}</span></span>
          <ChevronDown size={20} aria-hidden className={cx('flex-none transition-transform', open && 'rotate-180')} />
        </button>
      </h3>
      {open && (
        <ol id={id} className="flex flex-col gap-3 border-t border-line px-3.5 py-3">
          {fight.rounds.map((r) => (
            <li key={r.n}>
              <h4 className="mb-1 text-sm font-bold text-ink-2">Round {r.n}</h4>
              <ul className="flex flex-col gap-1.5">{r.lines.map((l, i) => <Line key={i} line={l} orders={orders} />)}</ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function TryIt({ hero, orders, partnerOrders, snapshot, onClose }: {
  hero: HeroBuild; orders: StandingOrders; partnerOrders: StandingOrders; snapshot: PartySnapshot; onClose(): void;
}): JSX.Element {
  const c = useIndex();
  const [press, setPress] = useState(0);
  const [report, setReport] = useState<TryReport>();
  const [open, setOpen] = useState<number | null>(0);
  const names = useMemo(() => Object.fromEntries(snapshot.heroes.map((h) => [h.uid, h.build.name])), [snapshot]);
  useEffect(() => {
    // after the sheet has painted, in one go
    const t = setTimeout(() => {
      const mine = snapshot.heroes.find((h) => h.build.memberId === hero.memberId);
      const at = performance.now();
      const r = tryOrders({ index: c, party: snapshot, myUid: mine?.uid ?? 'a', orders, partnerOrders, seed: hero.memberId, press, names });
      if (import.meta.env.DEV) document.documentElement.dataset.tryMs = String(Math.round(performance.now() - at));
      setReport(r);
      sfx.play(r.settled > 0 ? 'success' : 'pop', { volume: 0.5 });
    }, 0);
    return () => clearTimeout(t);
  }, [c, hero.memberId, names, orders, partnerOrders, press, snapshot]);

  const kind = report && (report.settled === 3 ? 'all' : report.settled === 0 ? 'none' : 'mixed');
  return (
    <Sheet
      open onClose={onClose} title={say(ORDERS.watch)} size="full" tone="adventure"
      footer={<Button block variant="secondary" onClick={() => { setPress(press + 1); setOpen(0); haptics.light(); sfx.play('whoosh', { volume: 0.5 }); }}>{say(ORDERS.again)}</Button>}
    >
      {!report || !kind ? <p role="status" className="py-8 text-center text-ink-2">{say(ORDERS.loading)}</p> : (
        <div className="flex flex-col gap-3 pb-3" data-testid="try-it" data-press={press}>
          <div className="flex items-center gap-3">
            <HeroPortrait look={hero.look} size={52} expression={kind === 'none' ? 'oops' : 'grin'} />
            <p aria-live="polite" className="min-w-0 font-display text-lg leading-snug font-semibold">{say(TRY_HEADER[kind][hash32(`${hero.memberId}|${press}`) % 4]!)}</p>
          </div>
          {report.fights.map((f, i) => <Fight key={`${press}-${i}`} id={`try-${i}`} fight={f} orders={orders} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}
          {orders.rules.length > 0 && (
            <ul className="flex flex-col gap-1.5 rounded-card bg-surface-2 p-3.5" data-testid="tally">
              {orders.rules.map((r, i) => (
                <li key={i} className="flex items-start justify-between gap-3 text-sm">
                  <span className="min-w-0"><strong>{i + 1}.</strong> {sentence(c, r)}</span>
                  <Badge className="flex-none" tone={report.tally[i] ? 'good' : 'neutral'}>{report.tally[i] ? say(ORDERS.tally, { n: report.tally[i] }) : say(ORDERS.unused)}</Badge>
                </li>
              ))}
            </ul>
          )}
          <p className="text-center text-sm text-ink-2">{say(ORDERS.practice)}</p>
        </div>
      )}
    </Sheet>
  );
}
