// The knot comes undone and the line lights (spec 3.8 movement 4).
import { useEffect, useMemo, useState } from 'react';
import type { JSX } from 'react';
import { celebrate, haptics } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, Skeleton } from '@/core/ui';
import { Fx, HeroPair } from '@/kits/rpg-art';
import { MAIN_LINES, MooringKnot, REGION_LABELS, WorldMap, starSlot } from '@/kits/rpg-art-world';
import type { WorldMapIsland, WorldMapLine, WorldMapStar } from '@/kits/rpg-art-world';
import { manifest } from '@/kits/rpg-content';
import type { Id } from '@/kits/rpg-engine';
import { useItems, useReceipt } from '@/kits/rpg-save';
import { RewardSummary, rpgSfx } from '@/kits/rpg-ui';
import { HeroFace, t, useCalm, useStages } from './parts';
import { speak, tokensOf } from './rules/walk';
import type { StepOf } from './rules/walk';
import { resolvePull } from './script';
import { STRINGS } from './strings';
import { FRAY } from './types';
import type { Scene } from './useScene';

const MS = [400, 1100, 1700] as const;

/** The chart as it is, with this chapter's line lighting up on it. Chapters off the chart have none. */
export function useChart(scene: Scene, lighting: boolean): { islands: WorldMapIsland[]; lines: WorldMapLine[]; stars: WorldMapStar[] } {
  const { camp, ref } = scene;
  return useMemo(() => {
    const tied = new Set(camp.linesTied);
    const here = manifest.chapters.find((c) => c.id === camp.chapterId)?.index ?? 0;
    const indexOf = (id: Id): number => manifest.chapters.find((c) => c.id === id)?.index ?? -1;
    return {
      islands: manifest.chapters.map((c) => ({
        regionId: c.regionId, name: (REGION_LABELS as Record<string, string>)[c.regionId] ?? c.title, state: tied.has(c.id) ? 'tied' : c.index === here ? 'current' : c.index === here + 1 ? 'reachable' : 'far',
      })),
      lines: MAIN_LINES.map(({ index, from, to }) => {
        const mine = index === indexOf(ref.chapterId);
        const on = manifest.chapters.some((c) => c.index === index && tied.has(c.id));
        return { from, to, tied: on || (mine && lighting), justLit: mine && lighting };
      }),
      stars: camp.stars.flatMap((s) => (indexOf(s.chapterId) < 0 ? [] : [{ name: s.name, ...starSlot(indexOf(s.chapterId)) }])),
    };
  }, [camp, ref.chapterId, lighting]);
}
export const onChart = (chapterId: Id): boolean => {
  const at = manifest.chapters.find((c) => c.id === chapterId)?.index;
  return at !== undefined && MAIN_LINES.some((l) => l.index === at);
};

export function BothHeroes({ scene, pose, size = 120 }: { scene: Scene; pose: 'high-paw' | 'side-by-side'; size?: number }): JSX.Element {
  const [a, b] = scene.cast;
  const [la, lb] = [scene.looks[a.id], scene.looks[b.id]];
  if (la && lb && a.id !== FRAY && b.id !== FRAY) return <HeroPair a={la} b={lb} scene={pose} size={size} expressions={['grin', 'grin']} ids={[a.id, b.id]} />;
  return <span className="flex items-end justify-center gap-2">{[a, b].map((h) => <HeroFace key={h.id} scene={scene} hero={h} size={size * 0.6} />)}</span>;
}

interface LitProps {
  scene: Scene; step: StepOf<'pull'>; fresh: boolean; /** Only the lighting, for somebody who has been paid already. */ replay?: boolean; nextLabel?: string;
  saving: string | null; onSeen(): void; onNext(): void;
}
export function LineLit(p: LitProps): JSX.Element {
  const [again, setAgain] = useState(0);
  return <Lighting key={again} {...p} playing={p.fresh || p.replay === true || again > 0} settled={!p.fresh || again > 0} onAgain={() => setAgain((n) => n + 1)} />;
}

function Lighting({ scene, step, playing, settled, saving, nextLabel = STRINGS.party, onSeen, onNext, onAgain }: Omit<LitProps, 'fresh' | 'replay'> & { playing: boolean; /** The reward has been shown before. */ settled: boolean; onAgain(): void }): JSX.Element {
  const { calm } = useCalm();
  const { stage, skip } = useStages(MS, true, calm || !playing);
  const model = useMemo(() => resolvePull(scene.index, step.pullId), [scene.index, step.pullId]);
  const receipt = useReceipt(`run.${scene.runId}`);
  const items = useItems();
  const [paid, setPaid] = useState(settled);
  const lighting = stage >= 2;
  const chart = useChart(scene, lighting);
  const map = onChart(scene.ref.chapterId);
  const [litAt] = useState(() => now());
  const frayed = step.pull.ends.some((e) => e.by === FRAY || e.helped === 'fray');
  const over = stage >= MS.length;

  useEffect(() => {
    if (!playing || calm) return;
    if (stage === 1) { rpgSfx.knot(); haptics.medium(); }
    if (stage === 2) { rpgSfx.lineLit(); celebrate('stars'); haptics.success(); }
  }, [stage, playing, calm]);
  useEffect(() => { if (over) onSeen(); }, [over, onSeen]);

  return (
    <div className="flex flex-col gap-4" onClick={over ? undefined : skip} data-testid="lit" data-over={over || undefined}>
      {stage < 2 || !map ? (
        <div className="relative flex justify-center py-4">
          <MooringKnot regionId={scene.page.regionId} ends={{ a: 100, b: 100 }} lit={stage >= 1} size={320} className="max-w-full" />
          {playing && stage === 1 && !calm && <Fx kind="knot-undo" size={140} />}
          {playing && stage === 2 && !calm && <Fx kind="line-light" size={180} />}
        </div>
      ) : (
        <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-card shadow-card" style={{ aspectRatio: '360 / 460' }}>
          <WorldMap islands={chart.islands} lines={chart.lines} stars={chart.stars} lanterns={scene.partnerIn ? 2 : 1} {...(playing && !calm ? { litClock: { at: litAt, now: litAt } } : {})} still={!playing || calm} />
        </div>
      )}
      {stage >= 1 && <p className="story-rise text-center leading-snug font-semibold">{speak(model.done, tokensOf(scene.page))}</p>}
      {stage >= 1 && frayed && <p className="story-rise text-center text-sm leading-snug text-ink-2">{speak(model.fray, tokensOf(scene.page))}</p>}
      {over && (
        <div className="story-rise flex flex-col items-center gap-3 text-center">
          <BothHeroes scene={scene} pose="high-paw" />
          <h2 className="font-display text-2xl leading-tight font-semibold" data-testid="tied">{t(STRINGS.lit, { region: scene.regionName })}</h2>
          <p className="font-semibold text-ink-2">{STRINGS.litSub}</p>
        </div>
      )}
      {over && saving && <p role="status" className="rounded-card bg-surface-2 px-4 py-3 text-center text-sm font-semibold text-ink-2">{saving}</p>}
      {over && !saving && !receipt && <Skeleton height={96} />}
      {over && receipt && !paid && (
        <RewardSummary bundle={receipt} item={(uid) => items.find((i) => i.uid === uid)} forBoth={receipt.joint} doneLabel={nextLabel} onDone={() => { setPaid(true); onNext(); }} />
      )}
      {over && paid && (
        <div className="flex flex-col gap-2">
          <Button block size="lg" onClick={onNext}>{nextLabel}</Button>
          <Button block variant="ghost" onClick={onAgain}>{STRINGS.watchAgain}</Button>
        </div>
      )}
    </div>
  );
}
