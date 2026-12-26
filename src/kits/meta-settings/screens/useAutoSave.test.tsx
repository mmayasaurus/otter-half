// @vitest-environment happy-dom
// A field that saves by itself never throws away what was typed, and says so when saving fails.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAutoSave, type AutoSave } from './useAutoSave';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let field: AutoSave;
let refuse = false;
const wrote: string[] = [];

function Probe({ value }: { value: string }): null {
  field = useAutoSave(value, 20, async (name) => {
    wrote.push(name);
    if (refuse) throw new Error('no answer');
  });
  return null;
}
const show = (value: string) => act(async () => root.render(<Probe value={value} />));
const type = (text: string) => act(async () => field.setDraft(text));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(async () => {
  vi.useFakeTimers();
  refuse = false;
  wrote.length = 0;
  root = createRoot(document.createElement('div'));
  await show('Ada');
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
});

it('saves once the typing pauses', async () => {
  await type('Ada L');
  await wait(300);
  expect(wrote).toEqual([]);
  await wait(400);
  expect(wrote).toEqual(['Ada L']);
  expect(field.state).toBe('saved');
});

it('keeps a refused name in the field, does not hammer the server, and sends it again when asked', async () => {
  refuse = true;
  await type('Ada L');
  await wait(700);
  expect([field.state, field.draft]).toEqual(['failed', 'Ada L']);
  await wait(10_000);
  await show('Ada B'); // the other phone changes it meanwhile
  expect([field.state, field.draft, wrote.length]).toEqual(['failed', 'Ada L', 1]);
  refuse = false;
  await act(async () => field.flush());
  expect(wrote).toEqual(['Ada L', 'Ada L']);
  expect(field.state).toBe('saved');
});

it('drops the note when the old name is typed back', async () => {
  refuse = true;
  await type('Ada L');
  await wait(700);
  await type('Ada');
  await wait(700);
  expect([field.state, wrote.length]).toEqual(['idle', 1]);
});
