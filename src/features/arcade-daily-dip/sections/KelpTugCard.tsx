import { useReducedMotion } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Card, OtterAvatar, Section } from '@/core/ui';
import { useKelpTug } from '@/kits/arcade-kit';
import type { KelpTugWeek } from '@/kits/arcade-kit';
import { Frond, KelpCrown, Rope } from '../art/Rope';
import { beads, captainLine, captainView, knotsLabel, leaves, ropeOffset } from '../logic/weekly';

function Beads({ knots, color, mirror }: { knots: number; color: string; mirror?: boolean }) {
  const { shown, more } = beads(knots);
  return (
    <span className={`flex min-h-5 flex-wrap items-center gap-1 ${mirror ? 'justify-end' : ''}`} aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className="block size-3 rounded-pill border-2 border-surface shadow-card" style={{ background: color }} />
      ))}
      {more > 0 && <span className="text-sm font-bold text-ink-2">+{more}</span>}
    </span>
  );
}

export function KelpTugCard() {
  return <RopeCard week={useKelpTug()} />;
}

export function RopeCard({ week }: { week: KelpTugWeek }) {
  const me = useMe();
  const partner = usePartner();
  const still = useReducedMotion();
  const { myKnots, partnerKnots, together, captainLastWeek } = week;
  const idle = myKnots === 0 && partnerKnots === 0 && together === 0;
  const captain = captainView(captainLastWeek, me.id, partner?.id);
  const captainText = partner && captainLine(captain, me.name, partner.name);
  const kelp = leaves(together);
  const crown = (side: 'me' | 'partner'): boolean => captain.kind === side || captain.kind === 'tie';

  return (
    <Section title="Kelp Tug" description="This week’s rope. A new one every Monday.">
      <Card data-testid="tug-card" data-offset={ropeOffset(myKnots, partnerKnots)}>
        <div className="flex items-end justify-between gap-2">
          <span className="relative">
            <OtterAvatar look={me.otter} size={58} mood={idle ? 'calm' : 'happy'} />
            {partner && crown('me') && <KelpCrown />}
          </span>
          <span className="relative">
            {partner
              ? <OtterAvatar look={partner.otter} size={58} mood={idle ? 'calm' : 'happy'} />
              : <span className="block size-[58px] rounded-pill border-2 border-dashed border-line-strong" />}
            {partner && crown('partner') && <KelpCrown />}
          </span>
        </div>
        <Rope offset={ropeOffset(myKnots, partnerKnots)} slack={idle || !partner} still={still} />
        {!partner ? <p className="mt-2 text-ink-2">The rope needs two otters. It starts when your partner joins.</p> : (
          <>
            {!idle && (
              <div className="grid grid-cols-2 gap-3">
                <Beads knots={myKnots} color={me.color} />
                <Beads knots={partnerKnots} color={partner.color} mirror />
              </div>
            )}
            {idle ? (
              <p className="mt-2 text-ink-2">The rope is slack. Any versus game ties the first knot; any co-op win grows the kelp.</p>
            ) : (
              <>
                <p className="mt-1 text-center font-display text-lg text-ink" role="group" aria-label={knotsLabel(myKnots, partner.name, partnerKnots)}>
                  <span aria-hidden="true">{me.name} {myKnots} · {partner.name} {partnerKnots}</span>
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <p className="flex-none font-bold text-ink">Together: {together}</p>
                  <div className="min-w-0 flex-1"><Frond leaves={kelp.shown} still={still} /></div>
                  {kelp.more > 0 && <span className="text-sm font-bold text-ink-2" aria-hidden="true">+{kelp.more}</span>}
                </div>
              </>
            )}
            {captainText && <p className="mt-2 text-ink" data-testid="tug-captain">{captainText}</p>}
            <p className="mt-2 text-sm text-ink-2">Versus wins tie knots. Co-op wins grow the kelp. Everyone gets the same Shells.</p>
          </>
        )}
      </Card>
    </Section>
  );
}
