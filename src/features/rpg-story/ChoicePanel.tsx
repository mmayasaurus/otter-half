// A choice one of the two makes (spec 3.5, 4.6). A Crossroads nobody has to be asked about uses the same buttons.
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';
import { haptics } from '@/core/fx';
import { useDoc } from '@/core/sdk';
import { Button, toast } from '@/core/ui';
import { CHOICE_TAG } from '@/kits/rpg-ui';
import type { SceneChoice } from '@/kits/rpg-ui';
import { LEAD } from './book';
import { DecisionCard, LineFrame, Note, t } from './parts';
import type { LineLike } from './parts';
import { nextLead } from './rules/vote';
import { optionsFor, seatName } from './rules/walk';
import type { Gate, ShownOption, StepOf } from './rules/walk';
import type { SBeatOf } from './script';
import { STRINGS } from './strings';
import type { Id, LeadDoc } from './types';
import { useAct, book } from './useScene';
import type { Scene } from './useScene';

const SETTLE_MS = 180;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** The small print of an option: whose skill opens it, or what the scene wrote there. */
export function tagOf(scene: Scene, o: ShownOption): Pick<SceneChoice, 'tag' | 'tone'> {
  if (o.hero) return { tag: t(STRINGS.theyKnow, { hero: seatName(scene.cast, o.hero) }), tone: scene.seat === o.hero ? 'me' : 'partner' };
  const raw = o.option.tag;
  return raw ? { tag: (CHOICE_TAG as Record<string, string>)[raw] ?? raw } : {};
}

export function ChoicePanel({ scene, line, gate, step, onNext }: {
  scene: Scene; line: LineLike | null; gate?: Gate; step?: StepOf<'choice'>; onNext(): void;
}): JSX.Element {
  const act = useAct();
  const { data: leadDoc } = useDoc<LeadDoc>(LEAD, 'main');
  const wrap = useRef<HTMLDivElement>(null);
  const { send } = scene.live;
  const beat = gate?.beat as SBeatOf<'choice'> | undefined;
  const beatId = beat?.id;
  useEffect(() => () => { if (beatId) send({ t: 'look', beat: beatId, opt: null }); }, [beatId, send]);

  if (step || !gate || !beat) {
    return <LineFrame scene={scene} line={line} onNext={onNext}>{step && <DecisionCard scene={scene} step={step} />}</LineFrame>;
  }
  const alternate = beat.lead === 'alternate';
  const pair = scene.partner ? [scene.me, scene.partner] : [scene.me];
  const lead = alternate ? nextLead(pair, leadDoc?.last, scene.page.openedBy) : scene.me;
  const mine = lead === scene.me || !scene.inRun.includes(lead);
  const shown = optionsFor(beat.options, gate.facts, scene.page.chapterId, scene.cast, null);
  const looking = !mine && scene.live.look?.beat === beat.id ? scene.live.look.opt : null;

  const pick = (id: Id): void => {
    const option = shown.find((o) => o.option.id === id)?.option;
    if (!option || !mine) return;
    haptics.tap();
    act.go('pick', async () => {
      await wait(SETTLE_MS);
      const w = await book.choose(scene.ref, { beat: beat.id, visit: gate.visit, pick: id, label: option.label, by: scene.me, alternate });
      const m = book.marked(w.page, beat.id, gate.visit);
      if (!w.mine && m?.k === 'choice' && m.by !== scene.me) toast(t(STRINGS.first, { partner: scene.partnerName, label: m.label }));
    });
  };
  const look = (target: EventTarget): void => {
    if (!mine || !scene.partnerIn) return;
    const button = (target as HTMLElement).closest('button');
    const at = [...(wrap.current?.querySelectorAll('button') ?? [])].filter((b) => shown.some((o) => b.textContent?.startsWith(o.option.label))).indexOf(button!);
    if (at >= 0) send({ t: 'look', beat: beat.id, opt: shown[at]!.option.id });
  };
  const choices = shown.map((o): SceneChoice => ({
    id: o.option.id, label: o.option.label, ...tagOf(scene, o), disabled: !mine || act.busy !== null,
    ...(looking === o.option.id ? { tag: t(STRINGS.looking, { partner: scene.partnerName }), tone: 'partner' as const } : {}),
  }));
  return (
    <div ref={wrap} className="flex flex-1 flex-col" onPointerOver={(e) => look(e.target)} onFocus={(e) => look(e.target)}>
      <LineFrame scene={scene} line={line} choices={choices} onChoice={pick}>
        <Note text={act.note} />
        {!mine && <p className="story-lead text-sm font-semibold text-ink-2" data-testid="lead">{t(STRINGS.leadTheirs, { partner: scene.partnerName })}</p>}
        {mine && alternate && scene.partnerIn && (
          <div className="story-lead flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-ink-2" data-testid="lead">{STRINGS.leadMine}</p>
            <Button size="sm" variant="ghost" disabled={act.busy !== null} onClick={() => act.go('pass', () => book.setLead(scene.me))}>{STRINGS.youPick}</Button>
          </div>
        )}
      </LineFrame>
    </div>
  );
}

/** A vote with one voter: Fray never argues, and nobody who is elsewhere is waited for. */
export function LoneCrossroads({ scene, line, gate }: { scene: Scene; line: LineLike | null; gate: Gate }): JSX.Element {
  const act = useAct();
  const beat = gate.beat as SBeatOf<'crossroads'>;
  const shown = optionsFor(beat.options, gate.facts, scene.page.chapterId, scene.cast, scene.seat);
  return (
    <LineFrame
      scene={scene} line={line} choices={shown.map((o) => ({ id: o.option.id, label: o.option.label, ...tagOf(scene, o), disabled: act.busy !== null }))}
      onChoice={(id) => {
        haptics.tap();
        act.go('pick', async () => {
          await wait(SETTLE_MS);
          await book.cross(scene.ref, beat.id, gate.visit, () => ({
            k: 'cross', picks: { [scene.me]: id }, labels: { [id]: shown.find((o) => o.option.id === id)?.option.label ?? id }, plays: id, how: 'solo',
          }));
        });
      }}
    >
      <Note text={act.note} />
    </LineFrame>
  );
}
