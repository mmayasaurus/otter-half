// Notes pinned to the chart: the paper tag, the little desk to write one at, and all of them in one list.
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { Button, EmptyState, Sheet, Switch, TextArea, cx, toast } from '@/core/ui';
import { hash32 } from '@/kits/rpg-engine';
import type { MapNode } from '@/kits/rpg-engine';
import { HeroPortrait } from '@/kits/rpg-art';
import { pinWaymark, readWaymark, unpinWaymark } from '../data';
import type { MarkDraft } from '../data';
import { nodeOf } from '../logic/map';
import { nameOf } from '../logic/names';
import type { WaymarkDoc } from '../logic/types';
import { COUNT_FROM, TEXT_MAX, cleanText, isOpen, isUnread, lengthOf, listOrder, reachedRow } from '../logic/waymarks';
import type { Road } from '../road';
import { STAMP_NAMES, say } from '../strings';
import { FlagIcon, tellError } from './bits';
import { ALL_STAMPS, FIRST_STAMPS, Stamp, isStamp } from './stamps';

/** The chapter whose line opens the other ten stamps. */
const MORE_STAMPS = 'ch3';
const draftKey = (road: Pick<Road, 'exp' | 'me'>, nodeId: string): string => `rpg-expedition.draft.${road.exp.id}.${nodeId}`;

/**
 * One note as a paper tag. Text of a folded one is never rendered, not even hidden. `shown`: its sheet is open. A sheet that
 * slides away still draws what is in it, and a note that opens just then has been seen by nobody.
 */
export function MarkTag({ road, mark, shown, where, children }: { road: Road; mark: WaymarkDoc; shown: boolean; where?: string; children?: ReactNode }): JSX.Element {
  const { me, deps, exp } = road;
  const mine = mark.from === me;
  const open = isOpen(mark, me, reachedRow(exp));
  // looked at once: it unfolds here and the flag on the chart calms down
  const fresh = useRef(isUnread(mark, me));
  useEffect(() => {
    if (!shown || !open || !isUnread(mark, me)) return;
    sfx.play('slide');
    readWaymark(deps, mark).catch(tellError);
  }, [shown, open, mark, me, deps]);
  const look = road.lookOf(mark.from);
  const who = mine ? say('mark.by.me') : say('mark.by', { name: road.nameOf(mark.from) });
  return (
    <article data-testid="waymark" data-open={open} aria-label={who} className={cx('exp-paper flex flex-col gap-2 p-3', open && fresh.current && 'exp-unfold')}>
      <div className="flex items-center gap-2">
        {look ? <HeroPortrait look={look} size={36} /> : <span className="text-adventure"><FlagIcon size={24} /></span>}
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-tight font-bold">{who}</p>
          {where && <p className="text-sm leading-tight text-ink-2 wrap-anywhere">{where}</p>}
        </div>
        {isStamp(mark.stamp) && <span className="flex-none -rotate-6 text-adventure"><Stamp id={mark.stamp} size={34} named /></span>}
      </div>
      {open
        ? mark.text && <p className="font-display text-lg leading-snug wrap-anywhere">{mark.text}</p>
        : <p className="text-ink-2 italic">{say('mark.folded')}</p>}
      {children}
    </article>
  );
}

function Stamps({ value, onChange, all }: { value: string | null; onChange(id: string | null): void; all: boolean }): JSX.Element {
  const ids = all ? ALL_STAMPS : FIRST_STAMPS;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-bold">{say('mark.stamp')}</legend>
      <div className="grid grid-cols-6 gap-1.5">
        {ids.map((id) => (
          <button
            key={id} type="button" aria-pressed={value === id} aria-label={STAMP_NAMES[id]} onClick={() => { sfx.play('tap'); onChange(value === id ? null : id); }}
            className={cx('grid min-h-11 place-items-center rounded-control border-2 transition-transform active:scale-95', value === id ? 'border-adventure bg-adventure-soft text-adventure' : 'border-line bg-surface text-ink-2')}
          ><Stamp id={id} size={26} /></button>
        ))}
      </div>
      {!all && <p className="text-sm text-ink-2">{say('mark.more')}</p>}
    </fieldset>
  );
}

/** Writes or edits my Waymark on one stop. Half a thought is kept on this phone until it is pinned. */
export function MarkDesk({ road, node, onDone }: { road: Road; node: MapNode; onDone(): void }): JSX.Element {
  const { exp, me, deps, campaign, online } = road;
  const old = road.marks.find((m) => m.nodeId === node.id && m.from === me);
  const [draft, setDraft] = useState<MarkDraft>(() => getPref<MarkDraft | null>(draftKey(road, node.id), null)
    ?? (old ? { text: old.text, stamp: old.stamp, onArrival: old.onArrival } : { text: '', stamp: null, onArrival: false }));
  const change = (p: Partial<MarkDraft>): void => {
    const next = { ...draft, ...p };
    setDraft(next);
    setPref(draftKey(road, node.id), next);
  };
  const n = lengthOf(draft.text);
  const hintLine = (['mark.ph.0', 'mark.ph.1', 'mark.ph.2'] as const)[hash32(`${exp.id}.${node.id}`) % 3]!;
  const pin = (): void => {
    pinWaymark(deps, exp, node.id, draft, { heroName: road.myName, partnerOnMap: road.partnerOnMap }).then((r) => {
      if (r === 'full') { toast(say('mark.full'), { key: 'waymark' }); return; }
      if (r === 'empty') return;
      setPref(draftKey(road, node.id), null);
      sfx.play('place');
      toast(say(online ? 'mark.pinned' : 'mark.pinned.offline'), { key: 'waymark' });
      onDone();
    }, tellError);
  };
  return (
    <div className="flex flex-col gap-4 pb-2">
      <TextArea
        label={say('mark.text')} value={draft.text} minRows={2} maxRows={5} placeholder={say(hintLine)}
        onChange={(text) => change({ text: Array.from(text).slice(0, TEXT_MAX).join('') })}
        {...(n >= COUNT_FROM ? { hint: say('mark.count', { n: TEXT_MAX - n }) } : {})}
      />
      <Stamps value={draft.stamp} onChange={(stamp) => change({ stamp })} all={campaign.linesTied.includes(MORE_STAMPS)} />
      <Switch label={say('mark.arrive')} description={say('mark.arrive.why')} value={draft.onArrival} onChange={(onArrival) => change({ onArrival })} />
      <Button block size="lg" disabled={!cleanText(draft.text) && !draft.stamp} onClick={pin}>{say('mark.pin')}</Button>
    </div>
  );
}

/** The notes on one stop, each with what its reader may do. */
export function MarksAt({ road, nodeId, shown, onWrite }: { road: Road; nodeId: string; shown: boolean; onWrite(): void }): JSX.Element | null {
  const { me, deps } = road;
  const here = road.marks.filter((m) => m.nodeId === nodeId).sort((a, b) => a.at - b.at);
  if (!here.length) return null;
  const mine = here.some((m) => m.from === me);
  return (
    <div className="flex flex-col gap-3">
      {here.map((m) => (
        <MarkTag key={m.id} road={road} mark={m} shown={shown}>
          <div className="flex flex-wrap gap-2">
            {m.from === me ? (
              <>
                <Button size="sm" variant="secondary" onClick={onWrite}>{say('mark.change')}</Button>
                <Button size="sm" variant="ghost" onClick={() => { unpinWaymark(deps, m.id).then(() => toast(say('mark.unpinned'), { key: 'waymark' }), tellError); }}>{say('mark.unpin')}</Button>
              </>
            ) : !mine && <Button size="sm" variant="secondary" onClick={onWrite}>{say('mark.reply')}</Button>}
          </div>
        </MarkTag>
      ))}
    </div>
  );
}

export const placeOf = (road: Pick<Road, 'exp' | 'index' | 'ch'>, nodeId: string): string => {
  const node = nodeOf(road.exp.map, nodeId);
  return node ? `${say('node.row', { n: node.row + 1 })} · ${nameOf(road.index, road.ch, node, road.exp.path.includes(node.id))}` : '';
};
export function MarkList({ road, open, onClose, onNode }: { road: Road; open: boolean; onClose(): void; onNode?(id: string): void }): JSX.Element {
  // the order of the moment it was opened: reading one does not make the others jump
  const order = useRef<Record<string, number>>({});
  if (!open) order.current = {};
  const marks = listOrder(road.marks, road.me).map((m, i) => ({ m, at: (order.current[m.id] ??= i) })).sort((a, b) => a.at - b.at);
  return (
    <Sheet open={open} onClose={onClose} title={say('map.marks')} tone="adventure">
      {marks.length === 0 ? <EmptyState compact icon={<span className="text-adventure"><FlagIcon size={40} /></span>} title={say('mark.none.title')} body={say('mark.none.body')} /> : (
        <div className="flex flex-col gap-3 pb-2">
          {marks.map(({ m }) => (
            <MarkTag key={m.id} road={road} mark={m} shown={open} where={placeOf(road, m.nodeId)}>
              {onNode && <div><Button size="sm" variant="ghost" onClick={() => onNode(m.nodeId)}>{say(m.from === road.me ? 'mark.change' : 'mark.reply')}</Button></div>}
            </MarkTag>
          ))}
        </div>
      )}
    </Sheet>
  );
}
