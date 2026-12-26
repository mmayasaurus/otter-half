import type { JSX } from 'react';
import { Button, cx, Sheet } from '@/core/ui';
import { explainSkill } from '@/kits/rpg-content';
import type { ActionOption, ContentIndex, SkillDef } from '@/kits/rpg-engine';
import { FocusPips, MARK_INFO, skillMarks, SpeedTag } from '@/kits/rpg-ui';
import { say, T } from '../strings';

export interface MoveSheetProps {
  open: boolean; onClose(): void; option: ActionOption | undefined; title: string; about?: string; c: ContentIndex; targets: readonly string[]; names: Record<string, string>;
  partnerName: string;
  /** The partner's equipped moves that would cash what this one leaves. */
  cashers: readonly { mark: string; skill: string }[];
  onAim(targets: string[]): void;
}
/** One move in full, and who it is for as a plain list, so that no target needs the picture above. */
export function MoveSheet({ open, onClose, option: o, title, about, c, targets, names, partnerName, cashers, onAim }: MoveSheetProps): JSX.Element {
  const def = o && c.get<SkillDef>('skill', o.use);
  const marks = def ? skillMarks(def) : undefined;
  return (
    <Sheet open={open && o !== undefined} onClose={onClose} tone="adventure" title={title} footer={<Button block onClick={onClose}>{say(T.useThis)}</Button>}>
      {o && (
        <div className="flex flex-col gap-4 pb-3">
          <p className="flex flex-wrap items-center gap-3"><SpeedTag speed={o.speed} />{o.cost > 0 ? <span className="inline-flex items-center gap-1.5 text-sm font-semibold">{say(T.focusOf, { n: o.cost })}</span> : <span className="text-sm font-semibold">{say(T.free)}</span>}{o.cost > 0 && <FocusPips value={o.cost} size="sm" max={o.cost} />}</p>
          <div className="flex flex-col gap-1 leading-snug">
            {def ? explainSkill(c, def.id).map((t) => <p key={t}>{t}</p>) : about ? <p>{about}</p> : null}
            {def && <p className="text-sm text-ink-2 italic">{def.desc}</p>}
          </div>
          {marks && marks.applies.length > 0 && cashers.map((x) => <p key={x.mark + x.skill} className="text-sm leading-snug">{say(T.couldCash, { partner: partnerName, mark: MARK_INFO[x.mark as keyof typeof MARK_INFO]?.label ?? x.mark, skill: x.skill })}</p>)}
          {o.targetKind === 'foe' && o.targetChoices.length > 0 && (
            <div role="radiogroup" aria-label={say(T.chooseTarget)} className="flex flex-col gap-1.5">
              <h3 className="font-display text-base font-semibold">{say(T.chooseTarget)}</h3>
              {o.targetChoices.map((t) => {
                const on = t[0] === targets[0];
                return (
                  <button key={t.join()} type="button" role="radio" aria-checked={on} className={cx('rpgb-radio', on && 'rpgb-radio--on')} onClick={() => onAim(t)}>
                    <span className="rpgb-radio__dot" aria-hidden="true" />{names[t[0] ?? ''] ?? ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
