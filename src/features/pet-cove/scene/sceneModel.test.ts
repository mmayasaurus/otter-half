import { describe, expect, it } from 'vitest';
import {
  WEATHER_WEIGHTS, describeScene, hash32, idlePose, kelpHeight, otterSize, sceneHeight, sceneModel, slotState,
  weatherFor, weatherFromRoll,
} from './sceneModel';
import type { SceneInput, SeasonKey } from './sceneModel';

const clock = (ms: number) => `t${ms}`;
const NOW = 1_800_000_000_000;

function input(over: Partial<SceneInput> = {}): SceneInput {
  return {
    me: { id: 'a', name: 'Mossy', where: { state: 'home' } },
    partner: { id: 'b', name: 'Biscuit', where: { state: 'home' } },
    nowMs: NOW, hour: 14, timeOfDay: 'day', tide: 'mid', weather: 'clear', kelp: 0.5, raftState: 'open',
    pocketCount: 0, pearlWaiting: null, clock, ...over,
  };
}

describe('kelpHeight', () => {
  it('matches the spec samples', () => {
    expect(kelpHeight(0)).toBe(0.12);
    expect(kelpHeight(5)).toBe(0.27);
    expect(kelpHeight(30)).toBe(0.48);
    expect(kelpHeight(90)).toBe(0.74);
    expect(kelpHeight(180)).toBe(1);
    expect(kelpHeight(999)).toBe(1);
  });
  it('is monotone and bounded', () => {
    let prev = 0;
    for (let t = 0; t <= 400; t++) {
      const k = kelpHeight(t);
      expect(k).toBeGreaterThanOrEqual(prev);
      expect(k).toBeGreaterThanOrEqual(0.12);
      expect(k).toBeLessThanOrEqual(1);
      prev = k;
    }
    expect(kelpHeight(-5)).toBe(0.12);
    expect(kelpHeight(Number.NaN)).toBe(0.12);
  });
});

describe('scene box', () => {
  it('clamps height and otter size', () => {
    expect(sceneHeight(360)).toBe(331);
    expect(sceneHeight(300)).toBe(320);
    expect(sceneHeight(430)).toBe(396);
    expect(sceneHeight(600)).toBe(400);
    expect(otterSize(360)).toBe(112);
    expect(otterSize(300)).toBe(108);
    expect(otterSize(430)).toBe(132);
  });
});

describe('weather', () => {
  it('weights sum to 1 for every season', () => {
    for (const key of Object.keys(WEATHER_WEIGHTS) as SeasonKey[]) {
      expect(WEATHER_WEIGHTS[key].reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    }
  });
  it('picks by cumulative weight', () => {
    expect(weatherFromRoll(0, 'none', 'day', 'full')).toBe('clear');
    expect(weatherFromRoll(0.64, 'none', 'day', 'full')).toBe('clear');
    expect(weatherFromRoll(0.66, 'none', 'day', 'full')).toBe('mist');
    expect(weatherFromRoll(0.86, 'none', 'day', 'full')).toBe('drizzle');
    expect(weatherFromRoll(0.999, 'none', 'day', 'full')).toBe('drizzle'); // never snow without a season
    expect(weatherFromRoll(0.9, 'stormlight', 'day', 'full')).toBe('snow');
    expect(weatherFromRoll(0.5, 'stormlight', 'day', 'full')).toBe('mist');
    expect(weatherFromRoll(0.9999, 'longlight', 'day', 'full')).toBe('drizzle');
  });
  it('turns a clear new-moon night into glimmer, and nothing else', () => {
    expect(weatherFromRoll(0.1, 'none', 'night', 'new')).toBe('glimmer');
    expect(weatherFromRoll(0.1, 'none', 'night', 'full')).toBe('clear');
    expect(weatherFromRoll(0.1, 'none', 'dusk', 'new')).toBe('clear');
    expect(weatherFromRoll(0.7, 'none', 'night', 'new')).toBe('mist');
  });
  it('ignores the season when seasons are off', () => {
    const roll = () => 0.9;
    expect(weatherFor('2026-01-05', 'raft', 'stormlight', 'day', 'full', true, roll)).toBe('snow');
    expect(weatherFor('2026-01-05', 'raft', 'stormlight', 'day', 'full', false, roll)).toBe('drizzle');
  });
  it('gives the same answer for the same day and Raft, and seeds by both', () => {
    const seeds: string[] = [];
    const roll = (seed: string) => { seeds.push(seed); return 0.3; };
    weatherFor('2026-01-05', 'raft-1', 'welling', 'day', 'full', true, roll);
    expect(seeds).toEqual(['weather:raft-1:2026-01-05']);
    const a = weatherFor('2026-03-09', 'raft-1', 'welling', 'day', 'waxing', true);
    const b = weatherFor('2026-03-09', 'raft-1', 'welling', 'day', 'waxing', true);
    expect(a).toBe(b);
    const seen = new Set<string>();
    for (let d = 1; d <= 28; d++) seen.add(weatherFor(`2026-02-${String(d).padStart(2, '0')}`, 'raft-1', 'stormlight', 'day', 'full', true));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('hash32 and the idle cycle', () => {
  it('is a stable unsigned 32-bit hash', () => {
    expect(hash32('mossy')).toBe(hash32('mossy'));
    expect(hash32('mossy')).not.toBe(hash32('mossx'));
    for (const s of ['', 'a', 'member:42', 'ünï']) {
      const h = hash32(s);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(2 ** 32);
    }
  });
  it('holds a pose for a 20 s bucket and agrees for the same otter and moment', () => {
    const start = Math.floor(NOW / 20_000) * 20_000;
    const a = idlePose('otter-a', start, 'day');
    expect(idlePose('otter-a', start + 19_999, 'day')).toEqual(a);
    expect(idlePose('otter-a', start + 5, 'day')).toEqual(idlePose('otter-a', start + 5, 'day'));
  });
  it('walks through the whole cycle over time', () => {
    const poses = new Set<string>();
    for (let i = 0; i < 200; i++) poses.add(idlePose('otter-a', NOW + i * 20_000, 'day').pose);
    expect([...poses].sort()).toEqual(['float', 'groom', 'juggle', 'paws-up', 'peek']);
    const night = new Set<string>();
    for (let i = 0; i < 200; i++) night.add(idlePose('otter-a', NOW + i * 20_000, 'night').pose);
    expect([...night].sort()).toEqual(['float', 'groom']);
  });
  it('uses a 60 s bucket under reduced motion', () => {
    const start = Math.floor(NOW / 60_000) * 60_000;
    const a = idlePose('otter-a', start, 'day', { reducedMotion: true });
    expect(idlePose('otter-a', start + 59_000, 'day', { reducedMotion: true })).toEqual(a);
  });
  it('picks faces by time of day', () => {
    for (let i = 0; i < 60; i++) {
      const t = NOW + i * 20_000;
      const d = idlePose('x', t, 'day');
      expect(d.face).toBe(d.pose === 'peek' ? 'curious' : d.pose === 'juggle' ? 'cheeky' : 'content');
      expect(idlePose('x', t, 'dusk').face).toBe('calm');
      expect(idlePose('x', t, 'night').face).toBe('sleepy');
      expect(idlePose('x', t, 'dawn').face).toBe('content');
      expect(idlePose('x', t, 'dawn', { dawnFirstHour: true }).face).toBe('sleepy');
    }
  });
});

describe('slotState', () => {
  it('covers every whereabouts for both seats', () => {
    expect(slotState({ state: 'home' }, NOW, 14, true)).toBe('home');
    expect(slotState({ state: 'voyage', until: NOW + 1, label: 'x' }, NOW, 14, true)).toBe('out');
    expect(slotState({ state: 'voyage', until: NOW + 1, label: 'x' }, NOW, 14, false)).toBe('out');
    expect(slotState({ state: 'voyage', until: NOW, label: 'x' }, NOW, 14, true)).toBe('back');
    expect(slotState({ state: 'voyage', until: NOW, label: 'x' }, NOW, 14, false)).toBe('home');
    expect(slotState({ state: 'resting' }, NOW, 14, false)).toBe('resting');
    expect(slotState({ state: 'sheltering' }, NOW, 14, true)).toBe('sheltering');
    expect(slotState({ state: 'asleep' }, NOW, 23, true)).toBe('asleep');
  });
  it('never puts an otter to bed at midday', () => {
    for (let h = 0; h < 24; h++) {
      expect(slotState({ state: 'asleep' }, NOW, h, false)).toBe(h >= 10 && h <= 15 ? 'home' : 'asleep');
    }
  });
  it('shows my waiting return, and never one for the partner', () => {
    expect(slotState({ state: 'home' }, NOW, 14, true, true)).toBe('back');
    expect(slotState({ state: 'home' }, NOW, 14, false, true)).toBe('home');
  });
});

describe('sceneModel', () => {
  it('seats both otters at home', () => {
    const m = sceneModel(input());
    expect(m.me).toMatchObject({ x: 33, y: 60, facing: 'right', draw: 'otter', state: 'home', caption: null });
    expect(m.partner).toMatchObject({ x: 67, y: 60, facing: 'left', draw: 'otter', state: 'home', caption: null });
    expect(m.spare).toBeNull();
    expect(m.plank).toBeNull();
    expect(m.rafted).toBe(false);
    expect(m.me.label).toMatch(/^Mossy, .+\. Open details\.$/);
  });
  it('shifts every slot with the tide', () => {
    expect(sceneModel(input({ tide: 'low' })).me.y).toBe(63);
    expect(sceneModel(input({ tide: 'high' })).partner?.y).toBe(57);
    expect(sceneModel(input({ tide: 'low' })).tideShift).toBe(3);
  });
  it('draws a ring with a caption for a voyage that is out, for either seat', () => {
    const out = { state: 'voyage', until: NOW + 60_000, label: 'the Tall Green' } as const;
    const mine = sceneModel(input({ me: { id: 'a', name: 'Mossy', where: out } }));
    expect(mine.me.draw).toBe('ring');
    expect(mine.me.caption).toEqual({ text: `Out on the Tall Green. Back around t${NOW + 60_000}.`, accent: false });
    const theirs = sceneModel(input({ partner: { id: 'b', name: 'Biscuit', where: out } }));
    expect(theirs.partner?.draw).toBe('ring');
    expect(theirs.partner?.caption?.text).toContain('Out on the Tall Green');
    expect(theirs.partner?.label).toContain('Biscuit is out');
  });
  it('shows my finished voyage as a proud return and the partner\'s as plain home', () => {
    const back = { state: 'voyage', until: NOW - 1, label: 'the Tall Green' } as const;
    const mine = sceneModel(input({ me: { id: 'a', name: 'Mossy', where: back } }));
    expect(mine.me).toMatchObject({ draw: 'otter', pose: 'carry', face: 'proud', state: 'back' });
    expect(mine.me.caption).toEqual({ text: 'Back with something for you', accent: true });
    const theirs = sceneModel(input({ partner: { id: 'b', name: 'Biscuit', where: back } }));
    expect(theirs.partner).toMatchObject({ draw: 'otter', state: 'home', caption: null });
    expect(theirs.description).not.toMatch(/back with/i);
  });
  it('poses resting, asleep and sheltering', () => {
    const rest = sceneModel(input({ me: { id: 'a', name: 'Mossy', where: { state: 'resting' } } }));
    expect(rest.me).toMatchObject({ pose: 'nap-blanket', face: 'sleepy' });
    expect(rest.me.caption?.text).toBe('Resting. Blanket deployed.');
    const asleep = sceneModel(input({ hour: 23, timeOfDay: 'night', partner: { id: 'b', name: 'Biscuit', where: { state: 'asleep' } } }));
    expect(asleep.partner).toMatchObject({ pose: 'sleep-kelp', face: 'sleepy', caption: null });
    const lee = sceneModel(input({ partner: { id: 'b', name: 'Biscuit', where: { state: 'sheltering' } } }));
    expect(lee.partner).toMatchObject({ pose: 'sit', face: 'calm', inLee: true, x: 12, y: 58, scale: 0.85 });
    expect(lee.partner?.caption?.text).toBe('In the lee for a bit.');
  });
  it('keeps two sheltering otters from sitting on each other', () => {
    const both = sceneModel(input({
      me: { id: 'a', name: 'Mossy', where: { state: 'sheltering' } },
      partner: { id: 'b', name: 'Biscuit', where: { state: 'sheltering' } },
    }));
    expect(both.me.x).not.toBe(both.partner?.x);
  });
  it('draws a stale asleep flag at midday as home', () => {
    const m = sceneModel(input({ hour: 12, me: { id: 'a', name: 'Mossy', where: { state: 'asleep' } } }));
    expect(m.me.state).toBe('home');
    expect(m.me.pose).not.toBe('sleep-kelp');
  });
  it('rafts the pair only when the night is rafted and both are asleep', () => {
    const asleep = { state: 'asleep' } as const;
    const both = input({
      hour: 23, timeOfDay: 'night', raftState: 'rafted',
      me: { id: 'a', name: 'Mossy', where: asleep }, partner: { id: 'b', name: 'Biscuit', where: asleep },
    });
    const m = sceneModel(both);
    expect(m.rafted).toBe(true);
    expect(m.pair).toEqual({ x: 50, y: 60 });
    expect(m.description).toContain('Mossy and Biscuit are rafted up');
    expect(sceneModel({ ...both, raftState: 'kelp-solo' }).rafted).toBe(false);
    expect(sceneModel({ ...both, partner: { id: 'b', name: 'Biscuit', where: { state: 'home' } } }).rafted).toBe(false);
    expect(sceneModel({ ...both, partner: null }).rafted).toBe(false);
  });
  it('offers a spare ring when not paired', () => {
    const m = sceneModel(input({ partner: null }));
    expect(m.partner).toBeNull();
    expect(m.spare).toMatchObject({ x: 67, caption: 'Room on the raft for one more.' });
    expect(m.description).toContain('Room on the raft for one more.');
  });
  it('shows the plank and the pocket only when there is something', () => {
    expect(sceneModel(input({ pearlWaiting: 'theirs' })).plank).toEqual({ x: 50, y: 76, waiting: 'theirs' });
    expect(sceneModel(input({ pocketCount: 2 })).pocketBulge).toBe(true);
    expect(sceneModel(input()).pocketBulge).toBe(false);
  });
  it('applies own-phone extras to the right otters', () => {
    const cheer = sceneModel(input({ cheering: true }));
    expect(cheer.me).toMatchObject({ pose: 'cheer', face: 'delighted' });
    expect(cheer.partner?.pose).not.toBe('cheer');
    const wave = sceneModel(input({ waving: true }));
    expect(wave.me.pose).toBe('wave');
    expect(wave.partner?.pose).toBe('wave');
    expect(sceneModel(input({ surfacing: true })).me.pose).toBe('surface');
    // an otter that is not at home keeps its state pose
    const napping = sceneModel(input({ waving: true, partner: { id: 'b', name: 'Biscuit', where: { state: 'resting' } } }));
    expect(napping.partner?.pose).toBe('nap-blanket');
  });
});

describe('describeScene', () => {
  it('reads like the spec example', () => {
    const i = input({
      timeOfDay: 'dusk', tide: 'low', kelp: 0.8, pearlWaiting: 'mine', hour: 19,
      partner: { id: 'b', name: 'Biscuit', where: { state: 'voyage', until: NOW + 5, label: 'a paddle' } },
      clock: () => '7:40',
    });
    const m = sceneModel(i);
    expect(m.description).toMatch(/^Dusk on the Float, low tide, tall kelp\. Mossy .+\. Biscuit is out on a paddle, back around 7:40\. Half a Pearl is on the raft\.$/);
    expect(describeScene(m, i)).toBe(m.description);
  });
  it('mentions weather and never a gap about the partner', () => {
    const d = sceneModel(input({ weather: 'mist', kelp: 0.2 })).description;
    expect(d).toContain('young kelp, misty.');
    expect(d).not.toMatch(/not|hasn't|yet|last seen/i);
  });
});
