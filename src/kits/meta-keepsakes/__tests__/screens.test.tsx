// @vitest-environment happy-dom
// Every page of the Logbook, drawn from the demo Raft that played twenty weeks through the real engine.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { go } from '@/core/nav';
import { LogbookContext } from '../context';
import { seed, type Demo } from '../dev/seed';
import Logbook from '../screens/Logbook';
import { LoadingPage } from '../screens/bits';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// happy-dom rejects cancelled web animations; without them the library moves things by itself.
Reflect.deleteProperty(Element.prototype, 'animate');

let full: Demo;
let empty: Demo;
let solo: Demo;
beforeAll(async () => {
  [full, empty, solo] = [await seed('full'), await seed('empty'), await seed('solo')];
}, 60_000);

let root: Root;
let box: HTMLElement;
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, 'error');
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
  expect(errors.mock.calls.map((c: unknown[]) => String(c[0]))).toEqual([]);
  errors.mockRestore();
});
async function open(demo: Demo, path: string): Promise<string> {
  await act(async () => {
    go(path, { replace: true });
    root.render(<LogbookContext.Provider value={demo.me.book}><Logbook /></LogbookContext.Provider>);
  });
  return box.textContent ?? '';
}
const button = (label: RegExp): HTMLButtonElement =>
  [...box.querySelectorAll('button')].find((b) => label.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))!;
const press = (label: RegExp) => act(async () => { button(label).click(); });

describe('the pages', () => {
  it.each([
    ['/logbook', ['The Good Ship Snack', 'On the cover', 'Latest pages', 'Keystones', 'Collections', 'Keepsakes', 'Numbers']],
    ['/logbook/keystones', ['stones on the cairn', 'Nearly there', 'Paw in Paw']],
    ['/logbook/keystones/word-dive.deep-divers', ['Dives the two of you', 'Sandstone', 'Sea-glass', 'Moonstone', 'Take me there']],
    ['/logbook/keystones/meta-keepsakes.little-hellos', ['sends a hello', 'answers it', 'each way']],
    ['/logbook/sets', ['Window Box', 'Torn Maps', 'Tideline Twins']],
    ['/logbook/sets/pet-garden.window-box', ['On the shelf', 'a lamp for the sill']],
    ['/logbook/sets/word-dive.torn-maps', ['Torn Maps', 'The album']],
    ['/logbook/cards', ['Tide Report, week 9', 'Tucked away']],
    ['/logbook/cards/rpg.chapter.c1', ['The Lighthouse That Blinked First', 'Pin to the cover', 'Open the original']],
    ['/logbook/numbers', ['Our numbers', 'Head to head', 'played']],
  ])('%s', async (path, words) => {
    const text = await open(full, path);
    for (const word of words) expect(text).toContain(word);
  });
  it.each(['/logbook/what', '/logbook/keystones/nobody.knows', '/logbook/sets/nobody.knows', '/logbook/cards/nobody', '/logbook/cards/a/b', '/logbook/numbers/1'])(
    'answers %s kindly', async (path) => {
      expect(await open(full, path)).toContain("That page isn't in the Logbook");
    },
  );
  it('a surprise stays a secret, even by its address', async () => {
    expect(await open(empty, '/logbook/keystones/meta-keepsakes.same-wave')).toContain('The Logbook');
    expect(await open(solo, '/logbook/keystones/meta-keepsakes.same-wave')).toContain("isn't in the Logbook");
    expect(await open(solo, '/logbook/keystones')).not.toContain('Same Wave');
  });
  it('shows the cover while a chapter is still closed', async () => {
    const text = await open(empty, '/logbook/keystones');
    expect(text).toContain('The first pages write themselves');
    expect(text).not.toContain('Collections');
  });
  it('tells a solo member what takes two, without waiting for anybody', async () => {
    expect(await open(solo, '/logbook/keystones')).toContain('This one takes two');
  });
  it('gives every button a name', async () => {
    for (const path of ['/logbook', '/logbook/keystones', '/logbook/sets', '/logbook/cards', '/logbook/numbers']) {
      await open(full, path);
      for (const b of box.querySelectorAll('button')) expect((b.getAttribute('aria-label') ?? b.textContent ?? '').trim()).not.toBe('');
    }
  });
  it('has a quiet loading page', async () => {
    await act(async () => root.render(<LoadingPage title="The Logbook" />));
    expect(box.textContent).toContain('The Logbook');
  });
});

describe('what the buttons do', () => {
  it('joins a pair from the tide pool', async () => {
    const { me } = full;
    const id = 'meta-keepsakes.tideline-twins';
    const before = me.book.core.world()!.read('meta.pairs-joined').r;
    await act(async () => {
      for (let i = 0; i < 12; i++) {
        await me.book.keepsakes.collect(id);
        await full.partner!.book.keepsakes.collect(id);
      }
    });
    for (const def of me.book.core.registry.sets()) {
      await open(full, `/logbook/sets/${def.id}`);
      if (!button(/^Join: /)) continue;
      await press(/^Join: /);
      expect(me.book.core.world()!.read('meta.pairs-joined').r).toBe(before + 1);
      return;
    }
    throw new Error('no pair was ready to join');
  });
  it('asks which page to take off when the cover is full', async () => {
    await open(full, '/logbook/cards/tide-report.w13');
    await act(async () => { box.querySelector<HTMLElement>('[role=switch]')!.click(); });
    expect(document.body.textContent).toContain('The cover is full');
  });
  it('switches between our stones and mine', async () => {
    await open(full, '/logbook/keystones');
    await act(async () => {
      const mine = [...box.querySelectorAll<HTMLElement>('[role=radio],[role=tab],button')].find((e) => e.textContent?.trim() === 'Mine')!;
      mine.click();
    });
    expect(box.textContent).toContain('Only you');
  });
});
