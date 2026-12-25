// /hunt — running hunts, past hunts, and a new one with my partner or the otter.
import { useState } from 'react';
import { useDoc, useMe, usePartner } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { haptics, sfx } from '@/core/fx';
import { AI_LEVEL_LABELS, AI_NAMES, MatchLobby, aiLook, type AiLevel } from '@/core/match';
import { Button, Card, OtterAvatar, PartnerGate, Section, SegmentedControl, Sheet } from '@/core/ui';
import { TEXT } from '../content/copy';
import { HUNT_HOW_TO } from '../content/howto';
import { RECORDS, chainRecordId, type RecordDoc } from '../data/docs';
import { useHunts } from '../data/useHunts';
import { HuntGame } from '../logic/hunt';
import { HowTo } from '../ui/HowTo';

const LEVELS: readonly AiLevel[] = ['easy', 'medium', 'hard'];

function Chains() {
  const me = useMe();
  const partner = usePartner();
  const mine = useDoc<RecordDoc>(RECORDS, chainRecordId(me.id)).data?.n;
  const theirs = useDoc<RecordDoc>(RECORDS, partner ? chainRecordId(partner.id) : null).data?.n;
  if (!mine && !theirs) return null;
  return (
    <Section title="Longest run of finds">
      <Card>
        <div className="flex justify-around text-center">
          <span><span className="block font-display text-2xl nums">{mine ?? '—'}</span><span className="text-sm text-ink-2">You</span></span>
          {partner && <span><span className="block font-display text-2xl nums">{theirs ?? '—'}</span><span className="text-sm text-ink-2">{partner.name}</span></span>}
        </div>
      </Card>
    </Section>
  );
}

export function HuntLobby() {
  const nav = useNav();
  const partner = usePartner();
  const { active, finished, loading, startHunt, creating, error, clearError } = useHunts();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<AiLevel>('medium');

  const start = async (opponent: 'partner' | 'bot'): Promise<void> => {
    haptics.tap();
    const id = await startHunt(opponent, level);
    if (!id) return;
    sfx.play('whoosh');
    setOpen(false);
    nav.go(`/hunt/m/${id}`);
  };

  return (
    <>
      <MatchLobby
        game={HuntGame} tagline="First to 15 urchins" rules={<HowTo steps={HUNT_HOW_TO} />}
        onOpen={(id) => nav.go(`/hunt/m/${id}`)} onBack={() => nav.go('/', { replace: true })}
        onNewGame={() => {
          clearError();
          setOpen(true);
        }}
      >
        {!loading && active.length + finished.length === 0 && <p className="px-4 text-center text-ink-2" data-testid="uh-no-hunts">{TEXT.noHunts}</p>}
        <Chains />
      </MatchLobby>
      <Sheet open={open} onClose={() => setOpen(false)} title="New hunt" tone="play">
        <div className="flex flex-col gap-4">
          {partner ? (
            <Card variant="flat">
              <div className="flex items-center gap-3">
                <OtterAvatar look={partner.otter} size={64} mood="happy" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg">With {partner.name}</p>
                  <p className="text-sm text-ink-2">A dip now, a dip tonight. You swap who starts.</p>
                </div>
              </div>
              <Button block className="mt-3" loading={creating} onClick={() => void start('partner')}>Hunt with {partner.name}</Button>
            </Card>
          ) : <PartnerGate compact title="Hunting together takes two" body="Until then, the otter is always up for it." />}
          <Card variant="flat">
            <div className="flex items-center gap-3">
              <OtterAvatar look={aiLook(level)} size={64} mood="happy" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg">{AI_NAMES[level]}</p>
                <p className="text-sm text-ink-2">Always awake, never in a hurry.</p>
              </div>
            </div>
            <div className="mt-3 flex flex-col gap-3">
              <SegmentedControl<AiLevel> label="How clever?" value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: AI_LEVEL_LABELS[l] }))} />
              <Button block variant="secondary" loading={creating} onClick={() => void start('bot')}>Hunt with the otter</Button>
            </div>
          </Card>
          {error && <p role="alert" className="rounded-card bg-warn-soft px-4 py-2.5 text-sm">{error}</p>}
        </div>
      </Sheet>
    </>
  );
}
