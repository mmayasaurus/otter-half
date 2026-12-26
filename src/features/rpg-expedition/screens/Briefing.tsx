// Ten seconds of looking forward to it, and one small choice. Never a gate.
import type { JSX, ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { link, go, useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { Button, Card, Chip } from '@/core/ui';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import type { ConditionDef } from '@/kits/rpg-engine';
import { rpgLinks } from '@/kits/rpg-save';
import { RpgScreen, TetherMeter } from '@/kits/rpg-ui';
import { markBriefed } from '../data';
import { nodeOf, revealedTo, rowsOf } from '../logic/map';
import { snarlAt } from '../logic/adapt';
import { pickLine, useGearArt } from '../road';
import type { Road } from '../road';
import { SETS, say } from '../strings';
import type { Line } from '../strings';
import { Glyph, Pair, PawIcon, tellError } from './bits';
import { MyRow, TheirRow, usePockets } from './Pockets';

const Part = ({ title, children }: { title: string; children: ReactNode }): JSX.Element => (
  <Card as="section" className="flex flex-col gap-2.5"><h2 className="font-display text-lg leading-tight font-semibold">{title}</h2>{children}</Card>
);

export function Briefing({ road, onSetOff }: { road: Road; onSetOff(): void }): JSX.Element {
  const { exp, ch, index, trip, me } = road;
  const nav = useNav();
  const pockets = usePockets(road);
  const gearA = useGearArt(road.seats.a, index);
  const gearB = useGearArt(road.seats.b, index);
  const rows = rowsOf(exp.map);
  const finale = nodeOf(exp.map, exp.map.finale);
  const seen = Boolean(trip.briefed[me]);
  const started = exp.path.length > 0 || exp.status !== 'active';
  const far = exp.buffs.map((b) => index?.get<ConditionDef>('condition', b)).filter((c): c is ConditionDef => c?.kind === 'far-line');
  const conditions = [...(ch?.condition ? [ch.condition] : []), ...far];
  const meal = exp.buffs.map((b) => index?.get<ConditionDef>('condition', b)).find((c) => c && /^(meal-|warm-supper)/.test(c.id));
  const readable = started ? null : revealedTo({ ...exp, at: null }, { chartLevel: road.chartLevel, buffs: exp.buffs, conditionReveal: road.conditionReveal, seenTo: 0 });
  const endLine: Line = finale?.kind === 'snarl' ? 'brief.end.snarl' : finale?.kind === 'tieup' ? 'brief.end.tieup' : finale?.kind === 'scene' ? 'brief.end.scene' : 'brief.end';
  const snarl = finale?.kind === 'snarl' ? snarlAt(index, finale.defId)?.name ?? ch?.snarlName ?? '' : '';
  const mayPack = !trip.packed[me] && exp.status === 'active';

  const setOff = (): void => {
    if (mayPack) pockets.load();
    markBriefed(road.deps, exp.id).catch(tellError);
    sfx.play('whoosh');
    onSetOff();
  };
  return (
    <RpgScreen
      title={road.title} subtitle={road.subtitle} regionId={ch?.regionId ?? exp.chapterId} party={road.view} {...(road.names ? { names: road.names } : {})}
      {...(seen ? { onBack: nav.back } : { back: rpgLinks.hub() })} steps={road.steps} padded={false}
      footer={seen ? <Button block size="lg" onClick={nav.back}>{say('brief.back')}</Button> : <Button block size="lg" onClick={setOff}>{say('brief.go')}</Button>}
    >
      <div className="relative h-44 overflow-hidden" data-testid="briefing">
        <div className="absolute inset-0" aria-hidden="true"><RegionBackdrop regionId={ch?.regionId ?? exp.chapterId} variant="scene" decorative /></div>
        <div className="absolute inset-x-0 bottom-1 flex justify-center" aria-hidden="true"><Pair crew={road} gearA={gearA} gearB={gearB} size={132} /></div>
      </div>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-center font-display text-lg leading-snug font-semibold">{pickLine(SETS.setOff, exp.id)}</p>
        <Card className="flex flex-col gap-2">
          <p className="font-bold">{say(exp.map.nodes.some((n) => n.kind === 'camp') && rows > 5 ? 'brief.way9' : 'brief.way5', { n: rows })}</p>
          {finale && <p className="flex items-center gap-3"><Glyph node={finale} state="ahead" size={40} /><span className="min-w-0 flex-1 leading-snug">{say(endLine, { snarl }, { maxLen: 60 })}</span></p>}
          {readable !== null && <p className="text-sm text-ink-2">{say('brief.read', { n: readable })}</p>}
        </Card>
        {conditions.length > 0 && (
          <Part title={say('brief.conditions')}>
            <ul className="flex flex-col gap-2">{conditions.map((c) => <li key={c.id}><p className="font-bold">{c.name}</p><p className="text-sm leading-snug text-ink-2">{c.desc}</p></li>)}</ul>
          </Part>
        )}
        <Part title={say('brief.pockets')}>
          <h3 className="text-sm font-bold">{say('brief.mine')}</h3>
          {mayPack ? <MyRow road={road} pockets={pockets} /> : <TheirRow road={{ ...road, paired: true, partner: me }} />}
          {road.paired && <h3 className="mt-1 text-sm font-bold">{say('brief.theirs', { partner: road.theirName })}</h3>}
          <TheirRow road={road} />
          {!road.online && mayPack && <p role="status" className="text-sm font-semibold">{say('brief.offline')}</p>}
          {getFeature('rpg-gear') && <div><Button size="sm" variant="ghost" onClick={() => go(link('rpg-gear', '/stores'))}>{say('brief.standing')}</Button></div>}
        </Part>
        <Part title={say('brief.aboard')}>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="flex items-center gap-1 text-adventure">
              {Array.from({ length: exp.paws }, (_, i) => <PawIcon key={i} size={24} />)}
              <span className="ml-1 font-bold text-ink">{say('brief.paws', { n: exp.paws })}</span>
            </span>
            <TetherMeter value={exp.tether} compact />
            {meal && <Chip tone="adventure">{say('brief.meal', { meal: meal.name }, { maxLen: 40 })}</Chip>}
          </div>
        </Part>
      </div>
    </RpgScreen>
  );
}
