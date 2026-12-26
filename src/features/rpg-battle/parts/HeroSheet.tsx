import type { JSX } from 'react';
import { Sheet } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import type { ContentIndex, HeroLook, SkillDef, Unit } from '@/kits/rpg-engine';
import { FocusPips, PoiseBar, SkillCard } from '@/kits/rpg-ui';
import { statusName } from '../stage/PairStrip';
import { say, T } from '../strings';

export function HeroSheet({ unit: u, name, look, c, onClose }: { unit: Unit | undefined; name: string; look?: HeroLook; c: ContentIndex; onClose(): void }): JSX.Element {
  return (
    <Sheet open={u !== undefined} onClose={onClose} tone="adventure" title={name}>
      {u && (
        <div className="flex flex-col gap-4 pb-3">
          <div className="flex items-center gap-3">
            {look && <HeroPortrait look={look} size={64} expression={u.frazzled ? 'oops' : 'calm'} />}
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <PoiseBar value={u.hp} max={u.maxHp} cover={u.cover} {...(u.frazzled && { frazzled: true })} /><FocusPips value={u.focus} />
            </div>
          </div>
          <ul className="flex flex-col gap-1 text-sm leading-snug">
            {u.cover > 0 && <li>{say(T.coverOf, { n: u.cover })}</li>}
            {u.statuses.map((x) => <li key={x.id}>{say(T.statusFor, { status: statusName(c, x.id), n: x.turns })}</li>)}
            {!u.statuses.length && !u.cover && <li className="text-ink-2">{say(T.noStatus)}</li>}
          </ul>
          <section>
            <h3 className="mb-1.5 font-display text-base font-semibold">{say(T.equipped)}</h3>
            <div className="rpgb-tray">
              {(u.skillIds ?? []).map((id) => { const def = c.get<SkillDef>('skill', id); return def && <SkillCard key={id} skill={def} dense />; })}
            </div>
          </section>
        </div>
      )}
    </Sheet>
  );
}
