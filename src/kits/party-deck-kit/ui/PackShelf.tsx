import { useState } from 'react';
import { Lock } from 'lucide-react';
import { haptics } from '@/core/fx';
import { Badge, Button, Card, Divider, Sheet, Switch, cx, formatCount, toast } from '@/core/ui';
import { DAY_MS, TIERS_AVAILABLE } from '../constants';
import { isHeatPack, packActive, packUnlocked } from '../logic/eligible';
import { useRuntime } from '../runtime';
import type { Deck, PackDef } from '../types';
import { usePackToggles } from '../usePackToggles';
import './deck.css';

const cardsLabel = (n: number) => (n === 1 ? '1 card' : `${formatCount(n)} cards`);

/** A row that is not a switch: the pack on the left, why it is not in play on the right (or below, in big type). */
function QuietRow({ pack, state, label, onClick }: { pack: PackDef<unknown>; state: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${pack.title}. ${label}`}
      className="flex min-h-14 w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-control py-2.5 text-left">
      <span className="min-w-0 flex-[1_1_11rem]">
        <span className="block font-bold text-ink">{pack.title}</span>
        <span className="block text-sm text-ink-2">{pack.blurb}</span>
        <span className="block text-sm text-ink-3">{cardsLabel(pack.count)}</span>
      </span>
      <span className="flex items-center gap-1.5 text-sm font-bold text-ink-2">{state}</span>
    </button>
  );
}

function LockedRow({ pack, day, bondLevel }: { pack: PackDef<unknown>; day: number; bondLevel: number }) {
  const [wiggles, setWiggles] = useState(0);
  const { bondLevel: level, raftAgeDays } = pack.unlock ?? {};
  const text = level !== undefined && bondLevel < level ? `Opens at Bond level ${level}` : `Opens on day ${raftAgeDays ?? day}`;
  return (
    <QuietRow pack={pack} label={text} onClick={() => { haptics.tap(); setWiggles((n) => n + 1); }}
      state={<><Lock key={wiggles} size={16} aria-hidden className={cx(wiggles > 0 && 'dk-wiggle')} />{text}</>} />
  );
}

/** The packs of a deck and whether each is in play. */
export function PackShelf({ deck }: { deck: Deck<unknown> }) {
  const { bondLevel, consent: { heatCap }, space, now, openComfort } = useRuntime();
  const { on, toggle } = usePackToggles(deck);
  const [asking, setAsking] = useState(false);
  const raftAgeDays = space ? Math.max(0, Math.floor((now() - space.createdAt) / DAY_MS)) : 0;
  const ctx = { packsOn: on, bondLevel, raftAgeDays, heatCap };
  const packs = deck.def.packs.filter((p) => p.kind !== 'hot' || TIERS_AVAILABLE.hot);

  const flip = (pack: PackDef<unknown>, value: boolean) => {
    const others = packs.some((p) => p.id !== pack.id && packActive(p, ctx));
    if (!value && !others) {
      toast('Keep at least one pack in play.');
      return;
    }
    void toggle(pack.id, value);
  };

  return (
    <>
      <Card>
        {packs.map((pack, i) => {
          const resting = isHeatPack(pack) && heatCap < pack.maxHeat;
          const isOn = on.has(pack.id);
          return (
            <div key={pack.id}>
              {i > 0 && <Divider />}
              {resting ? (
                <QuietRow pack={pack} label="Resting" onClick={() => setAsking(true)}
                  state={<><Badge tone="pearl" className="dk-breathe">zz</Badge>Resting</>} />
              ) : !packUnlocked(pack, ctx) ? (
                <LockedRow pack={pack} day={raftAgeDays + 1} bondLevel={bondLevel} />
              ) : (
                <div className="py-1.5">
                  <Switch label={pack.title} value={isOn} onChange={(v) => flip(pack, v)}
                    description={<>
                      <span className="block text-sm">{pack.blurb}</span>
                      <span className="block text-sm text-ink-3">{cardsLabel(pack.count)} · {isOn ? 'In play' : 'Off'}</span>
                    </>} />
                </div>
              )}
            </div>
          );
        })}
      </Card>
      <Sheet open={asking} onClose={() => setAsking(false)} title="This pack is resting"
        footer={<Button block onClick={() => { setAsking(false); openComfort(); }}>Open Comfort</Button>}>
        <p className="text-ink-2">Warm packs come into play when you have both chosen Warm in Comfort. Nobody sees the other's choice.</p>
      </Sheet>
    </>
  );
}
