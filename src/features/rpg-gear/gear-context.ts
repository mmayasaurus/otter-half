// What every screen of the module reads, joined once in useGear.ts.
import { createContext, use, useEffect } from 'react';
import type { ContentIndex, HeroBuild, Id, ItemInstance, MemberId, Slot, StatId } from '@/kits/rpg-engine';
import type { Counts } from './logic/adapt';
import type { Entry, Marks, Worn } from './logic/bag';
import type { DiffLine } from './logic/compare';
import type { DeliveryDoc } from './logic/delivery';

/** Why there is nobody to give things to: not aboard yet, or aboard without a Tender. */
export type Alone = 'unpaired' | 'no-tender' | null;
export interface Bag { hero: HeroBuild; items: ItemInstance[]; worn: Worn; wornSet: Set<string>; stock: Counts }
export type Stats = Record<StatId, number> & { twins: Id[]; cherished: boolean };

export interface Gear {
  c: ContentIndex;
  me: MemberId;
  mine: Bag;
  theirs: Bag | null;
  alone: Alone;
  /** What to call the partner: the Tender's name, else the person's. */
  partnerName: string;
  level: number;
  seed: string;
  knacks: Id[];
  seatA: MemberId | null;
  workbench: number;
  statsOf(memberId: MemberId): Stats | undefined;
  /** For "Picked up by {finder}": I am "you". */
  name(id: MemberId): string;
  heroName(id: MemberId): string;
  /** False while the signal is out: everything that changes something is off. */
  online: boolean;

  seen: Marks;
  pins: Marks;
  twinsSeen: Readonly<Record<Id, number>>;
  /** False until this phone knows what I have opened: no parcel shows before that. */
  marksReady: boolean;
  tray: Entry[];
  deliveries: DeliveryDoc[];
  packs: (Id | null)[];

  markSeen(uids: readonly string[]): void;
  forget(uid: string): void;
  setPin(uid: string, on: boolean): void;
  markTwin(id: Id): void;
  /** Materials handed over: the journal has done its work. */
  dropBundle(id: string): void;
  setPacks(slots: (Id | null)[]): void;
  /** What wearing `candidate` (or nothing) in a slot would change for me, or for the partner. */
  diff(whose: 'mine' | 'theirs', slot: Slot, candidate: ItemInstance | null): DiffLine[];

  /** Something is open on top of the screen, so ceremonies wait. */
  held: boolean;
  hold(on: boolean): void;
}

export const GearContext = createContext<Gear | null>(null);
export function useGear(): Gear {
  const g = use(GearContext);
  if (!g) throw new Error('useGear needs the GearContext around it');
  return g;
}
/** Keeps ceremonies back for as long as `on`. */
export function useHold(on: boolean): void {
  const { hold } = useGear();
  useEffect(() => {
    if (!on) return;
    hold(true);
    return () => hold(false);
  }, [on, hold]);
}
