import { useEffect, useRef, type JSX, type PointerEvent } from 'react';
import { MarkIcon, SkillIcon } from '@/kits/rpg-art';
import type { ActionOption, ContentIndex, Id, SkillDef } from '@/kits/rpg-engine';
import { FocusPips, MARK_INFO, skillMarks, SpeedTag } from '@/kits/rpg-ui';
import { say, T, DISABLED } from '../strings';

export interface TrayProps {
  options: readonly ActionOption[]; c: ContentIndex; chosen: { use: Id; splice?: 'open' | 'finish' } | undefined;
  hot: ReadonlySet<Id>; basicName: string; partnerHero: string; partnerDown: boolean;
  onPick(o: ActionOption): void;
  /** Held for a moment: the same as a second tap. */
  onHold(o: ActionOption): void;
}
const HOLD_MS = 450;
const SLIP_PX = 10;
export const reasonOf = (o: ActionOption): string | undefined => {
  if (!o.disabled) return undefined;
  return o.disabled === 'focus' ? say(DISABLED.focus, { n: o.cost }) : o.disabled === 'tether' ? say(DISABLED.tether, { n: 3 }) : say(DISABLED[o.disabled]);
};

/** Four moves, small enough that all of them, Guard and the preview fit on one screen, and the three things everybody can do. */
export function Tray({ options, c, chosen, hot, basicName, partnerHero, partnerDown, onPick, onHold }: TrayProps): JSX.Element {
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);
  const drop = (): void => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };
  useEffect(() => drop, []);
  // on a small phone the words about a move would cover the move
  const root = useRef<HTMLDivElement>(null);
  const use = chosen?.use;
  useEffect(() => { if (use) root.current?.querySelector('[aria-pressed=true]')?.scrollIntoView?.({ block: 'nearest' }); }, [use]);
  const press = (e: PointerEvent<HTMLElement>): void => {
    drop();
    held.current = false;
    const use = (e.target as Element).closest<HTMLElement>('[data-use]')?.dataset.use;
    const o = options.find((x) => x.use === use);
    if (!o) return;
    hold.current = { x: e.clientX, y: e.clientY, timer: window.setTimeout(() => { held.current = true; onHold(o); }, HOLD_MS) };
  };
  const slip = (e: PointerEvent<HTMLElement>): void => {
    if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > SLIP_PX) drop();
  };
  const skills = options.flatMap((o) => { const def = c.get<SkillDef>('skill', o.use); return def ? [{ o, def }] : []; });
  const plain = (['basic', 'guard', 'rally'] as const).flatMap((use) => options.filter((o) => o.use === use));
  const row = partnerDown ? [...plain.filter((o) => o.use === 'rally'), ...plain.filter((o) => o.use !== 'rally')] : plain;
  const words = (o: ActionOption): [string, string] => (o.use === 'basic' ? [basicName, say(T.free)] : o.use === 'guard' ? ['Guard', say(T.guardNote)]
    : ['Rally', partnerDown ? (reasonOf(o) ?? say(T.rallyNote, { hero: partnerHero })) : say(T.rallyIdle)]);
  return (
    <div
      ref={root} className="flex flex-col gap-2 select-none" data-testid="tray" role="group" aria-label={say(T.moves)}
      onPointerDown={press} onPointerMove={slip} onPointerUp={drop} onPointerCancel={drop} onPointerLeave={drop} onContextMenu={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (held.current) { held.current = false; e.stopPropagation(); } }}
    >
      <div className="rpgb-tray">
        {skills.map(({ o, def }) => {
          const reason = reasonOf(o);
          const marks = skillMarks(def);
          const ready = hot.has(o.use) && !reason;
          const [word, ids] = marks.cashes.length ? [say(ready ? T.cashesNow : T.cashesWord), marks.cashes] : [say(T.setsWord), marks.applies];
          return (
            <button
              key={o.use} type="button" data-use={o.use} className="rpgb-plain rpgb-move" aria-pressed={chosen?.use === o.use} aria-disabled={Boolean(o.disabled) || undefined}
              data-selected={chosen?.use === o.use || undefined} data-off={Boolean(o.disabled) || undefined} data-glow={ready || undefined} onClick={() => onPick(o)}
            >
              <span className="flex w-full min-w-0 items-center gap-1.5">
                <SkillIcon id={def.icon} size={26} />
                <b className="min-w-0 flex-1 font-display text-sm leading-[1.1] text-balance" data-name>{def.name}</b>
                {o.cost > 0 && <FocusPips value={o.cost} max={o.cost} size="sm" />}
              </span>
              {reason ? <span className="text-xs leading-tight font-bold text-ink-2">{reason}</span> : (
                <span className="flex w-full flex-wrap items-center gap-x-1.5 gap-y-0.5"><SpeedTag speed={o.speed} size="sm" />
                  {ids.length > 0 && <span className="inline-flex items-center gap-1 text-xs leading-none font-bold text-ink-2">{word}{ids.map((id) => <MarkIcon key={id} mark={id} size={18} title={MARK_INFO[id]?.label ?? id} />)}</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {row.map((o) => {
          const [name, note] = words(o);
          return (
            <button
              key={o.use} type="button" data-use={o.use} className="rpgb-plain" data-selected={chosen?.use === o.use || undefined} data-glow={(o.use === 'rally' && partnerDown && !o.disabled) || undefined}
              aria-pressed={chosen?.use === o.use} aria-disabled={Boolean(o.disabled) || undefined} data-off={Boolean(o.disabled) || undefined} onClick={() => onPick(o)}
            >
              <span className="flex min-w-0 items-center gap-1"><SkillIcon id={`sk-${o.use}`} size={20} /><b className="truncate font-display text-sm">{name}</b></span>
              <span className="text-xs leading-tight text-ink-2">{note}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
