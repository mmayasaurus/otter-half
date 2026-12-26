import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { SkillIcon } from '@/kits/rpg-art';
import type { ActionOption, ContentIndex, Id, SkillDef } from '@/kits/rpg-engine';
import { SkillCard } from '@/kits/rpg-ui';
import { say, T, DISABLED } from '../strings';

export interface TrayProps {
  options: readonly ActionOption[]; c: ContentIndex; chosen: { use: Id; splice?: 'open' | 'finish' } | undefined;
  hot: ReadonlySet<Id>; basicName: string; partnerHero: string; partnerDown: boolean;
  onPick(o: ActionOption): void;
}
export const reasonOf = (o: ActionOption): string | undefined => {
  if (!o.disabled) return undefined;
  return o.disabled === 'focus' ? say(DISABLED.focus, { n: o.cost }) : o.disabled === 'tether' ? say(DISABLED.tether, { n: 3 }) : say(DISABLED[o.disabled]);
};

/** Four moves and the three things everybody can do. */
export function Tray({ options, c, chosen, hot, basicName, partnerHero, partnerDown, onPick }: TrayProps): JSX.Element {
  const skills = options.flatMap((o) => { const def = c.get<SkillDef>('skill', o.use); return def ? [{ o, def }] : []; });
  const plain = (['basic', 'guard', 'rally'] as const).flatMap((use) => options.filter((o) => o.use === use));
  const row = partnerDown ? [...plain.filter((o) => o.use === 'rally'), ...plain.filter((o) => o.use !== 'rally')] : plain;
  const words = (o: ActionOption): [string, string] => (o.use === 'basic' ? [basicName, say(T.free)] : o.use === 'guard' ? ['Guard', say(T.guardNote)]
    : ['Rally', partnerDown ? (reasonOf(o) ?? say(T.rallyNote, { hero: partnerHero })) : say(T.rallyIdle)]);
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={say(T.moves)}>
      <div className="rpgb-tray">
        {skills.map(({ o, def }) => {
          const reason = reasonOf(o);
          return (
            <div key={o.use} className={cx('min-w-0', reason && 'opacity-70')}>
              <SkillCard skill={{ ...def, speed: o.speed }} dense affordable={o.disabled !== 'focus'} selected={chosen?.use === o.use} hot={hot.has(o.use)} onPress={() => onPick(o)} {...(reason && { preview: reason })} />
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {row.map((o) => {
          const [name, note] = words(o);
          return (
            <button
              key={o.use} type="button" className="rpgb-plain" data-selected={chosen?.use === o.use || undefined} data-glow={(o.use === 'rally' && partnerDown && !o.disabled) || undefined}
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
