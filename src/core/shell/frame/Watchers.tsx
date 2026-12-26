// Background listeners the main frame mounts once: presence reporting, toasts for new inbox items and sync
// errors, reward feedback, and the little party when the second partner comes aboard.
import { useEffect, useRef } from 'react';
import { useLocation } from 'wouter';
import { onSyncError, setPresenceRoute, useChannel, useDoc, useMe, usePartner, useSpace } from '@/core/sdk';
import { toast } from '@/core/ui';
import { celebrate, haptics, sfx } from '@/core/fx';
import { rewards, useInbox, useWallet, type RewardEvent } from '@/core/services';
import { useLiveNow } from '@/core/live/now';
import { getFeature, useFeatures, useShellRoute } from '@/core/registry';
import { go } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { gainText, grantNews, walletGain, type WalletLike } from '../logic/home';
import { isShowing, safeLink } from '../logic/inbox';
import { WAVE_CHANNEL } from '../home/wave';
import { UNSEEN, levelKnown, placeToShare, presenceAt } from '../logic/places';
import { START_DELAY_MS, runStarters } from '../logic/start';
import { sentence } from '../parts/common';

/**
 * Tell the partner which screen we are on (top-level screen or feature id only, never a sub-path), as far as my
 * presence level in the privacy settings allows. While that level is still loading I read as unseen. In a live
 * session together we can see each other anyway, so someone who naps for the partner is simply here.
 */
function usePresenceReporting(): void {
  const [path] = useLocation();
  const at = presenceAt(path);
  const live = useLiveNow();
  const me = useMe();
  const privacy = useDoc('meta-settings.privacy', me.id);
  const level = privacy.data; // a new object whenever the document changes
  const known = levelKnown(privacy.loading, privacy.doc);
  useEffect(() => {
    let current = true;
    import('@/core/consent').then(
      ({ shapePresence }) => {
        if (!current) return;
        setPresenceRoute(placeToShare(known, shapePresence({ area: at, live })));
      },
      (error: unknown) => {
        console.warn('[shell] privacy settings did not load; sharing no place', error);
        if (current) setPresenceRoute(UNSEEN);
      },
    );
    return () => {
      current = false;
    };
  }, [at, live, level, known]);
  useEffect(() => () => setPresenceRoute(null), []);
}

/** A toast for each inbox item that arrives while the app is open (not for the backlog found at start-up). */
function useInboxToasts(muted: boolean): void {
  const inbox = useInbox();
  const [path] = useLocation();
  const seen = useRef<Set<string> | null>(null);
  const pathRef = useRef(path);
  pathRef.current = path;

  useEffect(() => {
    if (inbox.loading) return;
    if (seen.current === null) {
      seen.current = new Set(inbox.items.map((item) => item.id + ':' + item.at));
      return;
    }
    const known = seen.current;
    const fresh = inbox.items.filter((item) => item.readAt == null && !known.has(item.id + ':' + item.at));
    for (const item of inbox.items) known.add(item.id + ':' + item.at);
    if (fresh.length === 0 || muted) return;

    const here = pathRef.current;
    const worth = fresh.filter((item) => {
      const target = safeLink(item.link) ?? `/f/${item.feature}`;
      // Already looking at it (or at the inbox itself): no need to announce it.
      return here !== '/inbox' && !isShowing(here, target);
    });
    if (worth.length === 0) return;
    sfx.play('notify');
    haptics.light();
    const first = worth[0];
    const icon = getFeature(first.feature)?.icon ?? '💌';
    if (worth.length === 1) {
      const target = safeLink(first.link) ?? `/f/${first.feature}`;
      toast(sentence(first.title, first.body), {
        icon,
        action: { label: 'Open', onClick: () => go(target) },
      });
    } else {
      toast(`${worth.length} new things washed up for you`, { icon: '💌', action: { label: 'See them', onClick: () => go('/inbox') } });
    }
  }, [inbox.items, inbox.loading, muted]);
}

/** A write the server refused has already been rolled back by the SDK; say so, once, calmly. */
function useSyncErrorToasts(): void {
  useEffect(() => {
    let last = 0;
    return onSyncError((error) => {
      const t = Date.now();
      if (t - last < 4000) return; // one message for a burst of failures
      last = t;
      const tooBig = error.code === 'too_large';
      toast(tooBig ? 'That was too big to save, so it was undone.' : 'A change could not be saved, so it was undone. Try it again in a moment.', { tone: 'warn' });
      haptics.error();
    });
  }, []);
}

/**
 * Reward feedback.
 * - Something earned on this phone (rewards.onGranted): a toast with the amounts, a coin or pearl sound, and a
 *   burst for Pearls and level-ups. A quiet grant is shown by its feature: only a new level is told here.
 * - The wallet growing for any other reason (the partner earned something): a quiet toast, no fanfare.
 * With an economy kit on board (it claims /purse) level-ups, keyed payouts and the partner's earnings have their
 * own ceremony there; only plain grants, which the kit never sees, still get their toast from here.
 */
function useRewardFeedback(kitEconomy: boolean): void {
  const wallet = useWallet();
  const partner = usePartner();
  const prev = useRef<WalletLike | null>(null);
  const ownUntil = useRef(0);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const partnerName = partner?.name ?? null;

  useEffect(() => {
    return rewards.onGranted((event: RewardEvent) => {
      ownUntil.current = Date.now() + 5000;
      const news = grantNews(event, kitEconomy);
      if (news === 'none') return;
      const text = event.quiet ? '' : gainText({ shells: event.shells, pearls: event.pearls, xp: event.xp, levelUp: null });
      if (news === 'level' && event.levelUp) {
        celebrate('stars');
        sfx.play('levelup');
        haptics.success();
        toast(`Bond level ${event.levelUp.to}! ${text}`.trim(), { icon: '✨', tone: 'pearl', duration: 5000 });
        return;
      }
      if (!text) return;
      if (event.pearls > 0) {
        celebrate('pearls');
        sfx.play('pearl');
        haptics.success();
      } else {
        sfx.play('coin');
        haptics.light();
      }
      toast(sentence(text, event.reason), { icon: event.pearls > 0 ? '🫧' : '🐚', tone: event.pearls > 0 ? 'pearl' : 'shell' });
    });
  }, [kitEconomy]);

  useEffect(() => {
    if (wallet.loading) return;
    const next: WalletLike = { shells: wallet.shells, pearls: wallet.pearls, xp: wallet.xp, level: wallet.level };
    const before = prev.current;
    prev.current = next;
    if (!before) return;
    const gain = walletGain(before, next);
    if (!gain || kitEconomy) return;
    // The wallet shows our own grants a moment before onGranted fires, and keyed ones before the server agreed. Those
    // have their own moment: wait a beat, then only tell what this phone did not do.
    if (rewards.busy() || Date.now() < ownUntil.current) return;
    window.setTimeout(() => {
      if (!mounted.current || rewards.busy() || Date.now() < ownUntil.current) return;
      const text = gainText(gain);
      if (gain.levelUp !== null) {
        celebrate('stars');
        sfx.play('levelup');
        toast(`Bond level ${gain.levelUp}! You two keep growing.`, { icon: '✨', tone: 'pearl', duration: 5000 });
      } else if (text && partnerName) {
        toast(`${partnerName} brought home ${text.slice(1)}`, { icon: gain.pearls > 0 ? '🫧' : '🐚', tone: gain.pearls > 0 ? 'pearl' : 'shell' });
      }
    }, 700);
  }, [wallet.loading, wallet.shells, wallet.pearls, wallet.xp, wallet.level, partnerName, kitEconomy]);
}

const PARTNER_SEEN_PREF = 'shell.partnerSeen.';

/** Remember on this device that the pairing party has happened for this Raft. */
export function markPartnerSeen(spaceId: string): void {
  setPref(PARTNER_SEEN_PREF + spaceId, true);
}

/** The moment the second partner joins: hearts, a chime, and a warm line. Once per device per Raft. */
function usePartnerArrival(): void {
  const space = useSpace();
  const partner = usePartner();
  const partnerId = partner?.id ?? null;
  const partnerName = partner?.name ?? '';
  useEffect(() => {
    if (!partnerId) return;
    if (getPref<boolean>(PARTNER_SEEN_PREF + space.id, false)) return;
    markPartnerSeen(space.id);
    celebrate('hearts');
    sfx.play('success');
    haptics.success();
    toast(`${partnerName} is aboard! The Raft has both of you now.`, { icon: '🦦', tone: 'accent', duration: 6000 });
  }, [partnerId, partnerName, space.id]);
}

/** The partner tapped my otter while we are both here: hearts, wherever I am in the app. */
function useWaves(): void {
  const partner = usePartner();
  const last = useRef(0);
  useChannel<{ wave: true }>(WAVE_CHANNEL, () => {
    const t = Date.now();
    if (!partner || t - last.current < 1500) return; // an excited run of taps is one wave
    last.current = t;
    celebrate('hearts');
    sfx.play('splash');
    haptics.light();
    toast(`${partner.name} waved at you`, { icon: '👋', key: 'shell:wave' });
  });
}

/** `atStart` of every feature, once for each person signing in. */
function useStarters(): void {
  const me = useMe().id;
  const { features, loading } = useFeatures();
  const ranFor = useRef<string | null>(null);
  useEffect(() => {
    if (loading || ranFor.current === me) return;
    const timer = setTimeout(() => {
      ranFor.current = me;
      void runStarters(features);
    }, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [me, features, loading]);
}

export function Watchers(): null {
  // A kit that owns the inbox or the purse also owns their ambient toasts (docs/api/shell.md).
  const kitInbox = useShellRoute('/inbox').match !== null;
  const kitEconomy = useShellRoute('/purse').match !== null;
  usePresenceReporting();
  useInboxToasts(kitInbox);
  useSyncErrorToasts();
  useRewardFeedback(kitEconomy);
  usePartnerArrival();
  useWaves();
  useStarters();
  return null;
}
