import { describe, expect, it } from 'vitest';
import { slotCentre } from '../OtterPair';
import { COATS, COAT_ORDER, BACKDROP, ART, contrast, furColors, mix } from '../palette';
import { STAGES, STAGE_SHAPE } from '../stages';
import type { OtterFace, OtterPose, WearSlot } from '../types';
import { WEARABLES, WEAR_SLOTS, visibleWear } from '../wearables';
import { FACES, FACE_IDS } from './faces';
import { FACE_SAFE, SLOT_ANCHOR, heldPlacement, limbRotation, pawCentre, poseHiddenSlots, rotate, toHeadSpace } from './geometry';
import type { Box } from './geometry';
import { rhythmFor } from './life';
import { CORE_POSES, LATER_POSES, POSES, POSE_IDS, resolvePose } from './poses';

describe('poses', () => {
  it('are twelve drawn and eight waiting, each with a core fallback', () => {
    expect([CORE_POSES.length, LATER_POSES.length, POSE_IDS.length]).toEqual([12, 8, 20]);
    for (const id of POSE_IDS) {
      const p = POSES[id];
      expect(p.id).toBe(id);
      expect(p.describe.length).toBeGreaterThan(4);
      expect(FACE_IDS).toContain(p.face);
      if (!p.core) expect(POSES[p.fallback!].core).toBe(true);
    }
  });
  it('resolve anything to something drawable', () => {
    for (const s of STAGES) for (const pose of POSE_IDS) for (const face of FACE_IDS) {
      const r = resolvePose(pose, face, s.id);
      expect(r.def.core).toBe(true);
      if (r.def.eyesClosed) expect(['calm', 'sleepy', 'tender']).toContain(r.face);
    }
    expect(resolvePose('moonwalk' as OtterPose, 'grumpy' as OtterFace, 'forager')).toMatchObject({ asked: 'float', face: 'content' });
    expect(resolvePose('dive', undefined, 'fluff')).toMatchObject({ def: { id: 'float' }, face: 'curious' });
    expect(resolvePose('hold-left', undefined, 'forager', 'left').def.id).toBe('hold-right');
  });
});

describe('faces', () => {
  it('cannot look unhappy', () => {
    expect(FACE_IDS).toHaveLength(10);
    for (const id of FACE_IDS) {
      const f = FACES[id];
      expect(f.mouth.curve).toBeGreaterThanOrEqual(0);
      expect(f.mouth.cornerUp ?? 0).toBeGreaterThanOrEqual(0);
      for (const b of [f.brows?.l, f.brows?.r]) if (b) {
        expect(b.raise).toBeGreaterThanOrEqual(0);
        expect(Math.abs(b.tilt)).toBeLessThanOrEqual(8);
      }
      // A worried brow lifts both inner ends; a cross one lowers both.
      const tilts = [f.brows?.l?.tilt ?? 0, f.brows?.r?.tilt ?? 0];
      expect(tilts[0]! > 0 && tilts[1]! > 0).toBe(false);
      expect(tilts[0]! < 0 && tilts[1]! < 0).toBe(false);
    }
  });
});

describe('wearables', () => {
  const items = Object.values(WEARABLES);
  it('are two to a slot and the two welcome gifts, with honest rows', () => {
    expect(items).toHaveLength(18);
    const gifts = ['bow-kelp-ribbon', 'charm-raft-key'];
    for (const slot of WEAR_SLOTS) expect(items.filter((w) => w.slot === slot && !gifts.includes(w.id))).toHaveLength(2);
    expect(gifts.map((id) => WEARABLES[id]?.slot)).toEqual(['head', 'neck']);
    for (const w of items) if (w.slot === 'neck') expect(w.bbox[3], w.id).toBeLessThanOrEqual(14);
    for (const [id, w] of Object.entries(WEARABLES)) {
      expect(w.id).toBe(id);
      expect(w.hides ?? []).not.toContain('face');
      if (w.slot === 'face') expect(w.seeThrough).toBe(true);
      for (const pose of CORE_POSES) for (const s of STAGES) expect(w.render({ pose, stage: s.id })).toBeTruthy();
    }
  });
  it('never cover the face, in any core pose', () => {
    // Points all over the painted box, so a turned item is tested as it lies and not by its bounding box.
    const spread = (b: Box): [number, number][] => Array.from({ length: 121 }, (_, i) => [b.x + (b.w * (i % 11)) / 10, b.y + (b.h * Math.floor(i / 11)) / 10]);
    const inFace = ([x, y]: [number, number]): boolean => ((x - FACE_SAFE.x) / FACE_SAFE.w - 0.5) ** 2 + ((y - FACE_SAFE.y) / FACE_SAFE.h - 0.5) ** 2 < 0.25;
    const covered: string[] = [];
    for (const w of items) {
      if (w.slot === 'face' || w.slot === 'back') continue; // see-through by rule, and painted behind the head
      const [x, y, bw, bh] = w.bbox;
      const box: Box = { x, y, w: bw, h: bh };
      for (const id of CORE_POSES) {
        const pose = POSES[id];
        if (poseHiddenSlots(pose).includes(w.slot)) continue;
        const toHead = (pts: [number, number][]): [number, number][] => pts.map((p) => toHeadSpace(p, pose));
        let pts: [number, number][] = [];
        if (w.slot === 'head') pts = spread(box).map((p) => [p[0] + SLOT_ANCHOR.head[0], p[1] + SLOT_ANCHOR.head[1]]);
        else if (w.slot === 'paws') {
          for (const side of ['L', 'R'] as const) {
            // Arms drawn under the head cannot cover it.
            if (pose.hide?.includes('arms') || !(pose.armsOver === 'both' || pose.armsOver === side)) continue;
            const lift = side === 'L' ? pose.armL : pose.armR;
            const paw = pawCentre(side, lift, pose.armScale);
            pts.push(...toHead(spread(box).map((p) => {
              const r = rotate(p, [0, 0], limbRotation(side, lift));
              const k = pose.armScale ?? 1;
              return [paw[0] + r[0] * k, paw[1] + r[1] * k];
            })));
          }
        } else if (w.slot === 'held') {
          const at = heldPlacement(pose).at;
          if (at === 'hidden' || (at !== 'belly' && !(pose.armsOver === 'both' || pose.armsOver === at))) continue;
          const c: [number, number] = at === 'belly' ? [120, 150] : pawCentre(at, at === 'L' ? pose.armL : pose.armR, pose.armScale);
          pts = toHead(spread(box).map((p) => [p[0] + c[0], p[1] + c[1]]));
        } // neck, body and tail items are painted before the head, so the head always covers them
        if (pts.some(inFace)) covered.push(`${w.id} in ${id}`);
      }
    }
    expect(covered).toEqual([]);
  });
  it('hide each other only while worn', () => {
    const worn = { head: 'hat-limpet', body: 'cape-reed-rain' } as Partial<Record<WearSlot, string>>;
    expect(visibleWear(worn, []).head).toBeUndefined();
    expect(visibleWear({ head: 'hat-limpet' }, []).head?.id).toBe('hat-limpet');
    expect(visibleWear({ head: 'not-a-hat', neck: 'hat-limpet' }, [])).toEqual({});
  });
});

describe('colour', () => {
  it('keeps every outline or rim at 3:1 on every water', () => {
    for (const coat of COAT_ORDER) for (const [time, b] of Object.entries(BACKDROP)) for (const water of b.water) {
      const dark = time === 'dusk' || time === 'night';
      const outline = contrast(furColors({ coat, muzzle: 'cream' }, 'raftmate').outline, water);
      const rim = contrast(mix(water, ART.rim, 0.5), water);
      expect(Math.max(outline, dark ? Math.max(rim, contrast(mix(water, ART.rim, 0.5), furColors({ coat, muzzle: 'cream' }, 'raftmate').outline)) : 0), `${coat} at ${time}`).toBeGreaterThanOrEqual(3);
    }
    expect(Object.keys(COATS)).toEqual([...COAT_ORDER]);
  });
});

describe('pair geometry', () => {
  it('brings two paws together whatever the stages', () => {
    for (const a of STAGES) for (const b of STAGES) {
      const l = slotCentre('raft-up', 0, a.id);
      const r = slotCentre('raft-up', 1, b.id);
      const paw = (side: 'L' | 'R', pose: 'hold-left' | 'hold-right', at: [number, number], scale: number): [number, number] => {
        const p = rotate(pawCentre(side, 90), [120, 150], POSES[pose].root?.r ?? 0);
        return [at[0] + (p[0] - 120) * 0.625 * scale, at[1] + (p[1] - 150) * 0.625 * scale];
      };
      const left = paw('R', 'hold-right', l, STAGE_SHAPE[a.id].scale);
      const right = paw('L', 'hold-left', r, STAGE_SHAPE[b.id].scale);
      expect(left[0] - right[0]).toBeCloseTo(6);
      expect(left[1]).toBeCloseTo(right[1]);
    }
  });
});

describe('idle life', () => {
  it('is seeded per otter and in the promised ranges', () => {
    for (let i = 0; i < 60; i++) {
      const r = rhythmFor(`m${i}`);
      expect(rhythmFor(`m${i}`)).toEqual(r);
      expect(r.blink).toBeGreaterThanOrEqual(3); expect(r.blink).toBeLessThanOrEqual(7);
      expect(r.twitch).toBeGreaterThanOrEqual(5); expect(r.twitch).toBeLessThanOrEqual(11);
      expect(r.flick).toBeGreaterThanOrEqual(8); expect(r.flick).toBeLessThanOrEqual(15);
    }
    expect(rhythmFor('m1').blink).not.toBe(rhythmFor('m2').blink);
  });
});
