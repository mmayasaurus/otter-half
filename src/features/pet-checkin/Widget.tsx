// The Home card (spec 3.9). Reads the two skies and this month's shard, nothing else.
import type { ReactNode } from 'react';
import { go, link } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { useToday } from '@/core/services';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { STATES } from './content/states';
import { wordLabel } from './content/words';
import { monthOf } from './days';
import { ID, useMonthEntries, useSkyOf } from './store';
import type { Sky } from './types';
import { SeaGlyph } from './ui/SeaGlyph';

function UnderSky({ memberId, sky }: { memberId: string; sky: Sky | null }): ReactNode {
  return (
    <span className="relative inline-flex shrink-0">
      <OtterAvatar memberId={memberId} size={40} />
      {sky && <span className={`absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-pill bg-surface shadow-card ${STATES[sky.state].text}`}><SeaGlyph state={sky.state} size={16} /></span>}
    </span>
  );
}

export default function Widget(): ReactNode {
  const me = useMe();
  const partner = usePartner();
  const today = useToday();
  const { entries } = useMonthEntries(monthOf(today));
  const mySky = useSkyOf(me.id);
  const theirSky = useSkyOf(partner?.id);
  const last = entries.find((e) => e.day === today);
  const line = last ? [STATES[last.state].name, wordLabel(last.word, last.wordCustom).toLowerCase()].filter(Boolean).join(', ') : 'Fluff up';
  return (
    <button type="button" className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => go(link(ID, last ? '/' : '/new'))}>
      <UnderSky memberId={me.id} sky={mySky} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-ink">{line}</span>
        {partner && theirSky && <span className="block truncate text-sm text-ink-2">{STATES[theirSky.state].name} water over {partner.name}'s otter</span>}
      </span>
      {partner && theirSky && <UnderSky memberId={partner.id} sky={theirSky} />}
    </button>
  );
}
