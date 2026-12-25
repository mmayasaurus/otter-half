// My partner's otter: to admire, never to audit. Nothing here changes anything of theirs (spec 3.6).
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { Member } from '@/core/sdk';
import { Button, Card, IconButton, ListRow, Screen, Section } from '@/core/ui';
import type { OtterProfile, OtterStage } from '@/kits/pet-otter-kit';
import { stageName } from './about';
import { ITEM_OF, ItemArt, nameOf, usePieces, useQuietCalls } from './bridge';
import { SLOT_LABEL } from './content';
import { OtterPage } from './OtterPage';
import { SLOT_ORDER } from './own';
import { PoolScene } from './PoolScene';
import { SlotGlyph } from './SlotGlyph';

function WearingNow({ profile, me }: { profile: OtterProfile; me: string }): ReactNode {
  const { pieces } = usePieces(profile.memberId);
  const on = SLOT_ORDER.flatMap((slot) => (profile.look.worn[slot] ? [{ slot, id: profile.look.worn[slot] }] : []));
  return (
    <Section title="Wearing now">
      <Card padded={on.length === 0}>
        {on.length === 0 && <p className="m-0 text-ink">Just fur today.</p>}
        {on.map(({ slot, id }) => {
          const def = ITEM_OF[id];
          const fromMe = pieces[slot].some((p) => p.wearableId === id && p.giftedBy === me);
          return <ListRow key={slot} leading={def ? <ItemArt itemId={def.id} size={44} decorative /> : <SlotGlyph slot={slot} size={32} />} title={nameOf(id)} subtitle={fromMe ? `${SLOT_LABEL[slot]} · From you` : SLOT_LABEL[slot]} />;
        })}
      </Card>
    </Section>
  );
}

export function PartnerPage({ me, partner, profile, ceremony, matching, glintSeed, height, size, onWatch, onDismiss }: {
  me: string;
  partner: Member;
  profile: OtterProfile;
  /** a stage of theirs I have not seen yet */
  ceremony: OtterStage | null;
  matching: string | null;
  glintSeed: string;
  height: number;
  size: number;
  onWatch: (stage: OtterStage) => void;
  onDismiss: (stage: OtterStage) => void;
}): ReactNode {
  const quiet = useQuietCalls();
  return (
    <Screen title={profile.name} subtitle={`${partner.name}'s otter`}>
      <div className="grid gap-5 pb-4">
        <PoolScene profile={profile} height={height} size={size} chirps quiet={quiet} matching={matching} glintSeed={glintSeed} />
        {ceremony && (
          <Card className="flex items-start gap-2">
            <div className="grid flex-1 justify-items-start gap-2">
              <p className="m-0 font-display text-lg text-ink">{profile.name} grew into a {stageName(ceremony)}.</p>
              <Button size="sm" onClick={() => onWatch(ceremony)}>Watch the moment</Button>
            </div>
            <IconButton label="Close" icon={X} onClick={() => onDismiss(ceremony)} />
          </Card>
        )}
        <OtterPage profile={profile} readOnly><WearingNow profile={profile} me={me} /></OtterPage>
      </div>
    </Screen>
  );
}
