// What is in the message box: one store per member, so it survives moving between screens, with the words
// autosaved to a private document that follows me across devices (spec 3.2, 5.5). Photos stay on this phone.
import { useEffect, useSyncExternalStore } from 'react';
import { db, now, useDoc } from '@/core/sdk';
import type { UsRef } from '@/kits/us-common-kit';
import { COLL, DRAFT_DEBOUNCE_MS } from '../model';
import type { Draft, MonthKey, ReplyRef } from '../model';
import { background, people } from './env';
import type { Shrunk } from './shrink';

export interface StagedPhoto extends Shrunk { key: string; url: string }
export interface Composing {
  text: string;
  replyTo: ReplyRef | null;
  share: UsRef | null;
  editing: { m: MonthKey; id: string } | null;
  photos: StagedPhoto[];
}
const EMPTY: Composing = { text: '', replyTo: null, share: null, editing: null, photos: [] };

class ComposerStore {
  private state: Composing = EMPTY;
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  /** the newest draft this phone has written or taken over */
  private stamp = 0;
  private waiting: Pick<Composing, 'text' | 'replyTo' | 'share'> | null = null;

  constructor(private readonly me: string) {}

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  get = (): Composing => this.state;

  private emit(next: Composing): void {
    this.state = next;
    this.listeners.forEach((fn) => fn());
  }

  set(patch: Partial<Composing>): void {
    this.emit({ ...this.state, ...patch });
    if ('photos' in patch && Object.keys(patch).length === 1) return;
    this.dirty = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), DRAFT_DEBOUNCE_MS);
  }

  /** A draft from the server or this phone's cache. Never overwrites words typed since. */
  adopt(draft: Draft | undefined): void {
    if (this.dirty || !draft || draft.updatedAt <= this.stamp) return;
    this.stamp = draft.updatedAt;
    this.emit({
      ...this.state, text: draft.text ?? '', replyTo: draft.replyTo ?? null, share: draft.share ?? null, editing: draft.editing ?? null,
    });
  }

  /** Sent on another device: the draft is gone there, so it goes here too. */
  forget(): void {
    if (this.dirty || this.stamp === 0) return;
    this.stamp = 0;
    this.emit({ ...EMPTY, photos: this.state.photos });
  }

  flush = (): void => {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.dirty) return;
    this.dirty = false;
    const { text, replyTo, share, editing } = this.state;
    if (!text.trim() && !replyTo && !share && !editing) {
      this.discard();
      return;
    }
    this.stamp = now();
    const draft: Draft = {
      text, updatedAt: this.stamp, ...(replyTo ? { replyTo } : {}), ...(share ? { share } : {}), ...(editing ? { editing } : {}),
    };
    background('saving your draft', db.set(COLL.drafts, this.me, draft, { private: true }));
  };

  private discard(): void {
    this.stamp = 0;
    if (db.get(COLL.drafts, this.me)) background('clearing your draft', db.del(COLL.drafts, this.me));
  }

  /** After a send: empty at once, here and in the saved draft. */
  clear(o: { keepPhotoUrls?: boolean } = {}): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.dirty = false;
    if (!o.keepPhotoUrls) this.state.photos.forEach((p) => URL.revokeObjectURL(p.url));
    this.emit(EMPTY);
    this.discard();
  }

  dropPhoto(key: string): void {
    const gone = this.state.photos.find((p) => p.key === key);
    if (gone) URL.revokeObjectURL(gone.url);
    this.set({ photos: this.state.photos.filter((p) => p.key !== key) });
  }

  /** Put one of my messages in the box. What was being written waits until the edit is done. */
  beginEdit(target: { m: MonthKey; id: string }, text: string): void {
    if (!this.state.editing) this.waiting = { text: this.state.text, replyTo: this.state.replyTo, share: this.state.share };
    this.set({ text, replyTo: null, share: null, editing: target });
  }

  /** Saved or cancelled: back to what was in the box before. */
  endEdit(): void {
    this.set({ text: '', replyTo: null, share: null, ...this.waiting, editing: null });
    this.waiting = null;
    this.flush();
  }

  /** Too late to edit: keep every word as a new draft. */
  editBecomesDraft(): void {
    const had = this.waiting?.text.trimEnd();
    const { text } = this.state;
    this.set({ replyTo: null, share: null, ...this.waiting, text: had ? `${had}\n${text}` : text, editing: null });
    this.waiting = null;
  }

  /** Add words after what is already there (a handoff, a reply starter). */
  append(text: string): void {
    const had = this.state.text.trimEnd();
    this.set({ text: had ? `${had}\n${text}` : text });
  }
}

let current: { me: string; store: ComposerStore } | null = null;
export function composer(): ComposerStore {
  const { me } = people();
  if (current?.me !== me.id) current = { me: me.id, store: new ComposerStore(me.id) };
  return current.store;
}

export function useComposing(): Composing {
  const store = composer();
  return useSyncExternalStore(store.subscribe, store.get);
}

/** Keep the box and the saved draft in step. Mounted once, in the feature root. */
export function useDraftSync(): boolean {
  const { me } = people();
  const store = composer();
  const { data, loading } = useDoc<Draft>(COLL.drafts, me.id);
  useEffect(() => {
    if (loading) return;
    if (data) store.adopt(data);
    else store.forget();
  }, [data, loading, store]);
  useEffect(() => {
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') store.flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      store.flush();
    };
  }, [store]);
  return !loading;
}
