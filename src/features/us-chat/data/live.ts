// Typing dots over the realtime channel. Never written to a document (spec 4.10).
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { now, setPresence, useChannel, useDoc, usePartner, usePresence } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { sfx } from '@/core/fx';
import type { SfxName, SfxOptions } from '@/core/fx';
import { LIVE_CHANNEL } from '../model';
import type { LiveMsg } from '../model';
import { TYPING_IDLE, isTyping, shouldSendTyping, typingReducer } from '../logic/typing';
import type { TypingEvent, TypingState } from '../logic/typing';

export const SETTING = {
  typing: 'us-chat.typing', tray: 'us-chat.tray', sounds: 'us-chat.sounds',
  stickers: 'us-chat.recentStickers', reactions: 'us-chat.recentReactions',
} as const;

const IN_THREAD = 'usChat';

/** What the shell publishes as the place of someone who chose not to be seen (docs/api/shell.md). */
const UNSEEN = 'unseen';

export interface PartnerHere {
  /** their phone is connected: for deciding what is worth sending, never for showing */
  online: boolean;
  /** the thread is open, unlocked, in front of them (spec 4.10): for deciding what is worth announcing */
  inThread: boolean;
  /** as far as they want me to know: nothing on the screen may say more than this */
  shown: boolean;
}

/** Where the partner is. Someone on a quiet tide, or who hides their presence, is never shown as here. */
export function usePartnerHere(): PartnerHere {
  const partner = usePartner();
  const { online, at, state } = usePresence();
  const float = useDoc<{ veil?: boolean }>('meta-home.float', partner?.id ?? null);
  const hidden = at === UNSEEN || float.data?.veil === true || float.loading;
  const inThread = online && state?.[IN_THREAD] === true;
  const shown = online && !hidden;
  return useMemo(() => ({ online, inThread, shown }), [online, inThread, shown]);
}

export function usePublishInThread(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const publish = (): void => setPresence({ [IN_THREAD]: document.visibilityState === 'visible' ? true : null });
    publish();
    document.addEventListener('visibilitychange', publish);
    return () => {
      document.removeEventListener('visibilitychange', publish);
      setPresence({ [IN_THREAD]: null });
    };
  }, [active]);
}

export interface Typing {
  /** the partner is writing right now (always false while my switch is off) */
  theirs: boolean;
  /** tell them about my box: its text after every change, '' when it was cleared, sent or left */
  mine(text: string): void;
  /** a message of theirs arrived: the dots have done their job */
  arrived(): void;
}

export function useTyping({ online, shown }: PartnerHere): Typing {
  const partner = usePartner();
  const [on] = useMySetting<boolean>(SETTING.typing, true);
  const [state, dispatch] = useReducer((s: TypingState, e: TypingEvent) => typingReducer(s, e, now()), TYPING_IDLE);
  const [, tick] = useState(0);
  const active = Boolean(partner) && online && on;

  const send = useChannel<LiveMsg>(LIVE_CHANNEL, (msg, from) => {
    if (from === partner?.id && (msg?.t === 'typing' || msg?.t === 'stop')) dispatch({ t: msg.t });
  });

  useEffect(() => {
    if (!online) dispatch({ t: 'offline' });
  }, [online]);
  useEffect(() => {
    const left = state.until - now();
    if (left <= 0) return;
    const timer = setTimeout(() => tick((n) => n + 1), left + 20);
    return () => clearTimeout(timer);
  }, [state]);

  const lastSent = useRef(0);
  const mine = useCallback((text: string) => {
    if (!active) return;
    if (!text.trim()) {
      if (lastSent.current > 0) send({ t: 'stop' });
      lastSent.current = 0;
    } else if (shouldSendTyping(lastSent.current, now())) {
      lastSent.current = now();
      send({ t: 'typing' });
    }
  }, [active, send]);
  const arrived = useCallback(() => dispatch({ t: 'message' }), []);
  return { theirs: active && shown && isTyping(state, now()), mine, arrived };
}

export interface ChatSound {
  (name: SfxName, options?: SfxOptions): void;
}
/** Chat's own little sounds: they obey the Chat switch and the app-wide one. */
export function useChatSound(): { play: ChatSound; chime(): void } {
  const [on] = useMySetting<boolean>(SETTING.sounds, true);
  return useMemo(() => ({
    play: (name, options) => {
      if (on) sfx.play(name, options);
    },
    chime: () => {
      if (!on) return;
      sfx.tone(523, 0.22, { delay: 0.55 });
      sfx.tone(784, 0.34, { delay: 0.78 });
    },
  }), [on]);
}
