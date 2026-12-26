import type { Cue, Person, Platform } from './platform';
import type { ShareResolver } from './types';

export type DeviceStore = Record<string, unknown>;

export interface FakeRaftOptions {
  /** One member is a solo float. */
  members: readonly [Person, Person?];
  startAt: number;
  createdAt?: number;
  raftName?: string;
  /** Zone per member id. Default UTC. */
  tz?: Record<string, string>;
  icons?: Record<string, string>;
  resolver?: ShareResolver;
  path?: string;
  /** Use real timers (the demo page). Default: only advance() runs them. */
  realTime?: boolean;
  onCue?: (cue: Cue) => void;
}

/** One phone: the platform the kit sees, plus switches for the test to flip. */
export interface FakePhone extends Platform {
  person: Person;
  cues: Cue[];
  visited: string[];
  /** 'coll/id' of every plain write the server refused, which the real app shows as a toast. */
  refused: string[];
  isOnline(): boolean;
  setOnline(on: boolean): void;
  setVisible(visible: boolean): void;
  onPath(cb: () => void): () => void;
  receive(coll: string): void;
}

export interface FakeRaft {
  a: FakePhone;
  /** Not there in a solo float. */
  b: FakePhone;
  now(): number;
  setNow(ms: number): void;
  /** Move the clock, running every timer on the way. */
  advance(ms: number): Promise<void>;
  settle(): Promise<void>;
  /** Another device of the same member. */
  secondDevice(of: FakePhone): FakePhone;
  /** What the server holds, private documents included. */
  documents(coll: string): { id: string; data: Record<string, unknown>; owner: string | null }[];
  /** Every document both members can see, as one string. */
  sharedJson(): string;
}
