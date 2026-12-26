import { describe, expect, it } from 'vitest';
import { kelpCount, kelpStalks, waterlineAt } from './FloatBackdrop';
import { callParts, OTTER_CALLS, pairVoices, voiceSemitones } from './calls';
import { STAGES } from './stages';
import { COATS } from './palette';
import { defaultDraft, docFromDraft, movedOn, provisionalProfile, pronounPatch, readProfile, sameMirror, toMemberLook, validateDraft } from './profile.logic';
import { nextName } from './CreatorPanel';
import { NAMES } from './content';
import { mergeLook } from './Otter';

const P = provisionalProfile('member-1', 1000);

describe('provisional otters', () => {
  it('are the same on both phones and marked as such', () => {
    expect(provisionalProfile('member-1', 1000)).toEqual(P);
    expect(P).toMatchObject({ provisional: true, stage: 'fluff', tideDays: 0, bornAt: 1000, look: { bibSeed: 'member-1', muzzle: 'cream' } });
    expect(new Set(Array.from({ length: 60 }, (_, i) => provisionalProfile(`x${i}`, 0).look.coat)).size).toBeGreaterThan(5);
  });
});

describe('reading a document', () => {
  it('fills gaps and refuses nonsense, and the bib is always the member’s own', () => {
    const p = readProfile({ name: 'Kombu', look: { coat: 'plaid', muzzle: 'silver', bibSeed: 'someone-else', worn: { neck: 'scarf-kelp-frond', knee: 'x' } }, stage: 'whale', tideDays: 31 }, 'member-1', 1000);
    expect(p).toMatchObject({ name: 'Kombu', stage: 'forager', look: { coat: P.look.coat, muzzle: 'silver', bibSeed: 'member-1', worn: { neck: 'scarf-kelp-frond' } }, bornAt: 1000 });
    expect(p.look.worn).not.toHaveProperty('knee');
    expect(p.provisional).toBeUndefined();
    for (const junk of [null, 7, 'x', []]) expect(readProfile(junk, 'member-1', 0).name).toBe(P.name);
  });
});

describe('a stage once reached', () => {
  it('stays, whatever a phone that was behind has written since', () => {
    expect(readProfile({ v: 1, stage: 'paddler', tideDays: 5, stageAt: { fluff: 1, keystone: 2, paddler: 3, whale: 4 } }, 'member-1', 0)).toMatchObject({ stage: 'keystone', stageAt: { fluff: 1, keystone: 2, paddler: 3 } });
  });
});

describe('drafts', () => {
  it('validate kindly', () => {
    const d = defaultDraft('member-1');
    expect(validateDraft(d)).toEqual({ ok: true });
    expect(validateDraft({ ...d, name: '  ' })).toMatchObject({ ok: false, field: 'name' });
    expect(validateDraft({ ...d, name: 'x'.repeat(17) })).toMatchObject({ ok: false, message: expect.stringContaining('Sixteen') });
    expect(validateDraft({ ...d, pronouns: { subject: '', object: 'a', possessive: 'b' } })).toMatchObject({ ok: false, field: 'pronouns' });
  });
  it('become a whole document, with the leaning worth ten', () => {
    const doc = docFromDraft({ ...defaultDraft('member-1'), name: ' Kombu ', leaning: 'wonder' }, P, 5000);
    expect(doc).toMatchObject({ v: 1, memberId: 'member-1', name: 'Kombu', leaning: 'wonder', bornAt: 5000, stage: 'fluff', stageAt: { fluff: 5000 } });
    expect(doc.traits.wonder).toBe(P.traits.wonder + 10);
    expect(doc).not.toHaveProperty('provisional');
  });
  it('never cost an existing otter its growth, clothes or birthday', () => {
    const grown = readProfile({ ...docFromDraft(defaultDraft('member-1'), P, 5000), stage: 'keystone', tideDays: 95, look: { ...P.look, worn: { head: 'hat-limpet' } } }, 'member-1', 1000);
    const again = docFromDraft({ ...defaultDraft('member-1'), look: { ...grown.look, coat: 'midnight' } }, grown, 9000);
    expect(again).toMatchObject({ stage: 'keystone', tideDays: 95, bornAt: 5000, look: { coat: 'midnight', worn: { head: 'hat-limpet' } } });
  });
  it('suggest names in order', () => {
    expect(nextName(NAMES[3]!)).toBe(NAMES[4]);
    expect(nextName(NAMES[47]!)).toBe(NAMES[0]);
    expect(nextName('My own', 10)).toBe(NAMES[10]);
  });
});

describe('patches', () => {
  it('clear old optional pronoun fields', () => {
    expect(pronounPatch({ subject: 'xe', object: 'xem', possessive: 'xyr' })).toEqual({ subject: 'xe', object: 'xem', possessive: 'xyr', possessivePronoun: null, reflexive: null, plural: false, nameOnly: null });
  });
  it('forget yesterday’s movement', () => {
    const doc = { traitDay: { day: '2026-12-24', moved: { pluck: 6 }, fromPartner: 20 } };
    expect(movedOn(doc, '2026-12-25')).toEqual({ moved: {}, fromPartner: 0 });
    expect(movedOn(doc, '2026-12-24')).toEqual({ moved: { pluck: 6 }, fromPartner: 20 });
  });
  it('merge try-ons over the saved look', () => {
    const base = { ...P.look, worn: { head: 'hat-limpet', neck: 'scarf-kelp-frond' } };
    expect(mergeLook(base, { head: null, face: 'specs' }, { coat: 'storm' })).toMatchObject({ coat: 'storm', bibSeed: 'member-1', worn: { neck: 'scarf-kelp-frond', face: 'specs' } });
    expect(mergeLook(base, undefined, undefined)).toBe(base);
  });
});

describe('the identity mirror', () => {
  it('maps the look the shell understands', () => {
    const look = toMemberLook({ ...P, stage: 'paddler', look: { ...P.look, coat: 'ember', eyes: 'bright', worn: { head: 'h', face: 'f', held: 'l' } } });
    expect(look).toEqual({ fur: COATS.ember.base, belly: COATS.ember.belly, eyes: 'sparkle', hat: 'h', accessory: 'f', held: 'l', coat: 'ember', muzzle: 'cream', whiskers: 'short', cheeks: 'none', stage: 'paddler', kit: 1 });
    expect(toMemberLook({ ...P, look: { ...P.look, worn: { neck: 'n', face: 'f' } } }).accessory).toBe('n');
  });
  it('notices a hat that was taken off', () => {
    const bare = toMemberLook(P);
    expect(sameMirror({ ...bare }, bare)).toBe(true);
    expect(sameMirror({ ...bare, hat: 'old' }, bare)).toBe(false);
    expect(sameMirror(undefined, bare)).toBe(false);
  });
});

describe('calls', () => {
  it('give each otter its own voice, and a Fluff a squeakier one', () => {
    for (let i = 0; i < 40; i++) {
      const v = voiceSemitones(`m${i}`);
      expect(Math.abs(v)).toBeLessThanOrEqual(2);
      expect(voiceSemitones(`m${i}`, 'fluff')).toBe(v + 3);
      expect(voiceSemitones(`m${i}`, 'paddler')).toBe(v + 1);
    }
  });
  it('never give the two of you the same one', () => {
    for (let i = 0; i < 300; i++) for (const s of STAGES) {
      const pair = [{ id: `a${i}`, stage: 'raftmate' as const }, { id: `b${i * 7}`, stage: s.id }];
      const [x, y] = pairVoices(pair) as [number, number];
      expect(x).not.toBe(y);
      expect(x).toBe(voiceSemitones(`a${i}`));
      expect(y).toBeGreaterThanOrEqual(-2);
      expect(y).toBeLessThanOrEqual(5);
    }
    expect(pairVoices([{ id: 'alone', stage: 'fluff' }])).toEqual([voiceSemitones('alone', 'fluff')]);
  });
  it('are ten, fit their stated length, and shift as a whole', () => {
    expect(OTTER_CALLS).toHaveLength(10);
    for (const c of OTTER_CALLS) {
      for (const t of callParts(c.id)) expect(t.at + t.seconds).toBeLessThanOrEqual(c.seconds + 1e-9);
      expect(callParts(c.id, 2)[0]!.hz).toBeCloseTo(callParts(c.id)[0]!.hz * 2);
    }
  });
});

describe('the backdrop', () => {
  it('grows kelp with the forest and moves the waterline with the tide', () => {
    expect([0, 0.5, 1, 7, -1].map(kelpCount)).toEqual([3, 6, 9, 9, 3]);
    expect([waterlineAt('low'), waterlineAt(), waterlineAt('high')]).toEqual([0.5, 0.46, 0.42]);
    const low = kelpStalks(0, 400, 160);
    const high = kelpStalks(1, 400, 160);
    expect(kelpStalks(1, 400, 160)).toEqual(high);
    for (const s of [...low, ...high]) { expect(s.height).toBeLessThanOrEqual(160); expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(400); }
    expect(low.every((s) => s.canopy === 0)).toBe(true);
    expect(high.every((s) => s.canopy !== 0)).toBe(true);
    expect(kelpStalks(Number.NaN, 400, 160)).toHaveLength(3);
  });
});
