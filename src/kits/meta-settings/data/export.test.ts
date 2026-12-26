import { describe, expect, it } from 'vitest';
import { buildExport, exportFileName, exportReadme, raftSlug, scanPhotoRefs } from './export';
import type { BuildExportInput, ExportDoc } from '../types';

const ME = 'm-ada';
const THEM = 'm-bo';
const PHOTO = 'A'.repeat(31) + '1';
const PHOTO2 = 'b'.repeat(32);

const doc = (id: string, by: string, data: unknown, extra: Partial<ExportDoc> = {}): ExportDoc => ({
  id, by, at: 1000, updatedAt: 2000, data, ...extra,
});

function input(over: Partial<BuildExportInput> = {}): BuildExportInput {
  return {
    me: ME,
    members: [{ id: ME, name: 'Ada', color: '#111111' }, { id: THEM, name: 'Bo', color: '#222222' }],
    raft: { id: 'r1', name: 'Driftwood', pairedAt: Date.UTC(2026, 4, 3) },
    appVersion: '0.1.0', nowMs: Date.UTC(2026, 11, 25, 7), complete: true, lastSyncAt: Date.UTC(2026, 11, 25, 6),
    rules: [],
    collections: {
      'pet-journal.pages': [
        doc('p2', ME, { text: 'my page', photo: PHOTO }, { private: true }),
        doc('p1', THEM, { text: 'SECRET-PAGE', photo: PHOTO2 }, { private: true }),
      ],
      'us-seal-kit.pairs': [
        doc('s2', THEM, { sealed: true, body: 'SECRET-SEAL', photo: PHOTO2 }),
        doc('s1', ME, { sealed: true, body: 'my sealed words' }),
      ],
      'core.optins': [
        doc(`${ME}.tier.spicy`, ME, { key: 'tier.spicy', member: ME, on: true, at: 5 }),
        doc(`${THEM}.tier.spicy`, THEM, { key: 'tier.spicy', member: THEM, on: false, at: 77 }),
        doc(`${ME}.packs.holidays`, ME, { key: 'packs.holidays', member: ME, on: true, at: 5 }),
        doc(`${THEM}.packs.holidays`, THEM, { key: 'packs.holidays', member: THEM, on: true, at: 78 }),
      ],
      'meta-settings.consent': [
        doc('tier.spicy', ME, { v: 1, onAt: { [ME]: 5, [THEM]: 77 }, notice: { [THEM]: { at: 9, forOnAt: 77 } } }),
        doc('packs.holidays', THEM, { v: 1, onAt: { [THEM]: 78 } }, { at: 78, updatedAt: 78 }),
        doc('custom.untouched', THEM, { v: 1, onAt: { [THEM]: 79 } }, { at: 79, updatedAt: 79 }),
      ],
      'core.inbox': [doc('i2', THEM, { to: ME, title: 'for me' }), doc('i1', ME, { to: THEM, title: 'FOR-THEM' })],
      'meta-notify.notices': [doc('n1', ME, { to: THEM, kind: 'FOR-THEM' }), doc('n2', THEM, { to: ME, kind: 'x' })],
    },
    ...over,
  };
}

describe('buildExport', () => {
  it('holds none of the partner\'s private data, sealed bodies, keys or notices', () => {
    const { json, photoIds } = buildExport(input());
    const text = JSON.stringify(json);
    expect(text).not.toContain('SECRET');
    expect(text).not.toContain('FOR-THEM');
    expect(json.collections['pet-journal.pages'].map((d) => d.id)).toEqual(['p2']);
    expect(json.collections['us-seal-kit.pairs']).toEqual([
      doc('s1', ME, { sealed: true, body: 'my sealed words' }),
      doc('s2', THEM, { sealed: true }),
    ]);
    expect(json.collections['meta-settings.consent'].map((d) => [d.id, d.data])).toEqual([
      ['packs.holidays', { mine: true, active: true }],
      ['tier.spicy', { mine: true, active: false }],
    ]);
    // a document the partner made first must not say so, and a switch only they touched is not listed at all
    for (const d of json.collections['meta-settings.consent']) expect([d.by, d.at, d.updatedAt]).toEqual([ME, 2000, 2000]);
    expect(text).not.toContain('custom.untouched');
    expect(json.collections['core.optins'].map((d) => d.data)).toEqual([
      { key: 'packs.holidays', mine: true, active: true },
      { key: 'tier.spicy', mine: true, active: false },
    ]);
    expect(text).not.toContain(`${THEM}.tier.spicy`);
    expect(json.collections['core.inbox'].map((d) => d.id)).toEqual(['i2']);
    expect(json.collections['meta-notify.notices'].map((d) => d.id)).toEqual(['n2']);
    // only the photo from my own page: the partner's private and sealed photos are not even named
    expect(photoIds).toEqual([PHOTO]);
  });

  it('cannot be talked out of the private lock by a rule', () => {
    const { json } = buildExport(input({
      rules: [{ collection: 'pet-journal.pages', include: true, redact: (d) => ({ ...d, private: undefined }) }],
    }));
    expect(JSON.stringify(json)).not.toContain('SECRET-PAGE');
  });

  it('applies rules: include false, redact instead of the sealed default, redact to null, photoRefs', () => {
    const { json, photoIds } = buildExport(input({
      rules: [
        { collection: 'pet-journal.pages', include: false },
        { collection: 'us-seal-kit.pairs', redact: (d, me) => (d.by === me ? null : { ...d, data: 'mine to shape' }), photoRefs: () => [PHOTO2] },
      ],
    }));
    expect(json.collections['pet-journal.pages']).toBeUndefined();
    expect(json.collections['us-seal-kit.pairs'].map((d) => d.data)).toEqual(['mine to shape']);
    expect(photoIds).toEqual([PHOTO2]);
  });

  it('sorts documents and collections, writes the envelope and says when it is incomplete', () => {
    const { json } = buildExport(input({ complete: false, lastSyncAt: null, collections: { z: [doc('b', ME, 1), doc('a', ME, 2)], a: [doc('x', ME, 3)] } }));
    expect(Object.keys(json.collections)).toEqual(['a', 'z']);
    expect(json.collections.z.map((d) => d.id)).toEqual(['a', 'b']);
    expect(json).toMatchObject({
      format: 'otter-half.export', version: 1, complete: false, lastSyncAt: null, exportedBy: { id: ME, name: 'Ada' },
      exportedAt: '2026-12-25T07:00:00.000Z', raft: { pairedAt: '2026-05-03T00:00:00.000Z' }, photos: { included: false },
    });
    expect(json.notes).toHaveLength(3);
    expect(json.notes[0]).toBe('Private documents in this file belong only to Ada.');
  });

  it('does not change what it was given', () => {
    const given = input();
    const before = JSON.stringify(given);
    buildExport(given);
    expect(JSON.stringify(given)).toBe(before);
  });
});

describe('export names and text', () => {
  it('slugs the Raft name', () => {
    expect(raftSlug('Driftwood & Co.')).toBe('driftwood-co');
    expect(raftSlug('  Café Ñandú  ')).toBe('cafe-nandu');
    expect(raftSlug('海の家')).toBe('raft');
    expect(raftSlug('abcdefghijklmnopqrstuvwx yz')).toBe('abcdefghijklmnopqrstuvwx');
    expect(exportFileName('Our Raft', '2026-05-03', 'zip')).toBe('otter-half_our-raft_2026-05-03.zip');
  });

  it('finds blob ids on their own and inside addresses, and nothing else', () => {
    expect([...scanPhotoRefs({ a: [PHOTO, { b: `/api/blobs/${PHOTO2}?x=1` }], c: `${PHOTO}x`, d: 5, e: null })]).toEqual([PHOTO, PHOTO2]);
  });

  it('writes a README of about 120 words that says what the file is', () => {
    const { json } = buildExport(input());
    // the phone's own day: late in the evening, far enough west, that is not the UTC one in `exportedAt`
    const text = exportReadme(json, '2026-12-24');
    expect(text).toContain('"Driftwood"');
    expect(text).toContain('on 2026-12-24.');
    expect(text).not.toContain('2026-12-25');
    const words = text.split(/\s+/).length;
    expect(words).toBeGreaterThan(90);
    expect(words).toBeLessThan(160);
  });
});
