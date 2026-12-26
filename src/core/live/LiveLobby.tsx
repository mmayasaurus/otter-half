// The meeting place before a live round: both otters on the water, a ready toggle, a nudge for a partner who is
// elsewhere, a solo way in, and the countdown once both are ready.
import { useEffect, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { go, link as linkTo, useNav } from '@/core/nav';
import { useConnection, usePresence, type Member } from '@/core/sdk';
import { notify, useNudge } from '@/core/services';
import { Button, OtterAvatar, cx, toast } from '@/core/ui';
import { CountdownOverlay } from './CountdownOverlay';
import { inviteKey, lobbyView } from './lobbyLogic';
import type { LiveSession } from './useLiveSession';

export interface LiveLobbyProps {
  session: LiveSession<any, any, any>;
  /** The game's name, used in the invitation ('Sam wants to play Tap Race'). Your Screen already shows it. */
  title?: string;
  /** How to play, options, a high score … shown between the otters and the buttons. */
  children?: ReactNode;
  /** Offer a solo round. Default true. */
  allowSolo?: boolean;
  /** Default 'Play solo'. */
  soloLabel?: string;
  /** What the solo button does. Default: `session.startSolo()`. */
  onSolo?: () => void;
  /** Title of the invitation in the partner's inbox. Default: '<my name> wants to play <title>'. */
  inviteTitle?: string;
  inviteBody?: string;
  /** Screen inside the feature the invitation opens. Default: the screen this lobby is on. */
  invitePath?: string;
  /** Render the countdown overlay too. Default true; pass false if your game screen renders its own. */
  countdown?: boolean;
  className?: string;
}

/**
 * Renders the lobby while `session.phase` is 'idle' or 'lobby', the countdown (and its "Go!") afterwards, and
 * nothing during play. Keep it mounted next to your game rather than switching between the two.
 */
export function LiveLobby({ countdown = true, ...props }: LiveLobbyProps) {
  const { session } = props;
  const inLobby = session.phase === 'idle' || session.phase === 'lobby';
  return (
    <>
      {inLobby && <Lobby {...props} />}
      {countdown && <CountdownOverlay session={session} />}
    </>
  );
}

function Lobby({
  session,
  title,
  children,
  allowSolo = true,
  soloLabel = 'Play solo',
  onSolo,
  inviteTitle,
  inviteBody,
  invitePath,
  className,
}: Omit<LiveLobbyProps, 'countdown'>) {
  const nav = useNav();
  const { online } = useConnection();
  const presence = usePresence();
  const { me, partner, feature, sessionId, ready, partnerReady, partnerConnected } = session;
  const key = inviteKey(feature, sessionId);
  const nudge = useNudge(key);
  const [inviting, setInviting] = useState(false);

  const view = lobbyView({
    phase: session.phase,
    partnerName: partner?.name ?? null,
    online,
    partnerHere: partnerConnected,
    partnerInApp: presence.online,
    partnerBusy: session.partnerBusy,
    partnerReady,
    ready,
    autoStart: session.autoStart,
    soloOnly: session.solo,
  });

  // They came: the invitation has done its job, on both phones.
  useEffect(() => {
    if (partnerConnected) void notify.clear(key).catch(() => undefined);
  }, [partnerConnected, key]);

  // A soft pop when the partner turns up or gets ready, so nobody has to stare at the screen.
  useEffect(() => {
    if (partnerConnected) sfx.play('pop');
  }, [partnerConnected]);
  useEffect(() => {
    if (partnerReady) sfx.play('success', { volume: 0.6 });
  }, [partnerReady]);

  const invite = async (): Promise<void> => {
    setInviting(true);
    try {
      const path = invitePath ?? (nav.featureId === feature ? nav.path : '/');
      const sent = await nudge.send({
        feature,
        title: inviteTitle ?? `${me.name} wants to play${title ? ` ${title}` : ''}`,
        body: inviteBody ?? 'The lobby is open. Hop in when you can.',
        link: linkTo(feature, path),
      });
      toast(sent ? `${partner?.name ?? 'Your partner'} will see your note` : 'You already left a note a little while ago');
    } catch {
      toast('That did not go out. Try again in a moment.');
    } finally {
      setInviting(false);
    }
  };

  const toggleReady = (): void => {
    haptics.tap();
    sfx.play('tap');
    session.setReady(!ready);
  };
  const solo = (): void => {
    haptics.tap();
    if (onSolo) onSolo();
    else session.startSolo();
  };

  const alone = view.scene === 'solo' || view.scene === 'unpaired' || view.scene === 'offline';
  const soloFirst = allowSolo && alone;

  return (
    <div className={cx('flex min-h-full flex-col gap-4', className)} data-testid="live-lobby" data-scene={view.scene}>
      <section className="relative overflow-hidden rounded-card border border-line bg-surface px-4 pb-14 pt-5 text-center shadow-card">
        <div role="status">
          <h2 className="font-display text-2xl font-semibold text-ink">{view.headline}</h2>
          <p className="mx-auto mt-1 max-w-[19rem] text-ink-2">{view.detail}</p>
        </div>
        <div className="mt-5 flex items-end justify-center gap-6">
          <Seat member={me} label="You" here ready={ready} />
          {!session.solo && <Seat member={partner} label={partner?.name ?? 'Your partner'} here={partnerConnected} ready={partnerReady} />}
        </div>
        <Water />
      </section>

      {children}

      <div className="mt-auto flex flex-col gap-2.5 pt-2">
        {view.canStart && (
          <Button block size="lg" onClick={() => session.start()}>
            Start
          </Button>
        )}
        {view.canInvite && partner && (
          <Button block size="lg" variant={nudge.can ? 'primary' : 'secondary'} loading={inviting} disabled={!nudge.can} onClick={() => void invite()}>
            {nudge.can ? `Ask ${partner.name} to play` : `Note left for ${partner.name}`}
          </Button>
        )}
        {view.canReady && (
          <Button block size="lg" variant={ready || (view.canInvite && nudge.can) ? 'secondary' : 'primary'} onClick={toggleReady}>
            {ready ? 'Wait, not yet' : "I'm ready"}
          </Button>
        )}
        {view.scene === 'unpaired' && (
          <Button block size="lg" variant={soloFirst ? 'secondary' : 'primary'} onClick={() => go('/invite')}>
            Invite your partner
          </Button>
        )}
        {allowSolo && (
          <Button block size={soloFirst ? 'lg' : undefined} variant={soloFirst ? 'primary' : 'ghost'} disabled={session.phase === 'idle'} onClick={solo}>
            {soloLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

function Seat({ member, label, here, ready }: { member: Member | null; label: string; here: boolean; ready: boolean }) {
  return (
    <div className="relative z-10 flex w-28 min-w-0 flex-col items-center gap-1.5">
      <div className="relative">
        {member ? (
          <div className={cx('transition-opacity duration-300', here ? 'opacity-100' : 'opacity-40')}>
            <OtterAvatar look={member.otter} size={88} mood={ready ? 'excited' : here ? 'happy' : 'sleepy'} />
          </div>
        ) : (
          <div className="grid h-[88px] w-[88px] place-items-center rounded-full border-2 border-dashed border-line-strong text-3xl text-ink-3" aria-hidden="true">
            +
          </div>
        )}
        {ready && (
          <span className="absolute -right-1 bottom-0 grid h-7 w-7 place-items-center rounded-full border-2 border-surface bg-good text-good-ink" aria-hidden="true">
            <Check size={16} strokeWidth={3.4} />
          </span>
        )}
      </div>
      <span className="max-w-full truncate font-bold text-ink">{label}</span>
      <span className={cx('text-sm font-bold', ready ? 'text-good' : 'text-ink-3')}>{ready ? 'Ready' : here ? 'Here' : 'Not here'}</span>
    </div>
  );
}

/** Two slow swells along the bottom of the card. */
function Water() {
  return (
    <svg className="absolute inset-x-0 bottom-0 h-10 w-full text-cove" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 16C40 6 70 6 110 16s80 10 120 0 80-10 120 0 40 8 50 4v20H0Z" fill="currentColor" opacity="0.22" />
      <path d="M0 26c30-8 70-8 105 0s75 8 110 0 75-8 110 0 55 6 75 0v14H0Z" fill="currentColor" opacity="0.45" />
    </svg>
  );
}
