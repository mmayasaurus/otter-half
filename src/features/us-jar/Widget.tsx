// The Home card (spec 3.6): one quiet line and a small jar. The shell draws the frame and the title.
import { useMemo, type ReactElement } from 'react';
import { go, link } from '@/core/nav';
import { useThanks, useUs } from '@/kits/us-common-kit';
import { usePartnerPour } from './context';
import { COPY } from './content/copy';
import { currentPourDay } from './jarDays';
import { JarVessel } from './JarVessel';
import { inJar, mineOf, pourOffered, trayOf } from './pieces';

export default function Widget(): ReactElement {
  const { me, partner, profile, today } = useUs();
  const all = useThanks();
  const partnerPour = usePartnerPour(today);
  const pieces = useMemo(() => inJar(all), [all]);
  const mine = mineOf(all, me.id, today);
  const turned = all.length - pieces.length;

  let line: string = turned > 0 ? `${COPY.mosaic} · ${turned} ${turned === 1 ? 'piece' : 'pieces'}` : COPY.title;
  let to = turned > 0 ? '/mosaic' : '/';
  if (partner && partnerPour) [line, to] = [COPY.atTheJar(partner.name), `/pour/${partnerPour}`];
  else if (pourOffered(mine, today, profile.jarDay)) [line, to] = ['Jar day · ready to tip', `/pour/${currentPourDay(today, profile.jarDay, all) ?? today}`];
  else if (trayOf(mine).length) [line, to] = ['Sea glass for you', '/'];
  return (
    <button type="button" className="flex min-h-11 w-full items-center gap-3 text-left" onClick={() => go(link('us-jar', to))}>
      <span aria-hidden="true" className="shrink-0"><JarVessel pieces={pieces} height={40} /></span>
      <span className="min-w-0 flex-1 font-semibold text-ink-2">{line}</span>
    </button>
  );
}
