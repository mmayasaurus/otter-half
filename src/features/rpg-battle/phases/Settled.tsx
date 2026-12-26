import { useEffect, useState, type JSX } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, Skeleton } from '@/core/ui';
import { HeroPair } from '@/kits/rpg-art';
import { LooseEnd, SnarlCenter } from '@/kits/rpg-art-world';
import type { ContentIndex, HeroLook, Id, ItemInstance, LooseEndDef, SnarlDef } from '@/kits/rpg-engine';
import { RewardSummary } from '@/kits/rpg-ui';
import type { GrantReceipt, RewardReceipt } from '@/kits/rpg-save';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';

export interface SettledProps {
  c: ContentIndex; looks: { a?: HeroLook; b?: HeroLook }; gear: { a: Id[]; b: Id[] }; names: Record<string, string>;
  /** Unit order: what settled, and what is told about it. */
  tales: readonly { id: Id; line: string }[]; wandered: 'none' | 'some' | 'all'; banter: readonly { who: 'a' | 'b'; text: string }[];
  snarlId?: Id; joint: boolean; plates: readonly { key: string; title: string; name: string; note: string }[];
  status: 'idle' | 'working' | 'ready' | 'error'; receipt?: GrantReceipt; reward?: RewardReceipt; item(uid: string): ItemInstance | undefined; offline: boolean;
  instant: boolean; onward: string; onRetry(): void; onDone(): void;
}

/** Everything is calm now. The payoff, warm and short. */
export default function Settled(p: SettledProps): JSX.Element {
  const calm = useReducedMotion();
  const quick = p.instant || calm;
  const [alone, setAlone] = useState(Boolean(p.snarlId) && !quick);
  const { snarlId, instant } = p;
  useEffect(() => {
    if (instant) return;
    sfx.play('win', { volume: 0.5 });
    haptics.success();
    if (snarlId) celebrate('stars', { sound: false });
  }, [instant, snarlId]);
  useEffect(() => {
    if (!alone) return undefined;
    const timer = setTimeout(() => setAlone(false), 1500);
    return () => clearTimeout(timer);
  }, [alone]);
  const { a, b } = p.looks;
  const artOf = (id: Id): Id => p.c.get<SnarlDef>('snarl', id)?.art ?? id;

  if (alone && snarlId) {
    return (
      <PhaseBody label={say(T.settledTitle)} className="min-h-full items-center justify-center">
        <button type="button" className="rpgb-pop flex flex-col items-center gap-2" onClick={() => setAlone(false)}><SnarlCenter snarlId={artOf(snarlId)} size={132} /><span className="font-display text-xl font-semibold">{say(T.settledTitle)}</span></button>
      </PhaseBody>
    );
  }
  return (
    <PhaseBody label={say(T.settledTitle)}>
      <div className="flex flex-col items-center gap-1 text-center">
        {a && b && <HeroPair a={a} b={b} gearA={p.gear.a} gearB={p.gear.b} scene={p.joint ? 'high-paw' : 'side-by-side'} size={112} title={say(T.settledTitle)} />}
        <h2 className="font-display text-2xl leading-tight font-semibold">{say(T.settledTitle)}</h2>
      </div>
      <ul className="flex flex-col gap-1.5">
        {p.tales.map((t, i) => {
          const def = p.c.get<LooseEndDef>('looseEnd', t.id);
          return (
            <li key={t.id} className={quick ? 'flex items-center gap-2.5' : 'rpgb-rise flex items-center gap-2.5'} style={quick ? undefined : { animationDelay: `${Math.min(1300, i * 300)}ms` }}>
              {def ? <LooseEnd defId={def.id} family={def.family} tier={def.tier} art={def.art} mood="settled" size={44} still decorative /> : <SnarlCenter snarlId={artOf(t.id)} size={44} decorative />}
              <span className="min-w-0 flex-1 leading-snug">{t.line}</span>
            </li>
          );
        })}
        {p.wandered !== 'none' && <li className="leading-snug text-ink-2">{say(p.wandered === 'all' ? T.allAway : T.awayOne)}</li>}
      </ul>
      {p.banter.length > 0 && <Banter lines={p.banter} names={p.names} />}
      {p.plates.map((x) => (
        <Card key={x.key} tone="shell" variant="flat" padded="sm" className="text-center"><p className="text-xs font-bold text-ink-2">{x.title}</p><p className="font-display text-lg leading-tight font-semibold">{x.name}</p>{x.note && <p className="text-sm leading-snug text-ink-2">{x.note}</p>}</Card>
      ))}
      {p.receipt ? (
        <RewardSummary bundle={p.receipt} item={p.item} forBoth={p.receipt.joint} title={say(T.foundTitle)} instant={p.instant} doneLabel={p.onward} onDone={p.onDone} {...(p.reward && { receipt: p.reward })} />
      ) : p.status === 'error' ? (
        <Card variant="outline" padded="sm"><p className="leading-snug">{say(T.finishAgain)}</p><Button size="sm" variant="secondary" className="mt-2" onClick={p.onRetry}>{say(T.tryAgain)}</Button></Card>
      ) : (
        <div role="status" className="flex flex-col gap-2"><p className="text-center text-sm font-semibold text-ink-2">{say(p.offline ? T.tuckingOffline : T.tucking)}</p><Skeleton height={112} /></div>
      )}
      {!p.receipt && <PhaseFooter><Button block size="lg" onClick={p.onDone}>{p.onward}</Button></PhaseFooter>}
    </PhaseBody>
  );
}

export const Banter = ({ lines, names }: { lines: readonly { who: 'a' | 'b'; text: string }[]; names: Record<string, string> }): JSX.Element => (
  <ul className="flex flex-col gap-1.5">
    {lines.map((l) => <li key={l.who + l.text} className="rpgb-bubble" data-seat={l.who}><b className="block text-xs text-ink-2">{names[l.who]}</b>{l.text}</li>)}
  </ul>
);
