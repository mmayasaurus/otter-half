// Who holds which end (spec 3.2, 4.5): one level for the pair, and nothing about who earned it.
import { useState } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { Badge, Button, ProgressBar, Sheet } from '@/core/ui';
import type { HeroBuild, HeroStats } from '@/kits/rpg-engine';
import { FrayMascot } from '@/kits/rpg-art-world';
import type { FrayMood } from '@/kits/rpg-art-world';
import { rpgLinks } from '@/kits/rpg-save';
import type { PartyView } from '@/kits/rpg-save';
import { CALLING_LABEL, HeroCard } from '@/kits/rpg-ui';
import { useGoTo } from './actions';
import { FRAY_TODAY, S, pickVariant, say } from './strings';

/** The compact card shows no numbers, so it can be drawn before the content that works them out is here. */
export const NO_STATS: HeroStats = { maxPoise: 0, power: 0, ward: 0, traits: { brawn: 0, finesse: 0, wits: 0, heart: 0 } };

function HeroRow({ build, level, me, onPress }: { build: HeroBuild; level: number; me?: boolean; onPress(): void }) {
  const label = say(me ? 'hero.you' : 'hero.other', { name: build.name, calling: CALLING_LABEL[build.calling], n: level });
  return (
    <button type="button" aria-label={label} onClick={onPress} className="block w-full rounded-card text-left transition-transform active:scale-[0.98]">
      <span aria-hidden="true" className="block" inert><HeroCard compact build={build} stats={NO_STATS} level={level} me={me} /></span>
    </button>
  );
}

export function PartyStrip({ party, mood, today }: { party: PartyView; mood: FrayMood; today: string }) {
  const goTo = useGoTo();
  const meId = useMe().id;
  const partner = usePartner();
  const [about, setAbout] = useState(false);
  const { me, partner: theirs, level, xp } = party;
  const top = xp.toNext <= 0;
  return (
    <section aria-label={S['home.party']} className="flex flex-col gap-2.5">
      <h2 className="font-display text-lg leading-tight font-semibold">{S['home.party']}</h2>
      {me && <HeroRow me build={me} level={level} onPress={() => goTo(rpgLinks.hero(meId))} />}
      {theirs && partner && <HeroRow build={theirs} level={level} onPress={() => goTo(rpgLinks.hero(partner.id))} />}
      {party.fray && (
        <>
          <button
            type="button" aria-label={S['fray.label']} onClick={() => setAbout(true)}
            className="flex min-h-14 w-full items-center gap-2.5 rounded-card border border-dashed border-line-strong bg-surface px-3 py-2 text-left transition-transform active:scale-[0.98]"
          >
            <FrayMascot mood={mood} size={40} decorative />
            <span className="min-w-0 flex-1">
              <span className="block font-display text-base leading-tight font-semibold">{S['fray.name']}</span>
              <span className="block text-sm leading-tight text-ink-2">{S['fray.tag']}</span>
            </span>
          </button>
          <p className="px-1 text-sm leading-snug text-ink-2 italic">{pickVariant(FRAY_TODAY, today)}</p>
          <Sheet
            open={about} onClose={() => setAbout(false)} title={S['fray.sheet.title']} tone="adventure"
            footer={<Button block onClick={() => setAbout(false)}>{S['level.close']}</Button>}
          >
            <div className="flex flex-col items-center gap-3 pb-2"><FrayMascot mood="holding" size={104} decorative /><p className="leading-relaxed">{S['fray.sheet']}</p></div>
          </Sheet>
        </>
      )}
      <div className="flex items-center gap-3 px-1">
        <Badge tone="shell"><span className="nums whitespace-nowrap">{say('home.level', { n: level })}</span></Badge>
        <div className="min-w-0 flex-1">
          <ProgressBar label={S['home.xp.label']} value={top ? 1 : xp.into} max={top ? 1 : xp.toNext} tone="adventure" />
          <p className="nums mt-1 text-sm leading-tight text-ink-2">{top ? S['home.xp.top'] : say('home.xp', { into: xp.into, toNext: xp.toNext })}</p>
        </div>
      </div>
      {party.partnerHere && <p role="status" className="flex items-center gap-2 px-1 text-sm font-bold"><TwoLanterns />{S['home.both']}</p>}
    </section>
  );
}

function TwoLanterns() {
  return (
    <svg viewBox="0 0 34 20" width="34" height="20" aria-hidden="true" className="flex-none text-shell">
      {[8, 26].map((x) => (
        <g key={x}>
          <circle cx={x} cy="11" r="7.5" fill="currentColor" opacity="0.25" />
          <path d={`M${x - 4} 7h8l1 9h-10z`} fill="currentColor" />
          <path d={`M${x - 2.5} 6.5a2.5 3 0 0 1 5 0`} fill="none" stroke="currentColor" strokeWidth="1.6" />
        </g>
      ))}
    </svg>
  );
}
