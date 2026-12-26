// useLiveSession — the React face of the live-session engine, wired to the SDK's channel, clock, connection
// state and page visibility.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { channel, now, useConnection, useMe, usePartner } from '@/core/sdk';
import type { Json, Member } from '@/core/sdk';
import {
  LiveEngine,
  type LiveDropPolicy,
  type LiveInitContext,
  type LiveReduceContext,
  type LiveTickContext,
  type LiveTransport,
  type LiveView,
} from './engine';
import { enterLive } from './now';

export interface LiveSessionOptions<S, I = never, R = Json> {
  /** Your feature id. The session's channel is `<feature>.live` (or `<feature>.live.<sessionId>`). */
  feature: string;
  /** Separate sessions inside one feature (a table id, a level id). Letters, digits, `.`, `_`, `-`. */
  sessionId?: string;
  /** First state of a round, or a function building it from `{ players, solo, seed, round, host }`. */
  init: S | ((ctx: LiveInitContext) => S);
  /** Pure: apply one input. Runs on the host; with `predict: true` also on the guest. */
  reduce?: (state: S, input: I, ctx: LiveReduceContext) => S;
  /** Pure: one fixed simulation step. Host only. */
  tick?: (state: S, ctx: LiveTickContext) => S;
  /** Steps per second for `tick` (default 20, max 60). */
  tickHz?: number;
  /** Pure: return a result to end the round by itself (checked on the host after every change and step). */
  result?: (state: S, ctx: { elapsed: number; players: string[]; solo: boolean }) => R | null | undefined;
  /** Guest-side input prediction: `true` = replay with `reduce`; or your own lighter function. Default off. */
  predict?: boolean | ((state: S, input: I, ctx: LiveReduceContext) => S);
  /** Snapshots per second at most (default 10, max 30). */
  snapshotHz?: number;
  /** Guest input messages per second at most (default 30). */
  inputHz?: number;
  /** Countdown length in ms (default 3000). */
  countdownMs?: number;
  /** Start the countdown automatically once both are ready (default true). */
  autoStart?: boolean;
  /** Run the whole session alone on this phone — no channel traffic at all. */
  solo?: boolean;
  /** How long to wait for a dropped partner before `onDrop` applies (default 12000 ms). */
  dropTimeoutMs?: number;
  /** After the wait: 'solo' = the one still here carries on alone (default); 'end' = the round ends. */
  onDrop?: LiveDropPolicy;
}

export interface LiveSession<S, I = never, R = Json> extends LiveView<S, R> {
  feature: string;
  sessionId: string | null;
  me: Member;
  /** Null until the second partner has joined the Raft. */
  partner: Member | null;
  /** The countdown starts by itself once both are ready (the `autoStart` option). */
  autoStart: boolean;
  /** What happens when a dropped partner does not come back in time (the `onDrop` option). */
  onDrop: LiveDropPolicy;
  /** Send an input. False when it was not accepted (not playing, paused, or the input queue is full). */
  send(input: I): boolean;
  /** Host only: replace the state directly. */
  setState(next: S | ((prev: S) => S)): void;
  setReady(ready: boolean): void;
  /** Begin the countdown (needs the partner here and ready). `{ solo: true }` starts alone right away. */
  start(opts?: { solo?: boolean }): void;
  /** Shorthand for `start({ solo: true })`. */
  startSolo(): void;
  /** End the round with a result (relayed to the host when called on the guest). */
  end(result?: R | null): void;
  /** Back to the lobby for another round. */
  reset(): void;
  /** While waiting for a dropped partner: stop waiting, carry on alone. */
  continueSolo(): void;
  /** Play clock: ms of actual play this round, pauses excluded. Read it in a render loop or with useSyncedClock. */
  elapsed(): number;
}

/** The channel a session uses. */
export function liveChannelName(feature: string, sessionId?: string | null): string {
  return sessionId ? `${feature}.live.${sessionId}` : `${feature}.live`;
}

const IDLE_VIEW: LiveView<unknown, unknown> = Object.freeze({
  phase: 'idle',
  isHost: false,
  hostId: null,
  ready: false,
  partnerReady: false,
  partnerConnected: false,
  partnerBusy: false,
  state: null,
  result: null,
  endReason: null,
  solo: false,
  paused: false,
  reconnecting: false,
  waitingFor: null,
  dropDeadline: null,
  startAt: null,
  countdownMs: 3000,
  round: 0,
  players: [],
  seed: 0,
  latencyMs: null,
}) as LiveView<unknown, unknown>;

const noopSubscribe = (): (() => void) => () => {};
const idleView = (): LiveView<unknown, unknown> => IDLE_VIEW;

/**
 * A realtime session for two phones (or one, solo): lobby with ready flags → countdown on the server clock →
 * host-authoritative play → result. See docs/api/live.md.
 */
export function useLiveSession<S, I = never, R = Json>(opts: LiveSessionOptions<S, I, R>): LiveSession<S, I, R> {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const name = liveChannelName(opts.feature, opts.sessionId);
  const solo = opts.solo === true;

  const latest = useRef(opts);
  latest.current = opts;
  const partnerId = partner?.id ?? null;
  const live = useRef({ partnerId, online });
  live.current = { partnerId, online };

  const [engine, setEngine] = useState<LiveEngine<S, I, R> | null>(null);

  const { snapshotHz, inputHz, countdownMs, autoStart, dropTimeoutMs, onDrop, tickHz } = opts;
  useEffect(() => {
    const o = latest.current;
    const created = new LiveEngine<S, I, R>({
      me: me.id,
      partner: live.current.partnerId,
      transport: channel<unknown>(name) as LiveTransport,
      now,
      init: (ctx) => {
        const init = latest.current.init;
        return typeof init === 'function' ? (init as (c: LiveInitContext) => S)(ctx) : init;
      },
      reduce: o.reduce ? (s, input, ctx) => (latest.current.reduce ? latest.current.reduce(s, input, ctx) : s) : undefined,
      tick: o.tick ? (s, ctx) => (latest.current.tick ? latest.current.tick(s, ctx) : s) : undefined,
      result: o.result ? (s, ctx) => latest.current.result?.(s, ctx) : undefined,
      predict:
        typeof o.predict === 'function'
          ? (s, input, ctx) => {
              const p = latest.current.predict;
              return typeof p === 'function' ? p(s, input, ctx) : s;
            }
          : o.predict,
      tickHz,
      snapshotHz,
      inputHz,
      countdownMs,
      autoStart,
      solo,
      dropTimeoutMs,
      onDrop,
      warn: import.meta.env.DEV ? (message) => console.warn(message) : undefined,
    });
    const visible = (): boolean => typeof document === 'undefined' || document.visibilityState !== 'hidden';
    created.setOnline(solo || live.current.online);
    created.setVisible(visible());
    created.start();
    setEngine(created);
    const onVisibility = (): void => created.setVisible(visible());
    const onPageHide = (): void => created.setVisible(false);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onVisibility); // back from the browser's page cache
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onVisibility);
      created.stop();
      setEngine((cur) => (cur === created ? null : cur));
    };
  }, [name, me.id, solo, snapshotHz, inputHz, countdownMs, autoStart, dropTimeoutMs, onDrop, tickHz]);

  useEffect(() => {
    engine?.setOnline(solo || online);
  }, [engine, online, solo]);

  useEffect(() => {
    engine?.setPartner(partnerId);
  }, [engine, partnerId]);

  const view = useSyncExternalStore(
    engine ? engine.subscribe : noopSubscribe,
    engine ? engine.getView : (idleView as () => LiveView<S, R>),
    engine ? engine.getView : (idleView as () => LiveView<S, R>),
  );

  const together = !solo && !view.solo && view.partnerConnected && view.phase !== 'idle' && view.phase !== 'ended';
  useEffect(() => (together ? enterLive() : undefined), [together]);

  const actions = useMemo(
    () => ({
      send: (input: I): boolean => engine?.send(input) ?? false,
      setState: (next: S | ((prev: S) => S)): void => engine?.setState(next),
      setReady: (ready: boolean): void => engine?.setReady(ready),
      start: (o?: { solo?: boolean }): void => engine?.startRound(o),
      startSolo: (): void => engine?.startRound({ solo: true }),
      end: (result: R | null = null): void => engine?.end(result),
      reset: (): void => engine?.reset(),
      continueSolo: (): void => engine?.continueSolo(),
      elapsed: (): number => engine?.elapsed() ?? 0,
    }),
    [engine],
  );

  const sessionId = opts.sessionId ?? null;
  const feature = opts.feature;
  return useMemo(
    () => ({
      ...view,
      ...actions,
      feature,
      sessionId,
      me,
      partner,
      autoStart: autoStart ?? true,
      onDrop: onDrop ?? 'solo',
    }),
    [view, actions, feature, sessionId, me, partner, autoStart, onDrop],
  );
}
