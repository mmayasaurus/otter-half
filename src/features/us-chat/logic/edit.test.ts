import { describe, expect, it } from 'vitest';
import { EDIT_WINDOW_MS } from '../model';
import { canCopy, canEdit, canSaveEdit, menuActions, needsHeal, unsendPatch } from './edit';
import { A, B, T0, msg } from './testkit';

const photo = { id: 'b', thumb: 't', w: 1, h: 1 };

describe('edit and menu rules', () => {
  it('canEdit holds up to and including the 15-minute boundary', () => {
    const m = msg(A, T0);
    expect(canEdit(m, A, T0)).toBe(true);
    expect(canEdit(m, A, T0 + EDIT_WINDOW_MS)).toBe(true);
    expect(canEdit(m, A, T0 + EDIT_WINDOW_MS + 1)).toBe(false);
  });
  it('canEdit is mine only, text and captions only, never unsent', () => {
    expect(canEdit(msg(B, T0), A, T0)).toBe(false);
    expect(canEdit(msg(A, T0, { kind: 'photo', photos: [photo], text: undefined }), A, T0)).toBe(true);
    expect(canEdit(msg(A, T0, { kind: 'share', share: { module: 'm', kind: 'k', id: 'i', title: 't' } }), A, T0)).toBe(true);
    expect(canEdit(msg(A, T0, { kind: 'sticker', sticker: 's', text: undefined }), A, T0)).toBe(false);
    expect(canEdit(msg(A, T0, { kind: 'tap', tap: 'hug', text: undefined }), A, T0)).toBe(false);
    expect(canEdit(msg(A, T0, { unsentAt: T0, text: null }), A, T0)).toBe(false);
  });
  it('menuActions by kind and owner', () => {
    expect(menuActions(msg(A, T0), A, T0)).toEqual(['react', 'reply', 'copy', 'star', 'later', 'edit', 'unsend']);
    expect(menuActions(msg(A, T0), A, T0 + EDIT_WINDOW_MS + 1)).toEqual(['react', 'reply', 'copy', 'star', 'later', 'unsend']);
    expect(menuActions(msg(B, T0), A, T0)).toEqual(['react', 'reply', 'copy', 'star', 'later']);
    expect(menuActions(msg(B, T0, { kind: 'sticker', sticker: 's', text: undefined }), A, T0)).toEqual(['react', 'reply', 'star', 'later']);
    expect(menuActions(msg(A, T0, { kind: 'photo', photos: [photo], text: undefined }), A, T0)).toEqual(['react', 'reply', 'star', 'later', 'edit', 'unsend']);
    expect(menuActions(msg(A, T0, { kind: 'ear', ear: { mode: 'listen' }, text: undefined }), A, T0)).toEqual(['unsend']);
    expect(menuActions(msg(B, T0, { kind: 'ear', ear: { mode: 'listen' }, text: undefined }), A, T0)).toEqual([]);
    expect(menuActions(msg(A, T0, { unsentAt: T0, text: null }), A, T0)).toEqual([]);
  });
  it('copy needs text', () => {
    expect(canCopy(msg(A, T0).d)).toBe(true);
    expect(canCopy(msg(A, T0, { kind: 'photo', photos: [photo], text: 'cap' }).d)).toBe(true);
    expect(canCopy(msg(A, T0, { kind: 'photo', photos: [photo], text: undefined }).d)).toBe(false);
    expect(canCopy(msg(A, T0, { kind: 'tap', tap: 'hug', text: undefined }).d)).toBe(false);
  });
  it('a text message cannot be edited to empty, a caption can', () => {
    expect(canSaveEdit(msg(A, T0).d, '  ')).toBe(false);
    expect(canSaveEdit(msg(A, T0).d, 'x')).toBe(true);
    expect(canSaveEdit(msg(A, T0, { kind: 'photo', photos: [photo] }).d, '')).toBe(true);
  });
  it('unsendPatch nulls every content field in one merge', () => {
    expect(unsendPatch(T0)).toEqual({
      unsentAt: T0, text: null, photos: null, sticker: null, tap: null, share: null, ear: null, replyTo: null, rx: null,
    });
  });
  it('needsHeal spots an unsent document that got content back', () => {
    expect(needsHeal(msg(A, T0).d)).toBe(false);
    expect(needsHeal(msg(A, T0, { unsentAt: T0, text: null }).d)).toBe(false);
    expect(needsHeal(msg(A, T0, { unsentAt: T0, text: 'late edit' }).d)).toBe(true);
    expect(needsHeal(msg(A, T0, { unsentAt: T0, text: null, rx: { [B]: '❤️' } }).d)).toBe(true);
  });
});
