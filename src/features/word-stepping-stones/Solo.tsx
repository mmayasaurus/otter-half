// Practice (spec 3.6): one stream after another, offline and unhurried.
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { now, usePartner } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Screen, SegmentedControl, Sheet } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import { warmUp } from '@/kits/word-puzzle-kit';
import { BoardBody, Controls, Field, Strip, useBoard } from './Board';
import { TIER_HINT, TIER_NAME, t } from './copy';
import { Finish } from './Finish';
import { crossingFromPair } from './generate';
import { DictNote, OfflineChip } from './parts';
import { LENGTHS, TIERS, readRun, soloKey } from './rules';
import type { Len, PlayTier, SoloRun } from './rules';
import { nextSolo, stepSolo, usePractice } from './store';
import { Loading } from './Waiting';

export const LEN_SETTING = 'word-stepping-stones.len';
export const asLen = (value: string | null, or: Len): Len => (value === '4' ? 4 : value === '5' ? 5 : or);
export const asTier = (value: string | null): PlayTier => TIERS.find((x) => x === value) ?? 'short';

function Practice({ id, cur }: { id: string; cur: SoloRun }) {
  const run = readRun(cur.run);
  const board = useBoard({
    thing: id, x: cur.x, from: cur.x.start, path: run.path, steps: run.steps, goal: cur.x.target, open: run.end === null,
    lay: (w, ears) => void stepSolo(id, { t: 'lay', w, at: now(), ears }),
    back: (ears) => void stepSolo(id, { t: 'back', at: now(), ears }),
  });
  return (
    <BoardBody strip={<Strip board={board} />} field={<Field board={board} />} controls={<Controls board={board} onSwim={() => void stepSolo(id, { t: 'swim', at: now() })} />} />
  );
}

export function Solo() {
  const nav = useNav();
  const partner = usePartner();
  const { dict, status, retry } = useDictionary();
  const { doc, loading } = usePractice();
  const [lenSetting] = useMySetting<Len>(LEN_SETTING, 4);
  const [choosing, setChoosing] = useState(false);
  const len = asLen(nav.query.get('len'), lenSetting);
  const tier = asTier(nav.query.get('dist'));
  const key = soloKey(len, tier);
  const cur = doc?.cur?.[key] ?? null;
  const over = cur ? readRun(cur.run).end !== null : false;
  // Endings I watched happen are played; one found on arrival is simply shown.
  const [live, setLive] = useState<string | null>(null);
  const number = doc?.n?.[key] ?? 1;
  const tag = `${key}.${number}`;
  if (cur && !over && live !== tag) setLive(tag);

  const pair = import.meta.env.DEV ? nav.query.get('pair') : null;
  const start = () => {
    if (!dict) return;
    warmUp(dict, len === 4 ? 'ladder4' : 'ladder5');
    const [a, b] = pair?.split('-') ?? [];
    nextSolo(dict, len, tier, (a && b && crossingFromPair(dict, a, b, tier)) || undefined);
  };
  const asked = useRef('');
  const missing = !loading && dict !== null && !cur;
  useEffect(() => {
    if (!missing || asked.current === key) return;
    asked.current = key;
    start();
    // Starts once per missing crossing: the stored one then takes over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing, key]);

  const title = `${TIER_NAME[tier]} · ${len} letters`;
  if (loading) return <Loading title={title} />;
  if (!cur) {
    return <Screen title={title} back={() => nav.go('/')} actions={<OfflineChip />}><DictNote status={status === 'ready' ? 'loading' : status} retry={retry} /></Screen>;
  }
  const run = readRun(cur.run);
  const choose = (to: { len?: Len; dist?: PlayTier }) => nav.go(`/solo?len=${to.len ?? len}&dist=${to.dist ?? tier}`, { replace: true });
  const chooser = (
    <Sheet open={choosing} onClose={() => setChoosing(false)} title="Change distance">
      <div className="flex flex-col gap-4">
        <SegmentedControl label="Letters" value={len} onChange={(n: Len) => choose({ len: n })} options={LENGTHS.map((n) => ({ value: n, label: `${n} letters` }))} />
        <SegmentedControl label="Distance" value={tier} onChange={(d: PlayTier) => choose({ dist: d })} options={TIERS.map((d) => ({ value: d, label: TIER_NAME[d] }))} />
        <p className="text-center text-sm text-ink-2">{TIER_NAME[tier]}: {TIER_HINT[tier]}</p>
        <Button block onClick={() => setChoosing(false)}>Go</Button>
      </div>
    </Sheet>
  );
  if (!over) {
    return (
      <Screen title={title} subtitle={`Crossing ${number}`} back={() => nav.go('/')} scroll={false} padded={false} actions={<OfflineChip />}>
        <Practice key={tag} id={key} cur={cur} />
        {chooser}
      </Screen>
    );
  }
  return (
    <Screen
      title={title} subtitle={`Crossing ${number}`} back={() => nav.go('/')} actions={<OfflineChip />}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setChoosing(true)}>Change distance</Button>
          <Button className="flex-1" loading={!dict && status === 'loading'} disabled={!dict} onClick={start}>Next crossing</Button>
        </div>
      }
    >
      <div className="mx-auto max-w-md">
        <Finish
          key={tag} thing={`solo.${tag}`} x={cur.x} crossed={run.end === 'across'} steps={run.steps} path={run.path} ears={run.ears}
          heading="Your crossing" partner={partner} fresh={live === tag} note={run.end === 'cap' ? t('capHit') : null}
        />
      </div>
      {chooser}
    </Screen>
  );
}

