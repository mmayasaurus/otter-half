// Public types of meta-push (spec 3.1). No imports: safe for the service-worker parity test and the Worker.

export type PushState =
  | 'unsupported' // this browser cannot do push, or the server has no VAPID keys
  | 'needs-install' // a phone browser tab: push starts once the app is on the Home Screen
  | 'not-asked' // can ask; also the state after "Turn off on this phone"
  | 'denied' // the system permission says no
  | 'subscribed' // permission granted, subscription exists and the server knows it
  | 'lapsed'; // permission granted, but the subscription is gone or not registered yet

export type PushMoment = 'first-turn' | 'paired' | 'settings';
export type PushPlatform = 'ios' | 'android' | 'desktop';

/** Input of the pure state function (spec 4.1). */
export interface PushEnv {
  platform: PushPlatform;
  standalone: boolean;
  hasServiceWorker: boolean;
  hasPushManager: boolean;
  hasNotification: boolean;
  /** GET /api/push/key answered with a key (now or cached). */
  serverReady: boolean;
  permission: 'default' | 'granted' | 'denied';
  /** Device pref push.optOut. */
  optedOut: boolean;
  /** pushManager.getSubscription() is not null. */
  hasSubscription: boolean;
  /** Device pref push.endpointHash matches the live endpoint. */
  registered: boolean;
}

/** Device pref push.offers. */
export interface OfferState {
  count: number;
  lastAt: number | null;
}

/** What the service worker shows for one push (spec 4.7). */
export interface ShownPush {
  title: string;
  body?: string;
  url: string;
  tag?: string;
  badge?: number;
}

export interface PushClientConfig {
  offers: { max: number; gapsMs: readonly number[]; chipMs: number; chipDelayMs: number };
  health: { minHiddenMs: number; reRegisterMs: number; keyMaxAgeMs: number };
  fg: { beatMs: number };
  badgeMax: number;
  sheetAutoCloseMs: number;
}

/** What usePush() returns. */
export interface PushControls {
  state: PushState;
  /** Must be called inside a tap handler. */
  ask(): Promise<PushState>;
  /** This phone only. */
  disable(): Promise<void>;
  /** Re-derive the state and repair it when possible. Never shows UI, never prompts. */
  healthCheck(): Promise<void>;
}

/** What usePushOffer() returns. */
export interface PushOffer {
  /** Non-null while the offer chip should be visible. */
  moment: 'first-turn' | null;
  /** Opens PushExplainerSheet for that moment. */
  open(): void;
  dismiss(): void;
}

/** One row of my own delivery log (diagnostics). Never holds a title, a body or a link. */
export interface PushSignal {
  at: number;
  /** The notice kind, or 'bundle.*' | 'digest' | 'farewell'. */
  kind: string;
  how: string;
  reason: string;
  /** HTTP statuses of the push services, for example '201,410'. */
  statuses: string | null;
}
