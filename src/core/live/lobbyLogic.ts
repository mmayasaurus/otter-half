// What the lobby says and offers in each situation. Pure, so every line of copy is testable.
import type { LivePhase } from './engine';

export interface LobbyFacts {
  phase: LivePhase;
  /** The partner's name, or null while nobody has joined the Raft. */
  partnerName: string | null;
  /** This phone has a realtime connection. */
  online: boolean;
  /** The partner is in this lobby right now. */
  partnerHere: boolean;
  /** The partner has the app open somewhere. */
  partnerInApp: boolean;
  partnerBusy: boolean;
  partnerReady: boolean;
  ready: boolean;
  autoStart: boolean;
  /** The session was created with `solo: true`: the partner plays no part in it. */
  soloOnly: boolean;
}

export type LobbyScene = 'solo' | 'unpaired' | 'offline' | 'joining' | 'away' | 'nearby' | 'busy' | 'gather' | 'they-wait' | 'i-wait' | 'both-ready';

export interface LobbyView {
  scene: LobbyScene;
  headline: string;
  detail: string;
  /** Offer the "come and play" nudge. */
  canInvite: boolean;
  /** Offer the ready toggle. */
  canReady: boolean;
  /** Show a Start button (only when the session does not start by itself). */
  canStart: boolean;
}

export function lobbyView(f: LobbyFacts): LobbyView {
  const base = { canInvite: false, canReady: false, canStart: false };
  if (f.soloOnly) {
    return { ...base, scene: 'solo', headline: 'Just you this time', detail: 'Get comfy. It starts when you do.' };
  }
  if (f.partnerName === null) {
    return { ...base, scene: 'unpaired', headline: 'Room for one more', detail: 'This one is best with two. Invite your partner aboard, or have a go on your own.' };
  }
  const name = f.partnerName;
  if (!f.online) {
    return { ...base, scene: 'offline', headline: "You're offline", detail: `Playing with ${name} needs a connection. Solo works right here.` };
  }
  if (f.phase === 'idle') {
    return { ...base, scene: 'joining', headline: 'Paddling out…', detail: `Looking for ${name}.` };
  }
  if (f.partnerHere && f.partnerBusy) {
    return { ...base, scene: 'busy', headline: `${name} is mid-round`, detail: "They're finishing one solo. You'll both be back here in a moment." };
  }
  if (!f.partnerHere) {
    return f.partnerInApp
      ? { ...base, canInvite: true, canReady: true, scene: 'nearby', headline: `${name} is close by`, detail: "They have the app open. Call them over and you're set." }
      : { ...base, canInvite: true, canReady: true, scene: 'away', headline: `${name} is away`, detail: 'Leave them a note to come and play, or warm up on your own.' };
  }
  if (f.ready && f.partnerReady) {
    return {
      ...base,
      scene: 'both-ready',
      canReady: true,
      canStart: !f.autoStart,
      headline: 'Both ready!',
      detail: f.autoStart ? 'Here we go…' : 'Start whenever you like.',
    };
  }
  if (f.partnerReady) return { ...base, canReady: true, scene: 'they-wait', headline: `${name} is ready`, detail: 'Just waiting for you.' };
  if (f.ready) return { ...base, canReady: true, scene: 'i-wait', headline: "You're ready", detail: `Waiting for ${name} to tap ready.` };
  return { ...base, canReady: true, scene: 'gather', headline: "You're both here", detail: 'Tap ready when you are. It starts on both phones at once.' };
}

/** Nudge and inbox key for a session: one invitation per game (or table), at most once an hour. */
export function inviteKey(feature: string, sessionId: string | null): string {
  return sessionId ? `live:${feature}:${sessionId}` : `live:${feature}`;
}
