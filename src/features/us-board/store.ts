// Every write to the board and what follows from it: sound, one growing inbox line, a reward moment (spec 4, 7).
import { ConflictError, OfflineError, blobs, db, newId, now, type Member } from '@/core/sdk';
import { day, notify } from '@/core/services';
import { haptics, sfx } from '@/core/fx';
import { link } from '@/core/nav';
import { toast } from '@/core/ui';
import { keep, moment, unkeep, type UsRef } from '@/kits/us-common-kit';
import { boardView } from './boardUi';
import { burstKey, burstTitle, burstTotal, nextBurst } from './burst';
import { COPY } from './content/copy';
import { dropInk, send } from './inkStore';
import { inkRows } from './housekeeping';
import { itemPath, itemRef, neighbours } from './items';
import {
  GIFT_W, boardHeight, clampPos, clampWidth, cleanCaption, cleanNote, defaultWidth, findSpot, giftTarget, isCrowdedSpot, isOnBoard,
  itemHeight, pinRefusal, tiltFor, viewportTarget,
} from './layout';
import { hasInkBy, isStroke, visible } from './strokes';
import { sheetPng } from './thumbs';
import type { BoardState, Burst, InkDoc, InkRow, Item, ItemData, ItemKind, NoteColor, Pt, Wash, WashDoc } from './types';
import { COLL, STATE_ID, inkColl, planUndo, planWash, washLabel } from './wash';

export interface StoreEnv {
  me: Member;
  partner: Member | null;
  /** Everything, on the board or not. */
  items: Item[];
  /** Where in this feature the partner is right now: 'board', 'doodle:<id>' or null. */
  partnerAt: string | null;
}

/** A wash by the partner this recent explains an empty board better than "nothing to wash". */
const RACE_MS = 60_000;
const BURST_KEY = 'us-board.burst';
function readBurst(): Burst | null {
  try {
    return JSON.parse(sessionStorage.getItem(BURST_KEY) ?? 'null') as Burst | null;
  } catch {
    return null; // unreadable or blocked: a new burst starts
  }
}
function writeBurst(b: Burst): void {
  try {
    sessionStorage.setItem(BURST_KEY, JSON.stringify(b));
  } catch {
    /* blocked storage: each pin is then its own line */
  }
}

export const washRef = (id: string, label: string): UsRef => ({ module: 'us-board', kind: 'wash', id, title: `Drift Board, ${label}`, emoji: '🌊' });
export const labelOf = (w: Pick<WashDoc, 'from' | 'at'>): string => washLabel(day.key(w.from), day.key(w.at));

const counted = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

type PinBody =
  | { kind: 'note'; text: string; color: NoteColor }
  | { kind: 'doodle'; gift?: { to: string } }
  | { kind: 'photo'; blob: string; pw: number; ph: number }
  | { kind: 'sticker'; sticker: string };

export function createStore(env: () => StoreEnv) {
  const onBoard = (): Item[] => env().items.filter(isOnBoard);

  function refuse(kind: ItemKind, gift = false): boolean {
    const why = pinRefusal(onBoard(), kind, gift);
    if (why) toast(why === 'full' ? COPY.full : COPY.photosFull, { tone: 'warn', key: 'us-board.full' });
    return why !== null;
  }

  /** The document of a new pin: placed near what its owner is looking at, or in the top band for a doodle note. */
  function compose(id: string, body: PinBody, caption?: string): ItemData {
    const { me } = env();
    const others = onBoard();
    const at = now();
    const w = body.kind === 'doodle' && body.gift ? GIFT_W : defaultWidth(body.kind);
    const clean = caption ? cleanCaption(caption) : '';
    const h = itemHeight({ ...body, w, caption: clean });
    const target = body.kind === 'doodle' && body.gift ? giftTarget(h) : viewportTarget(boardView.scrollTop, boardView.height, boardView.scale);
    const spot = findSpot(id, target, others, boardHeight(others), { w, h });
    return {
      ...body, ...(clean ? { caption: clean } : {}), ...spot, w, rot: tiltFor(body.kind, id), z: at, by: me.id, pinnedAt: at, freshAt: at, freshBy: me.id,
    } as ItemData;
  }

  /** One inbox line that grows while I keep pinning. Not sent while they are watching the board. */
  function tellPinned(kind: ItemKind, path: string): void {
    const { me, partner, partnerAt } = env();
    if (!partner) return;
    const burst = nextBurst(readBurst(), kind, now());
    writeBurst(burst);
    const title = burstTitle(burst, me.name);
    if (!title || partnerAt === 'board') return;
    send(
      notify.partner({
        feature: 'us-board', kind: 'gift', title, link: link('us-board', burstTotal(burst) === 1 ? path : '/'), key: burstKey(me.id, burst.start),
      }),
    );
  }

  function pin(body: PinBody, caption?: string): string | null {
    if (refuse(body.kind)) return null;
    const id = newId();
    send(db.set(COLL.items, id, compose(id, body, caption)));
    sfx.play('place');
    haptics.light();
    tellPinned(body.kind, `/${body.kind}/${id}`);
    moment('board.pinned');
    return id;
  }

  const patch = (id: string, change: Partial<Record<keyof ItemData | 'text' | 'color' | 'keepBlob', unknown>>): Promise<unknown> => db.merge(COLL.items, id, change);
  const fresh = (): { freshAt: number; freshBy: string } => ({ freshAt: now(), freshBy: env().me.id });

  /** Its old place, unless something is lying there by now. */
  function backSpot(item: Item): Pt {
    const others = neighbours(env().items, item.id);
    const height = boardHeight(others);
    const old = clampPos(item, Math.max(height, item.y + 80));
    return isCrowdedSpot(old, others) ? findSpot(item.id, old, others, height, { w: item.w, h: itemHeight(item) }) : old;
  }

  const api = {
    pinNote: (text: string, color: NoteColor) => pin({ kind: 'note', text: cleanNote(text), color }),
    pinSticker: (sticker: string) => pin({ kind: 'sticker', sticker }),
    /** Rejects when the upload fails; then nothing has been pinned. */
    async pinPhoto(file: Blob, caption: string): Promise<string | null> {
      if (refuse('photo')) return null;
      const up = await blobs.upload(file, { maxEdge: 1600 });
      const id = pin({ kind: 'photo', blob: up.id, pw: up.width, ph: up.height }, caption);
      if (!id) send(blobs.remove(up.id));
      return id;
    },
    /** A blank sheet on the board. It counts as a pin only once it has ink (see finishDoodle). */
    createDoodle(): string | null {
      if (refuse('doodle')) return null;
      const id = newId();
      send(db.set(COLL.items, id, compose(id, { kind: 'doodle' })));
      return id;
    },
    /** A doodle I created in this visit stayed empty: as if it had never been. */
    dropDoodle(id: string, inkIds: readonly string[]): void {
      send(dropInk(id, inkIds));
      send(db.del(COLL.items, id));
    },
    /** A doodle I created in this visit has ink on it: now it is a pin like any other. */
    finishDoodle(id: string): void {
      tellPinned('doodle', `/doodle/${id}`);
      moment('doodle.pinned');
    },
    stampInk: (id: string) => send(patch(id, fresh())),
    tellInk(id: string): void {
      const { me, partner, partnerAt } = env();
      if (!partner || partnerAt === `doodle:${id}`) return;
      send(notify.partner({ feature: 'us-board', kind: 'gift', title: `${me.name} added to a doodle`, link: link('us-board', `/doodle/${id}`), key: `us-board:ink:${id}` }));
    },
    /** Ink first, the pin last: a doodle note never exists without its drawing. Works offline. */
    sendGift(rows: readonly InkRow[], caption: string): string | null {
      const { me, partner } = env();
      if (!partner || refuse('doodle', true)) return null;
      const id = newId();
      const coll = inkColl(id);
      const strokes = visible(rows);
      for (let i = 0; i < strokes.length; i += 100) {
        send(
          db.batch(
            strokes.slice(i, i + 100).map((s) => ({ op: 'set', coll, id: newId(), data: { by: me.id, at: s.at, pen: s.pen, w: s.w, p: s.p } })),
          ),
        );
      }
      send(db.set(COLL.items, id, compose(id, { kind: 'doodle', gift: { to: partner.id } }, caption)));
      send(notify.partner({ feature: 'us-board', kind: 'gift', title: `${me.name} left you a doodle`, link: link('us-board', `/doodle/${id}`), key: `us-board:gift:${id}` }));
      moment('doodle.pinned');
      return id;
    },

    editNote: (id: string, text: string, color: NoteColor) => send(patch(id, { text: cleanNote(text), color, ...fresh() })),
    setCaption: (id: string, text: string) => send(patch(id, { caption: cleanCaption(text) || null, ...fresh() })),
    move: (id: string, at: Pt) => patch(id, { x: Math.round(at.x), y: Math.round(at.y), z: now() }),
    arrange: (item: Item, change: { x?: number; y?: number; w?: number; rot?: number }) =>
      patch(item.id, { ...change, ...(change.w === undefined ? {} : { w: Math.round(clampWidth(item.kind, change.w)) }) }),
    toFront: (id: string) => send(patch(id, { z: now() })),
    moveToTop(item: Item): void {
      const others = neighbours(env().items, item.id);
      const spot = findSpot(`${item.id}.top`, { x: 500, y: 80 + itemHeight(item) / 2 }, others, boardHeight(others), { w: item.w, h: itemHeight(item) });
      send(patch(item.id, { ...spot, z: now() }));
      toast('Moved to the top of the board', { key: 'us-board.moved' });
    },

    unpin(item: Item): void {
      send(patch(item.id, { deletedAt: now(), deletedBy: env().me.id }));
      sfx.play('slide');
      toast('Unpinned', { key: 'us-board.unpinned', duration: 6000, action: { label: 'Undo', onClick: () => api.repin(item.id) } });
    },
    /** Undo of an unpin: same pin, not news to anyone. */
    repin(id: string): void {
      const item = env().items.find((i) => i.id === id);
      if (!item) return;
      send(patch(id, { deletedAt: null, deletedBy: null, ...backSpot(item) }));
      sfx.play('place');
    },
    /** From the archive, washed or unpinned, back onto today's board. */
    pinBack(item: Item): boolean {
      if (refuse(item.kind, item.kind === 'doodle' && !!item.gift)) return false;
      send(patch(item.id, { washId: null, washedAt: null, deletedAt: null, deletedBy: null, z: now(), ...fresh(), ...backSpot(item) }));
      sfx.play('place');
      haptics.light();
      toast('Back on the board', { tone: 'good', key: 'us-board.back' });
      return true;
    },

    async wash(): Promise<void> {
      const { me, partner, items } = env();
      const state = db.get<BoardState>(COLL.state, STATE_ID);
      const washId = newId();
      const plan = planWash({ items, state: state && { data: state.data, rev: state.rev }, washId, at: now(), me: me.id, height: boardHeight(onBoard()) });
      if (!plan) {
        // The partner's wash landed while I was being asked: the same news as losing the race on the server.
        const last = state?.data.lastWashId ? db.get<WashDoc>(COLL.archive, state.data.lastWashId)?.data : undefined;
        const raced = partner !== null && last?.by === partner.id && last.at > now() - RACE_MS;
        return void toast(raced ? COPY.washRace(partner.name) : COPY.emptyWash, { duration: 5000 });
      }
      try {
        await db.batch(plan.ops);
      } catch (error) {
        if (error instanceof ConflictError) toast(COPY.washRace(partner?.name ?? 'Your partner'), { duration: 5000 });
        else toast(COPY.offlineWash, { tone: 'warn' });
        if (!(error instanceof ConflictError || error instanceof OfflineError)) console.warn('[us-board] the wash was refused', error);
        return;
      }
      const wash: Wash = { ...plan.doc, id: washId };
      toast(COPY.washMine, { key: 'us-board.wash', duration: 8000, action: { label: 'Bring it back', onClick: () => void api.undoWash(washId) } });
      send(notify.partner({ feature: 'us-board', kind: 'info', title: `${me.name} let the tide take the board`, link: link('us-board', `/wash/${washId}`), key: `us-board:wash:${washId}` }));
      const { doodle, note, photo } = plan.doc.kinds;
      const photos = plan.items.flatMap((i) => (i.kind === 'photo' ? [i.blob] : [])).slice(0, 6);
      send(
        keep(
          {
            kind: 'memory', day: day.today(), title: `Drift Board, ${labelOf(wash)}`,
            body: `${counted(plan.doc.n, 'pin', 'pins')}: ${counted(doodle, 'doodle', 'doodles')}, ${counted(note, 'note', 'notes')}, ${counted(photo, 'photo', 'photos')}`,
            by: 'both', source: washRef(washId, labelOf(wash)), ...(photos.length ? { photos } : {}),
          },
          { auto: true },
        ),
      );
    },
    async undoWash(id: string): Promise<boolean> {
      const { me, items } = env();
      const doc = db.get<WashDoc>(COLL.archive, id);
      if (!doc || doc.data.undoneAt) return false;
      try {
        await db.batch(planUndo({ id, rev: doc.rev }, items, now(), me.id));
      } catch (error) {
        if (error instanceof ConflictError) return true; // the partner brought it back a moment earlier
        toast(COPY.offlineWash, { tone: 'warn' });
        if (!(error instanceof OfflineError)) console.warn('[us-board] bringing the board back was refused', error);
        return false;
      }
      toast(COPY.undone, { tone: 'good', key: 'us-board.wash' });
      send(notify.partner({ feature: 'us-board', kind: 'info', title: `${me.name} brought the board back`, link: link('us-board', '/'), key: `us-board:wash:${id}` }));
      send(unkeep(washRef(id, labelOf(doc.data))));
      return true;
    },

    async toggleKeep(item: Item, kept: boolean, online: boolean): Promise<void> {
      const ref = itemRef(item);
      if (kept) {
        await unkeep(ref);
        toast('Taken out of Driftwood', { key: 'us-board.keep' });
        return;
      }
      let photos = item.kind === 'photo' ? [item.blob] : [];
      let both = false;
      if (item.kind === 'doodle') {
        const rows = inkRows(await db.fetch<InkDoc>(inkColl(item.id)));
        const { me, partner } = env();
        both = !!partner && hasInkBy(rows, me.id) && hasInkBy(rows, partner.id);
        photos = item.keepBlob ? [item.keepBlob] : [];
        if (online && rows.some(isStroke)) {
          const picture = await pictureOf(rows);
          if (picture) {
            photos = [picture];
            send(patch(item.id, { keepBlob: picture }));
            if (item.keepBlob) send(blobs.remove(item.keepBlob));
          }
        }
      }
      const result = await keep({
        kind: item.kind === 'doodle' ? 'doodle' : 'memory', day: day.key(item.pinnedAt), title: ref.title, by: both ? 'both' : item.by, source: ref, ...(photos.length ? { photos } : {}),
      });
      if (result.ok) {
        sfx.play('success');
        toast('Kept in Driftwood', { tone: 'good', key: 'us-board.keep' });
      }
    },
  };

  /** Uploads the sheet as a picture; without a connection the keepsake simply goes without one. */
  async function pictureOf(rows: readonly InkRow[]): Promise<string | null> {
    try {
      const png = await sheetPng(visible(rows));
      return png ? (await blobs.upload(png, { maxEdge: 1250 })).id : null;
    } catch (error) {
      if (!(error instanceof OfflineError)) console.info('[us-board] the keepsake goes without a picture', error);
      return null;
    }
  }

  return api;
}
export type Store = ReturnType<typeof createStore>;
export { itemPath };
