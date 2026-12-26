// One docket. Whoever opens it first unpacks it for both; the other one reads the very same paper.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, EmptyState, toast } from '@/core/ui';
import { HeroFigure } from '@/kits/rpg-art';
import { REGION_PALETTES, RegionBackdrop } from '@/kits/rpg-art-world';
import { resolveTimed } from '@/kits/rpg-engine';
import type { HeroLook } from '@/kits/rpg-engine';
import { RpgError, rpgErrorLine } from '@/kits/rpg-save';
import type { Refusal } from '@/kits/rpg-save';
import { RewardSummary, RpgNotice, SceneFrame } from '@/kits/rpg-ui';
import { errandById } from './adapters';
import { DocketGlyph } from './bits';
import { foundNothing } from './deeds';
import { useLodge } from './lodge';
import { backAt, docketFor, isBack, payloadOf } from './model';
import { T, say } from './strings';

const GONE_MS = 1500;
const SOON_MS = 5000;

/** The quay, and whoever just came back along it. */
function Quay({ look }: { look: HeroLook | undefined }): ReactNode {
  return (
    <>
      <RegionBackdrop regionId="pebble-harbor" variant="scene" decorative className="absolute inset-0 size-full" />
      {look && <span className="absolute inset-x-0 bottom-1 flex justify-center"><HeroFigure look={look} pose="cheer" size={128} /></span>}
    </>
  );
}

export function Docket({ id }: { id: string }): ReactNode {
  const nav = useNav();
  const { timers, index, core, campaign, hero: buildOf, nameOf, online, at, claim, mark, seen } = useLodge();
  const timer = timers.find((t) => t.id === id);
  const claimed = timer?.status === 'claimed';
  const done = timer ? isBack(timer, at) : undefined;
  const far = timer !== undefined && !done && backAt(timer) - now() > SOON_MS;
  const [refused, setRefused] = useState<Refusal | null>(null);
  const { go: goIn } = nav;
  const leave = useCallback(() => goIn('/', { replace: true }), [goIn]);

  // swept, or never there: a cold start gets a moment to read its cache first
  useEffect(() => {
    if (timer) return undefined;
    const wait = setTimeout(leave, GONE_MS);
    return () => clearTimeout(wait);
  }, [timer, leave]);
  // still out on the road; one that is just coming round the corner may be waited for
  useEffect(() => { if (far) leave(); }, [far, leave]);

  const asked = useRef(false);
  const open = useCallback(async (): Promise<void> => {
    asked.current = true;
    setRefused(null);
    try {
      if (!(await claim(id))) { toast(say(T.notBack), { key: 'rpg-lodge.docket' }); leave(); }
    } catch (err) {
      if (!(err instanceof RpgError)) throw err;
      setRefused(err.reason);
    }
  }, [claim, id, leave]);
  const claimable = done === true && !claimed && online;
  useEffect(() => { if (claimable && !asked.current) void open(); }, [claimable, open]);
  useEffect(() => { if (claimed) sfx.play('flip'); }, [claimed]);

  // the same result on every phone and on every later visit, also without a signal
  const bundle = useMemo(() => {
    if (!timer?.claimed || !index) return null;
    const { kind, startedAt, durationMs, seedKey, payload } = timer;
    return resolveTimed({ kind, startedAt, durationMs, seedKey, payload, ...(timer.sendOff ? { sendOff: true } : {}) }, timer.claimed.at, index).rewards ?? {};
  }, [timer, index]);

  if (!timer) return <RpgNotice kind="loading" />;
  if (!claimed) {
    if (refused && refused !== 'offline') return <EmptyState icon={<DocketGlyph size={72} />} title={rpgErrorLine(refused)} action={<Button onClick={() => void open()}>{say(T.retry)}</Button>} />;
    if (!online || refused) return <EmptyState icon={<DocketGlyph size={72} />} title={say(T.unopened)} action={online && <Button onClick={() => void open()}>{say(T.retry)}</Button>} />;
    return <p role="status" className="py-10 text-center font-display text-lg text-ink-2">{say(T.opening)}</p>;
  }
  if (!bundle) return core.status === 'missing' ? <RpgNotice kind={core.reason === 'offline' ? 'offline' : 'error'} onRetry={core.retry} /> : <RpgNotice kind="loading" />;

  const errand = errandById(index, payloadOf(timer).errandId);
  const paper = docketFor(id, Boolean(timer.sendOff), errand, campaign.seed, { note: say(T.docketNote), sendOff: say(T.docketWave) });
  const hero = nameOf(timer.ownerId);
  const owner = buildOf(timer.ownerId);
  const pin = (): void => {
    if (seen && !(id in seen.dockets)) mark({ dockets: { [id]: at } });
    leave();
  };
  return (
    <div className="flex flex-col gap-4 pb-6">
      {errand && <h2 className="font-display text-xl leading-tight font-semibold">{errand.name}</h2>}
      <SceneFrame
        regionId="pebble-harbor" tint={REGION_PALETTES['pebble-harbor']!.a} voice="form" backdrop={<Quay look={owner?.look} />} formTitle={say(T.docketTitle, { n: paper.number })} textKey={id}
        text={[paper.note, paper.sendOff, say(T.signed, { hero })].filter(Boolean).join(' ')}
      >
        {timer.sendOff && <p className="self-end rounded-pill bg-together-soft px-3 py-1 text-sm font-bold">{say(T.waved, { name: nameOf(timer.sendOff.by) })}</p>}
      </SceneFrame>
      {foundNothing(bundle) && <p className="text-center font-semibold text-ink-2">{say(T.mostlyWeather)}</p>}
      <RewardSummary bundle={bundle} forBoth={false} title={say(T.broughtBack)} doneLabel={say(T.pinUp)} onDone={pin} />
    </div>
  );
}
