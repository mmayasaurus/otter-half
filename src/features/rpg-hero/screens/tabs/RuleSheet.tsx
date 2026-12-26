import { useState, type JSX } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, cx, Sheet } from '@/core/ui';
import type { HeroBuild, Order, StandingOrders } from '@/kits/rpg-engine';
import { ORDERS, say } from '../../content/copy';
import { aimsOf, amend, cashesOf, doOptions, freshCond, isWhole, orderProblems, paramsOf, putRule, sentence, WHEN, type Choice, type RuleDraft } from '../../orders';
import { onRadioKeys, tabStop, Tick } from '../../parts/Tiles';
import { useIndex } from '../../saveReads';
import { same } from '../../growth';

function Options<T>({ label, options, value, onPick, small }: { label: string; options: readonly Choice<T>[]; value: T | undefined; onPick(v: T): void; small?: boolean }): JSX.Element {
  const none = !options.some((o) => same(o.value, value));
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onRadioKeys} className={cx('flex gap-1.5', small ? 'flex-wrap' : 'flex-col')}>
      {options.map((o, i) => {
        const on = same(o.value, value);
        return (
          <button
            key={o.label} type="button" role="radio" aria-checked={on} tabIndex={tabStop(on, none, i)} onClick={() => { onPick(o.value); sfx.play('tap'); }}
            className={cx('flex min-h-11 items-center gap-2 rounded-control border-2 px-3 py-1.5 text-left leading-tight transition-colors', on ? 'border-primary bg-primary-soft font-bold' : 'border-line bg-surface')}
          >
            <span className="min-w-0 flex-1">{o.label}{o.tag && <span className="ml-1.5 text-xs font-bold text-ink-2">{o.tag}</span>}</span>
            {on && <Tick className="flex-none" />}
          </button>
        );
      })}
    </div>
  );
}

function Words({ text }: { text: string }): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <p aria-live="polite" data-testid="rule-sentence" className="font-display text-lg leading-snug font-semibold">
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(' ').map((word, i) => (
          <motion.span key={`${i}${word}`} className="inline-block whitespace-pre" initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025, duration: 0.18 }}>{`${word} `}</motion.span>
        ))}
      </span>
    </p>
  );
}

/** When, Do and On for one order. Whatever is picked, the three stay consistent; Done asks the engine once more. */
export function RuleSheet({ hero, orders, at, maxRules, onDone, onClose }: {
  hero: HeroBuild; orders: StandingOrders; at: number; maxRules: number; onDone(next: StandingOrders): void; onClose(): void;
}): JSX.Element {
  const c = useIndex();
  const stored: Order | undefined = orders.rules[at];
  const [draft, setDraft] = useState<RuleDraft>(stored ?? {});
  const cashes = cashesOf(c, hero);
  const set = (change: RuleDraft): void => setDraft((was) => amend(c, was, change));
  const params = draft.when ? paramsOf(draft.when.k, stored?.when.k === draft.when.k ? stored.when : draft.when, cashes) : [];
  const aims = draft.use ? aimsOf(c, draft.use, draft.when, stored?.target ?? draft.target) : undefined;
  const whole = isWhole(draft) ? draft : undefined;
  const next = whole ? putRule(orders, at, whole) : undefined;
  const problem = next ? orderProblems(c, hero, next, maxRules, at)[0] : undefined;
  const when = WHEN.find((x) => x.k === draft.when?.k);
  const text = whole ? sentence(c, whole)
    : draft.when && !draft.use ? sentence(c, { when: draft.when, use: 'basic', target: 'self' }).replace(/:.*$/, ': …') : 'When …: do …';

  return (
    <Sheet
      open onClose={onClose} size="full" title={say(ORDERS.slot, { n: at + 1 })} tone="adventure"
      footer={(
        <div className="flex flex-col gap-1.5">
          {problem && <p role="alert" className="text-center text-sm font-bold">{problem.text}</p>}
          <Button block disabled={!next || problem !== undefined} onClick={() => { if (next) { haptics.light(); onDone(next); } }}>Done</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-4 pb-4">
        <div className="sticky -top-1 z-10 rounded-card border-2 border-line bg-shell-soft px-3.5 py-3 shadow-card"><Words text={text} /></div>
        <section>
          <h3 className="mb-1.5 font-display text-lg font-semibold">When</h3>
          <Options label="When" options={WHEN.map((x) => ({ value: x.k, label: x.label }))} value={draft.when?.k} onPick={(k) => { if (k !== draft.when?.k) set({ when: freshCond(k, cashes) }); }} />
          {params.length > 0 && when?.param && (
            <div className="mt-2.5 rounded-card bg-surface-2 p-3"><h4 className="mb-1.5 text-sm font-bold">{when.param}</h4><Options small label={when.param} options={params} value={draft.when} onPick={(cond) => set({ when: cond })} /></div>
          )}
        </section>
        <section>
          <h3 className="mb-1.5 font-display text-lg font-semibold">Do</h3>
          <div className="flex flex-col gap-3">
            {doOptions(c, hero, stored?.use).map((g) => (
              <div key={g.title}><h4 className="mb-1.5 text-sm font-bold text-ink-2">{g.title}</h4><Options small label={`Do: ${g.title}`} options={g.options} value={draft.use} onPick={(use) => set({ use })} /></div>
            ))}
          </div>
        </section>
        {aims && 'menu' in aims && (
          <section><h3 className="mb-1.5 font-display text-lg font-semibold">On</h3><Options small label="On" options={aims.menu} value={draft.target} onPick={(target) => set({ target })} /></section>
        )}
      </div>
    </Sheet>
  );
}
