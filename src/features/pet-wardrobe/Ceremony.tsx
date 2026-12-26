// Growing up, in four beats: before, the turn, what is new, and a way home (spec 3.7). Four still cards under
// reduced motion. Marks, clearing and leaving belong to App; this file only tells the story.
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { Button, Card, Screen, Switch, cx } from '@/core/ui';
import { Otter, StageBadge, playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterProfile, OtterStage } from '@/kits/pet-otter-kit';
import { ceremonyLine, stageBefore, stageName } from './about';
import { invitePartner, setBabyCoat } from './actions';
import { stoneOf, useQuietCalls } from './bridge';
import type { PoolPose } from './bridge';
import { Reeds, Rim, fitSize, footOf } from './PoolScene';
import './pool.css';

type Beat = 1 | 2 | 3 | 4;
const AUTO_MS = 4000;
/** A tap this soon after the story moved by itself was meant for the beat before, so it does not skip one unseen. */
const GRACE_MS = 450;
/** The deepest any pose sits in the water, as a share of its box. */
const UNDER = 0.36;

function useRoom(): number {
  const [tall] = useState(() => window.innerHeight);
  return Math.max(170, Math.min(300, tall / 2 - 90));
}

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
  const movedAt = useRef(-GRACE_MS);
  const room = useRoom();

  useEffect(() => {
    if (beat > 2 || still || ownPace) return;
    const timer = setTimeout(() => {
      movedAt.current = performance.now();
      setBeat((b) => (b < 3 ? ((b + 1) as Beat) : b));
    }, AUTO_MS);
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
  const forward = (): void => {
    if (performance.now() - movedAt.current < GRACE_MS) return;
    setBeat((b) => (b < 4 ? ((b + 1) as Beat) : b));
  };
  const invite = async (): Promise<void> => {
    setInvited('sending');
    setInvited((await invitePartner(profile, stage)) ? 'yes' : 'no');
  };
  const hold = (e: { stopPropagation(): void }): void => e.stopPropagation();

  // One box for every beat, sized for the bigger of the two stages, so growing up is seen as growing.
  const size = fitSize(300, room, stage);
  const drawing = (at: OtterStage, pose: PoolPose, face: 'curious' | 'delighted' | 'proud', label: string, className?: string): ReactNode => (
    <div className={className} aria-hidden={label === '' || undefined} style={{ marginBottom: -(1 - (pose === 'sit' ? footOf('sit', at) : 1 - UNDER)) * size }}>
      <Otter memberId={profile.memberId} stage={at} size={size} loft={0.5} pose={pose} face={face} label={label} />
    </div>
  );
  const before = stageBefore(stage);

  return (
    <Screen hideHeader padded={false} scroll={false}>
      <section aria-labelledby={words} data-moving={still ? undefined : ''} className="wd-dusk relative flex h-full flex-col overflow-y-auto overflow-x-hidden pt-safe"
        onClick={forward} onKeyDown={() => setOwnPace(true)}>
        {beat < 4 && (
          <div className="absolute right-4 top-2 z-10 pt-safe"><Button variant="ghost" onClick={(e) => {
            hold(e);
            onDone();
          }}>Skip</Button></div>
        )}
        {beat === 3 ? (
          <div className="my-auto grid w-full justify-items-center px-4 pb-4 pt-16" onClick={stage === 'paddler' || stage === 'pocketer' ? hold : undefined}>
            <Card className={cx('grid w-full max-w-sm justify-items-center gap-3 text-center', !still && 'wd-rise')}>
              <div className={still ? undefined : 'wd-draw'}><StageBadge stage={stage} size={112} /></div>
              <h1 className="m-0 text-balance font-display text-2xl leading-tight text-ink">{say('newTitle')}</h1>
              <p id={words} aria-live="polite" className="m-0 text-balance text-lg text-ink">{text}</p>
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
        ) : (
          <>
            <div className="wd-sky pt-14">
              <span className="wd-moon" aria-hidden="true" />
              <Reeds className="wd-reeds" />
              <Reeds className="wd-reeds wd-reeds-far" />
              {beat === 1 && <div className="wd-stage">{drawing(before, 'sit', 'curious', `${profile.name}, ${stageName(before)}`, still ? undefined : 'wd-lean')}</div>}
              {beat === 2 && (
                <div className="wd-stage items-end">
                  {!still && stage !== 'fluff' && drawing(before, 'sit', 'curious', '', 'wd-fade-out')}
                  {drawing(stage, 'cheer', 'delighted', `${profile.name}, ${stageName(stage)}`, still ? undefined : 'wd-fade-in')}
                </div>
              )}
              {beat === 4 && <div className="wd-stage">{drawing(stage, 'float', 'proud', `${profile.name}, ${stageName(stage)}`, still ? undefined : 'wd-fade-in')}</div>}
            </div>
            <div className="wd-sea" style={{ paddingTop: UNDER * size + 10 }}>
              <Rim className="wd-rim" />
              {beat === 2 && !still && <span className="wd-ring" data-now="" aria-hidden="true" />}
              <p id={words} aria-live="polite" className="relative z-1 m-0 w-full max-w-sm text-balance rounded-card bg-surface px-5 py-4 text-center font-display text-xl leading-snug text-ink shadow-card">{text}</p>
            </div>
          </>
        )}
        <div className={cx('relative z-1 flex w-full flex-none justify-center px-4 pt-3 pb-safe', beat !== 3 && 'bg-surface-2')}>
          <div className="flex w-full max-w-sm flex-col items-center gap-2 pb-4" onClick={hold}>
            {beat < 4 ? <Button block variant="secondary" onClick={forward}>Next</Button> : (
              <>
                {mine && live && partner && (invited === 'yes'
                  ? <p role="status" className="m-0 font-bold text-ink">Invited.</p>
                  : <Button block variant="secondary" loading={invited === 'sending'} onClick={() => void invite()}>Invite {partner.name} to see</Button>)}
                <Button block onClick={() => onDone(next)}>Lovely</Button>
              </>
            )}
          </div>
        </div>
      </section>
    </Screen>
  );
}
