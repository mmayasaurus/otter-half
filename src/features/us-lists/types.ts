// Document shapes of the Lists module (spec section 5). Optional fields may hold null after a merge patch.
import type { RepeatRule } from '@/kits/us-plan-kit';
import type { UsRef, Who } from '@/kits/us-common-kit';

export type MemberId = string;
export type LocalDay = string; // 'YYYY-MM-DD'

export type ListKind = 'groceries' | 'todo' | 'checklist' | 'packing';
export type SectionId =
  | 'produce' | 'bakery' | 'dairy' | 'protein' | 'chilled' | 'frozen' | 'pantry' | 'baking'
  | 'snacks' | 'drinks' | 'household' | 'care' | 'other';
export type TripTag = 'beach' | 'cold' | 'city' | 'wild' | 'visit' | 'work' | 'abroad';

/** us-lists.lists — id: newId(), or 'groceries' / 'todo' for the seeded pair. Private when "Just me". */
export interface ListDoc {
  kind: ListKind;
  title: string;
  emoji: string;
  pos: string;
  sectionOrder?: SectionId[] | null;
  runId?: string | null;
  trip?: { nights: number; tags: TripTag[] } | null;
  from?: UsRef | null;
  templateId?: string | null;
  archivedAt?: number | null;
  deletedAt?: number | null;
  deletedBy?: MemberId | null;
}

export interface Amount { qty: number; unit?: string }
/** `more`: further amounts that do not add up with the first ("2 + 1 bag"). */
export interface AddStamp { at: number; qty?: number | null; unit?: string | null; more?: Amount[] | null }
export interface Dibs { by: MemberId; at: number; until: number | null }
export interface Flare { by: MemberId; at: number }

/** us-lists.items — id: nameId(listId, title) for groceries, newId() otherwise. Private iff its list is. */
export interface ItemDoc {
  listId: string;
  title: string;
  norm: string;
  pos: string;
  adds: Record<MemberId, AddStamp>;
  adj?: number | null;
  section?: SectionId | null;
  note?: string | null;
  done: boolean;
  doneAt?: number | null;
  doneBy?: MemberId | null;
  clearedAt?: number | null;
  deletedAt?: number | null;
  deletedBy?: MemberId | null;
  movedTo?: string | null;
  dibs?: Dibs | null;
  flare?: Flare | null;
  // to-do
  who?: Who | null;
  due?: LocalDay | null;
  time?: string | null;
  repeat?: RepeatRule | null;
  /** a repeating to-do whose day was moved by hand: the day it stands in for */
  turn?: LocalDay | null;
  lastDoneAt?: number | null;
  lastDoneBy?: MemberId | null;
  // packing
  col?: Who | null;
  perNight?: boolean | null;
  from?: UsRef | null;
}

/** us-lists.history, kind 'buy' — id: nameId('buy', title); private variant nameId('buy-' + tag, title). */
export interface BuyDoc {
  kind: 'buy';
  title: string;
  norm: string;
  section: SectionId;
  lastAt?: number | null;
  buys?: Record<LocalDay, 1 | null> | null;
  star?: boolean | null;
  starAt?: number | null;
}

/** us-lists.history, kind 'done' — id: 'd.' + itemId + '.' + cycle. */
export interface DoneDoc {
  kind: 'done';
  listId: string;
  itemId: string;
  title: string;
  day: LocalDay;
  cycle: string;
  prevDue: LocalDay | null;
  nextDue?: LocalDay | null;
  turn?: LocalDay | null;
  by: Record<MemberId, number>;
  undoneAt?: number | null;
}

export type HistoryDoc = BuyDoc | DoneDoc;

/** us-lists.sectionOverrides — id: nameId('sec', title). Shared only. */
export interface SectionOverrideDoc { norm: string; title: string; section: SectionId; at: number }

export interface TemplateItem {
  title: string;
  section?: SectionId;
  qty?: number;
  unit?: string;
  more?: Amount[];
  note?: string;
  col?: Who;
  perNight?: boolean;
  who?: Who;
  repeat?: RepeatRule;
  /** only in a copy made for right now; saved templates carry no dates */
  due?: LocalDay;
  time?: string;
}

/** us-lists.templates — id: newId() for saved, 'trip.' + listId for trip snapshots. */
export interface TemplateDoc {
  title: string;
  emoji: string;
  kind: ListKind;
  source: 'saved' | 'trip';
  items: TemplateItem[];
  tags?: TripTag[] | null;
  nights?: number | null;
  at: number;
  deletedAt?: number | null;
}

/** us-lists.runs — id: newId(). */
export interface RunDoc {
  listId: string;
  by: MemberId;
  startedAt: number;
  lastCallUntil: number;
  pingSent: boolean;
  endedAt?: number | null;
  endedBy?: MemberId | null;
  outcome?: 'landed' | 'cancelled' | 'lapsed' | 'merged' | null;
  got?: number | null;
  total?: number | null;
}

/** Ephemeral traffic on channel us-lists.run. */
export type RunMsg =
  | { t: 'tick'; listId: string; itemId: string; done: boolean }
  | { t: 'cheer'; listId: string };

export interface FlareLog { day: string; count: number; lastAt: number }

/** A row as screens use it: a document that passed itemView(), with its sync flags. */
export interface Row<T> { id: string; data: T; pending: boolean; rev: number; isPrivate: boolean }
