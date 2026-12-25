// People: Avatar, AvatarPair, WaitingForPartner, PartnerGate.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { go } from '@/core/nav';
import { usePartner, usePresence, useSession, type Member } from '@/core/sdk';
import { cx } from './internal';
import { Button } from './controls';
import { OtterAvatar, type OtterMood } from './otter';

export interface AvatarProps {
  /** Whose otter. null / undefined draws an empty "not here yet" ring. */
  member: Pick<Member, 'id' | 'name' | 'color' | 'otter'> | null | undefined;
  /** Px. Default 40. */
  size?: number;
  /** `true` looks up whether they are online (you always are); 'online' / 'offline' sets it. */
  presence?: boolean | 'online' | 'offline';
  mood?: OtterMood;
  /** The ring in their colour. Default true. */
  ring?: boolean;
  /** Hide it from screen readers when the name is written right beside it. */
  decorative?: boolean;
  className?: string;
}

export function Avatar({ member, size = 40, presence = false, mood, ring = true, decorative, className }: AvatarProps) {
  const style = { '--av-size': `${size}px`, ...(member?.color ? { '--av-color': member.color } : null) } as CSSProperties;
  if (!member) {
    return (
      <span className={cx('oh-avatar', className)} style={style} role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : 'Not here yet'} aria-hidden={decorative ? 'true' : undefined}>
        <span className="oh-avatar__empty">?</span>
      </span>
    );
  }
  return (
    <span
      className={cx('oh-avatar', className)}
      style={style}
      data-ring={ring ? 'true' : 'false'}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : presence === 'online' || presence === 'offline' ? `${member.name}, ${presence}` : member.name}
      aria-hidden={decorative ? 'true' : undefined}
    >
      <span className="oh-avatar__disc">
        <OtterAvatar look={member.otter} size={size} mood={mood} animated={size >= 56} />
      </span>
      {presence === true ? <LiveDot memberId={member.id} /> : presence ? <span className="oh-avatar__dot" data-online={presence === 'online' ? 'true' : 'false'} /> : null}
    </span>
  );
}

function LiveDot({ memberId }: { memberId: string }) {
  const session = useSession();
  const partner = usePresence();
  const online = session.me?.id === memberId || (session.partner?.id === memberId && partner.online);
  return <span className="oh-avatar__dot" data-online={online ? 'true' : 'false'} />;
}

export interface AvatarPairProps {
  /** Default: the two of you, you first. */
  members?: readonly (AvatarProps['member'])[];
  size?: number;
  presence?: boolean;
  moods?: readonly [OtterMood?, OtterMood?];
  className?: string;
}

/** Both otters, tucked together. */
export function AvatarPair({ members, size = 40, presence, moods, className }: AvatarPairProps) {
  const session = useSession();
  const two = members ?? [session.me, session.partner];
  return (
    <span className={cx('oh-avatarpair', className)} style={{ '--av-size': `${size}px` } as CSSProperties}>
      <Avatar member={two[0]} size={size} presence={presence} mood={moods?.[0]} />
      <Avatar member={two[1]} size={size} presence={presence} mood={moods?.[1]} />
    </span>
  );
}

export interface WaitingForPartnerProps {
  /** Default: 'Waiting for Sam'. */
  title?: ReactNode;
  /** Default: a no-rush line. */
  body?: ReactNode;
  /** Adds a nudge button. Send notify.partner() here; the button then rests as "Nudge sent". Throw or reject to re-enable it. */
  onNudge?: () => void | Promise<unknown>;
  /** Default 'Send a nudge'. */
  nudgeLabel?: string;
  /** Already nudged recently (you keep the once-an-hour rule). */
  nudged?: boolean;
  /** Something to do meanwhile: 'Play the otter instead'. */
  action?: ReactNode;
  /** One line, for the top of a screen that stays usable. */
  compact?: boolean;
  /** Default: your partner. */
  partner?: AvatarProps['member'];
  mood?: OtterMood;
  className?: string;
}

export function WaitingForPartner({ title, body, onNudge, nudgeLabel, nudged, action, compact, partner: partnerProp, mood = 'sleepy', className }: WaitingForPartnerProps) {
  const session = useSession();
  const partner = partnerProp === undefined ? session.partner : partnerProp;
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const name = partner?.name ?? 'your partner';
  const sent = nudged || state === 'sent';
  const nudge = async () => {
    setState('sending');
    try {
      await onNudge?.();
      setState('sent');
    } catch {
      setState('idle');
    }
  };
  const nudgeButton = onNudge && (
    <Button size="sm" variant="secondary" onClick={nudge} loading={state === 'sending'} disabled={sent} icon={sent ? undefined : '👋'}>
      {sent ? 'Nudge sent' : (nudgeLabel ?? (compact ? 'Nudge' : 'Send a nudge'))}
    </Button>
  );
  const text = (
    <>
      <p className="oh-waiting__title">{title ?? `Waiting for ${name}`}</p>
      {body !== null && body !== false && <p className="oh-waiting__body">{body ?? 'No rush. This will be right here when they drift by.'}</p>}
    </>
  );
  if (compact) {
    return (
      <div className={cx('oh-waiting', className)} data-compact="true">
        <Avatar member={partner} size={44} mood={mood} decorative />
        <div className="oh-waiting__text">{text}</div>
        {nudgeButton}
        {action}
      </div>
    );
  }
  return (
    <div className={cx('oh-waiting', className)}>
      <div className="oh-waiting__scene" aria-hidden="true">
        <OtterAvatar look={partner?.otter} size={96} mood={mood} />
        <span className="oh-waiting__water" />
      </div>
      {text}
      {(nudgeButton || action) && (
        <div className="oh-waiting__actions">
          {nudgeButton}
          {action}
        </div>
      )}
    </div>
  );
}

export interface PartnerGateProps {
  /** Shown once the partner has joined. A function receives them. */
  children?: ReactNode | ((partner: Member) => ReactNode);
  /** Shown instead of the invite card. */
  fallback?: ReactNode;
  /** Default 'This one takes two'. */
  title?: ReactNode;
  body?: ReactNode;
  compact?: boolean;
  /** Override who counts as the partner (demo pages). */
  partner?: Member | null;
  /** Default: opens the invite screen. */
  onInvite?: () => void;
  className?: string;
}

/** Two-player parts of a feature before the second partner has joined the Raft. */
export function PartnerGate({ children, fallback, title, body, compact, partner: partnerProp, onInvite, className }: PartnerGateProps) {
  const live = usePartner();
  const partner = partnerProp === undefined ? live : partnerProp;
  if (partner) return <>{typeof children === 'function' ? children(partner) : children}</>;
  if (fallback !== undefined) return <>{fallback}</>;
  return (
    <WaitingForPartner
      partner={null}
      mood="calm"
      compact={compact}
      className={className}
      title={title ?? 'This one takes two'}
      body={body ?? 'Invite your partner to the Raft and it opens up for both of you.'}
      action={
        <Button size={compact ? 'sm' : 'md'} onClick={onInvite ?? (() => go('/invite'))}>
          {compact ? 'Invite' : 'Invite your partner'}
        </Button>
      }
    />
  );
}
