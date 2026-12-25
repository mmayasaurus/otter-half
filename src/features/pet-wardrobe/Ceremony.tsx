// Growing up, in four beats: before, the turn, what is new, and a way home (spec 3.7). Four still cards under
// reduced motion. Marks, clearing and leaving belong to App; this file only tells the story.
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { Button, Card, Screen, Switch } from '@/core/ui';
import { Otter, StageBadge, playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterProfile, OtterStage } from '@/kits/pet-otter-kit';
import { ceremonyLine, stageBefore, stageName } from './about';
import { invitePartner, setBabyCoat } from './actions';
import { stoneOf, useQuietCalls } from './bridge';
import './pool.css';

type Beat = 1 | 2 | 3 | 4;
const AUTO_MS = 4000;

export function Ceremony({ profile, stage, mine, live, human, partner, onDone }: {
  profile: OtterProfile;
  stage: OtterStage;
  /** my own otter: controls and the invitation */
  mine: boolean;
  /** the first showing; a replay sends nothing */
  live: boolean;
  /** the name of the otter's human, for the visitor's closing line */
  human: string;
  partner: Member | null;
  /** `next` is where to go instead of back */
  onDone: (next?: 'keepstone') => void;
}): ReactNode {
  const still = useReducedMotion();
  const quiet = useQuietCalls();
  const [beat, setBeat] = useState<Beat>(stage === 'fluff' ? 2 : 1);
  const [invited, setInvited] = useState<'no' | 'sending' | 'yes'>('no');
  const [next, setNext] = useState<'keepstone' | undefined>();
  // Someone moving through the page with a keyboard or a screen reader sets their own pace.
  const [ownPace, setOwnPace] = useState(false);
  const words = useId();
  const turned = useRef(false);

  useEffect(() => {
    if (beat > 2 || still || ownPace) return;
    const timer = setTimeout(() => setBeat((b) => (b < 3 ? ((b + 1) as Beat) : b)), AUTO_MS);
    return () => clearTimeout(timer);
  }, [beat, still, ownPace]);

  useEffect(() => {
    if (beat !== 2 || turned.current) return;
    turned.current = true;
    haptics.success();
    if (!still) celebrate('stars');
    if (!quiet) void playOtterCall('twitter', { memberId: profile.memberId });
  }, [beat, still, quiet, profile.memberId]);

  const say = (field: Parameters<typeof ceremonyLine>[1]): string => ceremonyLine(stage, field, profile, human);
  const text = beat === 1 ? say('before') : beat === 2 ? say('turn') : beat === 3 ? say('newBody') : say(mine ? 'close' : 'closePartner');
  const forward = (): void => setBeat((b) => (b < 4 ? ((b + 1) as Beat) : b));
  const invite = async (): Promise<void> => {
    setInvited('sending');
    setInvited((await invitePartner(profile, stage)) ? 'yes' : 'no');
  };
  const hold = (e: { stopPropagation(): void }): void => e.stopPropagation();

  return (
    <Screen hideHeader padded={false} scroll={false}>
      <section aria-labelledby={words} data-moving={still ? undefined : ''} className="wd-dusk relative flex h-full flex-col items-center overflow-y-auto px-4 pb-safe pt-safe"
        onClick={forward} onKeyDown={() => setOwnPace(true)}>
        <div className="flex w-full justify-end py-2">
          {beat < 4 && <Button variant="ghost" onClick={(e) => {
            hold(e);
            onDone();
          }}>Skip</Button>}
        </div>
        <div className="relative my-auto grid w-full max-w-sm justify-items-center gap-5 py-4 text-center">
          {beat === 2 && !still && <span className="wd-ring" data-now="" aria-hidden="true" />}
          {beat !== 3 && (
            <div className={beat === 1 && !still ? 'wd-lean' : undefined}>
              <Otter memberId={profile.memberId} stage={beat === 1 ? stageBefore(stage) : stage} size={230} loft={0.5}
                pose={beat === 1 ? 'sit' : beat === 2 ? 'cheer' : 'float'} face={beat === 1 ? 'curious' : beat === 2 ? 'delighted' : 'proud'}
                label={`${profile.name}, ${stageName(beat === 1 ? stageBefore(stage) : stage)}`} />
            </div>
          )}
          {beat === 3 ? (
            <div className="w-full" onClick={stage === 'paddler' || stage === 'pocketer' ? hold : undefined}>
              <Card className="grid justify-items-center gap-3">
                <div className={still ? undefined : 'wd-draw'}><StageBadge stage={stage} size={96} /></div>
                <h1 className="m-0 font-display text-2xl leading-tight text-ink">{say('newTitle')}</h1>
                <p id={words} aria-live="polite" className="m-0 text-lg text-ink">{text}</p>
                {mine && stage === 'paddler' && (
                  <div className="w-full text-left"><Switch label="Keep the baby coat" value={profile.keepBabyCoat ?? false} onChange={(on) => void setBabyCoat(on)} /></div>
                )}
                {mine && stage === 'pocketer' && !stoneOf(profile.look.keepstone) && (
                  <Button variant="secondary" onClick={() => {
                    setNext('keepstone');
                    forward();
                  }}>Choose a keepstone</Button>
                )}
              </Card>
            </div>
          ) : <p id={words} aria-live="polite" className="m-0 rounded-card bg-surface px-5 py-4 font-display text-xl leading-snug text-ink shadow-card">{text}</p>}
        </div>
        <div className="flex w-full max-w-sm flex-col items-center gap-2 pb-4 pt-2" onClick={hold}>
          {beat < 4 ? <Button block variant="secondary" onClick={forward}>Next</Button> : (
            <>
              {mine && live && partner && (invited === 'yes'
                ? <p role="status" className="m-0 font-bold text-ink">Invited.</p>
                : <Button block variant="secondary" loading={invited === 'sending'} onClick={() => void invite()}>Invite {partner.name} to see</Button>)}
              <Button block onClick={() => onDone(next)}>Lovely</Button>
            </>
          )}
        </div>
      </section>
    </Screen>
  );
}
