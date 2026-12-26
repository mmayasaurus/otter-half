import { describe, expect, it } from 'vitest';
import {
  FIRST_PADDLE_STORIES, NEIGHBOUR_WELCOME_NOTES, OTTER_NAMES, SCENE_CAPTIONS, TINY_THINGS, neighbourNote,
  pickCaption, storyBeats, storyIdFor, suggestName, tinyThing,
} from './content';
import { BANNED_WORDS, S, countdownText, withArticle } from './strings';

function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (typeof value === 'function') {
    const fn = value as (...args: unknown[]) => unknown;
    allStrings(fn('Mossy', 'Biscuit', 'thing'), out);
    allStrings(fn(3, 'Paddler'), out);
  } else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}

describe('content quantities', () => {
  it('has 24 short, distinct otter names', () => {
    expect(OTTER_NAMES).toHaveLength(24);
    expect(new Set(OTTER_NAMES).size).toBe(24);
    for (const n of OTTER_NAMES) expect(n).toMatch(/^[A-Z][a-z]{2,8}$/);
  });
  it('suggests a stable name and cycles through all of them on shuffle', () => {
    expect(suggestName('m1')).toBe(suggestName('m1'));
    const seen = new Set<string>();
    for (let i = 0; i < 24; i++) seen.add(suggestName('m1', i));
    expect(seen.size).toBe(24);
  });
  it('has exactly the four tiny things with the right care kinds', () => {
    expect(TINY_THINGS.map((t) => [t.id, t.kind, t.run, t.seconds])).toEqual([
      ['breaths', 'breath', 'pacer', 30], ['sip', 'goal', 'tap', 0], ['shoulders', 'release', 'ring', 10], ['notice', 'grounding', 'tap', 0],
    ]);
    expect(tinyThing('notice').title).toBe('One nice thing in sight');
  });
  it('has 40 distinct scene captions', () => {
    expect(SCENE_CAPTIONS).toHaveLength(40);
    expect(new Set(SCENE_CAPTIONS.map((c) => c.text)).size).toBe(40);
  });
  it('has 6 stories of 3 beats, each at most 110 characters, the last with {find}', () => {
    expect(FIRST_PADDLE_STORIES).toHaveLength(6);
    for (const story of FIRST_PADDLE_STORIES) {
      expect(story).toHaveLength(3);
      for (const beat of story) expect(beat.length).toBeLessThanOrEqual(110);
      expect(story[0]).toContain('{name}');
      expect(story[2]).toContain('{find}');
      expect(story[0] + story[1]).not.toContain('{find}');
      // no be-verb straight after {they}, and {they} never starts a sentence
      for (const beat of story) {
        expect(beat).not.toMatch(/\{they\} (is|are|was|were)\b/);
        expect(beat).not.toMatch(/(^|[.!?] )\{they\}/);
      }
    }
  });
  it('has 4 signed neighbour notes within the note limit', () => {
    expect(NEIGHBOUR_WELCOME_NOTES).toHaveLength(4);
    for (const n of NEIGHBOUR_WELCOME_NOTES) {
      expect(n.length).toBeLessThanOrEqual(140);
      expect(n).toMatch(/ — [A-Z]/);
    }
    expect(NEIGHBOUR_WELCOME_NOTES).toContain(neighbourNote('raft-1'));
    expect(neighbourNote('raft-1')).toBe(neighbourNote('raft-1'));
  });
});

describe('pickCaption', () => {
  it('knows a line for a very particular moment', () => {
    expect(pickCaption({ timeOfDay: 'night', weather: 'snow', tide: 'mid' }, '2026-01-01', 22)).toBe('Snow at night. The Float is the only dark thing in a pale world.');
    expect(pickCaption({ timeOfDay: 'dawn', weather: 'clear', tide: 'low' }, '2026-01-01', 6)).toBe('Dawn and a low tide. The rock pools get the sunrise first.');
  });
  it('never returns a line whose keys do not match', () => {
    for (const timeOfDay of ['dawn', 'day', 'dusk', 'night'] as const) {
      for (const weather of ['clear', 'mist', 'drizzle', 'snow', 'glimmer'] as const) {
        for (const tide of ['low', 'mid', 'high'] as const) {
          for (let hour = 0; hour < 24; hour += 5) {
            const text = pickCaption({ timeOfDay, weather, tide }, '2026-06-01', hour);
            const line = SCENE_CAPTIONS.find((c) => c.text === text);
            expect(line).toBeDefined();
            if (line?.timeOfDay) expect(line.timeOfDay).toBe(timeOfDay);
            if (line?.weather) expect(line.weather).toBe(weather);
            if (line?.tide) expect(line.tide).toBe(tide);
          }
        }
      }
    }
  });
  it('says nothing the sky or the clock would contradict', () => {
    const seen = new Set<string>();
    const hours = { dawn: [5, 6, 7], day: [8, 9, 10, 11, 12, 13, 14, 15, 16], dusk: [17, 18, 19], night: [20, 21, 22, 23, 0, 1, 2, 3, 4] } as const;
    for (const timeOfDay of ['dawn', 'day', 'dusk', 'night'] as const) {
      for (const weather of ['clear', 'mist', 'drizzle', 'snow', ...(timeOfDay === 'night' ? ['glimmer' as const] : [])] as const) {
        for (const tide of ['low', 'mid', 'high'] as const) {
          for (const hour of hours[timeOfDay]) {
            const said = new Set(Array.from({ length: 80 }, (_, d) => pickCaption({ timeOfDay, weather, tide }, `day-${d}`, hour)));
            for (const text of said) {
              seen.add(text);
              if (/midday/i.test(text)) expect(Math.abs(hour - 12)).toBeLessThanOrEqual(1);
              if (/afternoon/i.test(text)) expect(hour).toBeGreaterThanOrEqual(12);
              if (/^late/i.test(text)) expect(hour >= 22 || hour <= 4).toBe(true);
              if (/new day/i.test(text)) expect(hour).toBeLessThan(12);
              if (/full sun|sunrise|moon path|stars are out|gold and sideways/i.test(text)) expect(['mist', 'drizzle', 'snow']).not.toContain(weather);
            }
          }
        }
      }
    }
    expect(SCENE_CAPTIONS.map((c) => c.text).filter((t) => !seen.has(t))).toEqual([]); // every line has its hour
  });
  it('mostly picks a line written for exactly this moment', () => {
    let close = 0;
    for (let d = 0; d < 200; d++) if (/^Rain in the dark/.test(pickCaption({ timeOfDay: 'night', weather: 'drizzle', tide: 'mid' }, `d${d}`, 21))) close++;
    expect(close).toBeGreaterThan(80);
  });
  it('holds for the hour and varies across hours and days', () => {
    const now = { timeOfDay: 'day', weather: 'clear', tide: 'mid' } as const;
    expect(pickCaption(now, '2026-06-01', 13)).toBe(pickCaption(now, '2026-06-01', 13));
    const seen = new Set<string>();
    for (let d = 1; d < 10; d++) for (let h = 8; h < 17; h++) seen.add(pickCaption(now, `2026-06-0${d}`, h));
    expect(seen.size).toBeGreaterThan(2);
  });
  it('falls back to the general line', () => {
    expect(pickCaption({ timeOfDay: 'day', weather: 'clear', tide: 'mid' }, 'd', 1, [{ text: 'only' }])).toBe('only');
    expect(pickCaption({ timeOfDay: 'day', weather: 'clear', tide: 'mid' }, 'd', 1, [])).toBe('');
  });
});

describe('stories and small formatters', () => {
  it('fills {find} and leaves the otter tokens for pronounFill', () => {
    const beats = storyBeats(0, 'an Echo Shell');
    expect(beats[2]).toContain('an Echo Shell');
    expect(beats[2]).not.toContain('{find}');
    expect(beats[0]).toContain('{name}');
    expect(storyBeats(6, 'x')).toEqual(storyBeats(0, 'x'));
    expect(storyIdFor('member')).toBeGreaterThanOrEqual(0);
    expect(storyIdFor('member')).toBeLessThan(6);
  });
  it('adds the right article', () => {
    expect(withArticle('Smooth Pebble')).toBe('a Smooth Pebble');
    expect(withArticle('Echo Shell')).toBe('an Echo Shell');
    expect(withArticle('The Long Feather')).toBe('the Long Feather');
    expect(withArticle('Half a Clamshell')).toBe('half a Clamshell');
  });
  it('words a countdown', () => {
    expect(countdownText(30_000)).toBe('in a minute');
    expect(countdownText(5 * 60_000)).toBe('in 5 min');
    expect(countdownText(60 * 60_000)).toBe('in 1 h');
    expect(countdownText(130 * 60_000)).toBe('in 2 h 10 min');
    expect(countdownText(-5)).toBe('in a minute');
  });
});

describe('tone', () => {
  it('uses none of the banned words anywhere in copy or content', () => {
    const text = [
      ...allStrings(S), ...OTTER_NAMES, ...SCENE_CAPTIONS.map((c) => c.text), ...FIRST_PADDLE_STORIES.flat(),
      ...NEIGHBOUR_WELCOME_NOTES, ...TINY_THINGS.flatMap((t) => [t.title, t.instruction, t.note ?? '']),
    ];
    expect(text.length).toBeGreaterThan(200);
    for (const line of text) {
      for (const word of BANNED_WORDS) {
        expect(line.toLowerCase(), `"${line}" contains "${word}"`).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    }
  });
  it('keeps final copy exactly as specified for the lines that matter most', () => {
    expect(S.capResting).toBe('Resting. Blanket deployed.');
    expect(S.plankTheirs).toBe('Half a Pearl is waiting on the raft. Any small thing today completes it.');
    expect(S.tuckedIn).toBe('All tucked in. See you on the morning tide.');
    expect(S.mornAnchored('Biscuit', 'Mossy')).toBe('You were anchored. Biscuit tied a line to Mossy last night, so nobody drifted.');
    expect(S.brSafety).toBe('Stop any time. Breathe normally if you feel dizzy.');
    expect(S.pearlModeTitle('ask-first')).toBe('Pearl spending is now: Ask first');
  });
});
