import { useEffect, type JSX } from 'react';
import { Button, Card } from '@/core/ui';
import { CampScene, NpcPortrait } from '@/kits/rpg-art-world';
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { rpgSfx } from '@/kits/rpg-ui';
import type { Seat } from '../logic/types';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';
import { Banter } from './Settled';

export interface RegroupProps {
  regionId: Id; looks: { a?: HeroLook; b?: HeroLook }; names: Record<string, string>; me: Seat; held: Seat | null; lines: readonly string[];
  banter: readonly { who: 'a' | 'b'; text: string }[]; hint: string; nearly: boolean; gentler: boolean; instant: boolean; joining: boolean; partnerName: string; busy: boolean;
  onAgain(): void; onLater(): void; onGentler(): void;
}
/** Losing, the funniest thing that happens that day. */
export default function Regroup(p: RegroupProps): JSX.Element {
  const { instant } = p;
  useEffect(() => { if (!instant) rpgSfx.kettle(); }, [instant]);
  const { a, b } = p.looks;
  return (
    <PhaseBody label={say(T.regroupTitle)}>
      {a && (
        <div className="-mx-3 -mt-2.5 overflow-hidden">
          <CampScene regionId={p.regionId} a={a} {...(b && { b })} kettle="whistling" me={p.me} aName={p.names.a} bName={p.names.b} {...(p.held && { frayHolds: true, frayHoldsSeat: p.held })} />
        </div>
      )}
      <div className="text-center">
        <h2 className="font-display text-2xl leading-tight font-semibold">{say(T.regroupTitle)}</h2>
        {p.lines.map((t) => <p key={t} className="mt-1 leading-snug text-balance">{t}</p>)}
        {p.nearly && <p className="mt-1 font-semibold">{say(T.nearly)}</p>}
      </div>
      {p.banter.length > 0 && <Banter lines={p.banter} names={p.names} />}
      <Card variant="flat" tone="adventure" padded="sm">
        <div className="flex items-center gap-3"><NpcPortrait npcId="marigold-bilge" size={48} still decorative /><div className="min-w-0 flex-1"><p className="text-xs font-bold text-ink-2">{say(T.hint)}</p><p className="leading-snug">{p.hint}</p></div></div>
      </Card>
      {p.gentler && <Button block variant="ghost" onClick={p.onGentler}>{say(T.gentler)}</Button>}
      <PhaseFooter>
        <div className="flex gap-2">
          <Button variant="secondary" size="lg" className="flex-1" onClick={p.onLater}>{say(T.menuLeave)}</Button>
          <Button size="lg" className="flex-1" loading={p.busy} onClick={p.onAgain}>{p.joining ? say(T.join, { partner: p.partnerName }) : say(T.onceMore)}</Button>
        </div>
      </PhaseFooter>
    </PhaseBody>
  );
}
