// Two phones, one Cove: the Pearl from two halves, sharing levels, the Today list with undo, and Raft Up.
// The kit has no route of its own, so both phones open its demo page.
export const route = '/src/kits/pet-cove-kit/dev/demo.html?view=live';
export const timeout = 420; // seconds

export default async function play({ a, b, shot, step, expect, log }) {
  const fact = (page, name) => page.getByTestId(name);
  const press = (page, name) => page.getByRole('button', { name, exact: true }).first().click();
  const slow = { timeout: 30_000 };

  /** The purse once nothing has come in for three seconds: rewards are paid in the background. */
  const settledPurse = async (page) => {
    for (let last = null; ;) {
      const text = await fact(page, 'purse').textContent();
      if (text === last) return text;
      last = text;
      await page.waitForTimeout(3000);
    }
  };

  /** Really on screen: opaque and inside the viewport, not only in the document. */
  const seeToast = async (page, text) => {
    const toast = page.getByRole('status', { name: 'Care logged' });
    await expect(toast).toContainText(text, slow);
    await expect.poll(() => toast.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return Number(getComputedStyle(el).opacity) > 0.95 && r.top > 0 && r.bottom < innerHeight && r.height > 40;
    }), slow).toBe(true);
  };

  await step('both phones open the Cove', async () => {
    for (const page of [a, b]) await expect(fact(page, 'half')).toHaveText('none', slow);
  });

  await step('one care sets half a Pearl, and the other phone sees it', async () => {
    await press(a, 'Log breath');
    await expect(fact(a, 'last')).toContainText('set', slow);
    await seeToast(a, /half|Pearl/i);
    await shot('toast');
    await expect(fact(a, 'half')).toHaveText('mine', slow);
    await expect(fact(b, 'half')).toHaveText('theirs', slow);
    await shot('half');
  });

  await step('a private entry never reaches the partner', async () => {
    await expect(fact(a, 'range')).toHaveText('Demo breath');
    await expect(fact(b, 'range')).toHaveText('nothing');
    await expect(fact(b, 'glints')).toHaveText('0');
  });

  await step('the second half makes exactly one Pearl', async () => {
    await press(b, 'Log gratitude');
    await expect(fact(b, 'last')).toContainText('completed', slow);
    await seeToast(b, 'Pearl');
    await shot('pearl');
    await expect(fact(b, 'last')).toContainText('1 Pearls');
    for (const page of [a, b]) {
      await expect(fact(page, 'half')).toHaveText('none', slow);
      await expect(fact(page, 'pearls')).toHaveText('1', slow);
    }
  });

  await step('shown, wordless and hidden again', async () => {
    await press(a, 'Log shown');
    await expect(fact(b, 'range')).toContainText('Demo reflection', slow);
    await press(a, 'Log sky');
    await expect(fact(b, 'glints')).toHaveText('1', slow);
    await press(a, 'Hide shown');
    await expect(fact(b, 'range')).not.toContainText('Demo reflection', slow);
  });

  await step('a tick in the list shows everywhere, and undo takes it back', async () => {
    const before = await settledPurse(a);
    await expect(fact(b, 'purse')).toHaveText(before, slow);
    await press(a, 'Add mine');
    await a.getByRole('button', { name: 'Tick Stretch', exact: true }).first().click(slow);
    await expect(fact(a, 'tended')).toHaveText('Stretch', slow);
    await expect(fact(b, 'tended')).toHaveText('nothing');
    await expect(fact(a, 'purse')).not.toHaveText(before, slow);
    await a.getByRole('region', { name: 'Today' }).first().getByRole('button', { name: 'Undo' }).first().click(slow);
    await expect(fact(a, 'tended')).toHaveText('nothing', slow);
    for (const page of [a, b]) await expect(fact(page, 'purse')).toHaveText(before, slow);
  });

  await step('ticks follow each other at once, a scroll ticks nothing, and an activity opens from inside a feature', async () => {
    const list = a.getByRole('region', { name: 'Today' }).first();
    await a.evaluate(async () => {
      const kit = await import('/src/kits/pet-cove-kit/index.ts');
      const { session } = await import('/src/core/sdk/index.ts');
      const base = { owner: session.get().me.id, mode: 'mine', module: 'pet-goals', icon: '🪴', kind: 'goal', schedule: { kind: 'daily' }, share: 'me' };
      for (const over of [{ title: 'Alpha' }, { title: 'Bravo' }, { title: 'Charlie', tiny: 'A sip' }, { title: 'Delta', launch: '/f/pet-calm?tool=breath' }]) await kit.saveCareItem({ ...base, ...over });
    });
    const tick = (title) => list.getByRole('button', { name: title, exact: true });
    await expect(tick('Open Delta')).toBeVisible(slow);

    await list.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const box = await tick('Tick Charlie').boundingBox();
    // A finger comes down on the tick and moves up the screen: the browser must take the gesture for scrolling
    // (pointercancel), and nothing gets ticked. Headless Chromium does not move the page itself, so the scroll
    // position says nothing here, wherever the finger starts.
    await a.evaluate(() => {
      window.ckSeen = [];
      for (const type of ['pointercancel', 'click']) addEventListener(type, () => window.ckSeen.push(type), true);
    });
    const cdp = await a.context().newCDPSession(a);
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(box.x + box.width / 2), y }] });
    const y = Math.round(box.y + box.height / 2);
    await touch('touchStart', y);
    for (let up = 8; up <= 160; up += 8) await touch('touchMove', y - up);
    await touch('touchEnd');
    await cdp.detach();
    await a.waitForTimeout(700);
    expect(await a.evaluate(() => window.ckSeen)).toEqual(['pointercancel']);
    await expect(tick('Tick Charlie')).toBeVisible();

    await tick('Tick Alpha').scrollIntoViewIfNeeded();
    const spent = await a.evaluate(async () => {
      const at = (name) => document.querySelector(`button[aria-label="${name}"]`);
      const start = performance.now();
      at('Tick Alpha').click();
      at('Tick Bravo').click();
      while (!at('Alpha, done') || !at('Bravo, done')) await new Promise((r) => setTimeout(r, 10));
      return Math.round(performance.now() - start);
    });
    log(`two ticks in the same moment were both done after ${spent} ms`);
    await seeToast(a, 'Warmth');
    await shot('ticks');

    const home = await a.evaluate(() => location.href);
    await a.evaluate(() => history.pushState(null, '', '/f/pet-cove'));
    await tick('Open Delta').click(slow);
    await expect.poll(() => a.evaluate(() => location.pathname + location.search), slow).toMatch(/^\/f\/pet-calm\?tool=breath&item=[^&]+&from=%2Ff%2Fpet-cove$/);
    await a.evaluate((to) => history.replaceState(null, '', to), home);
  });

  await step('something we grow together', async () => {
    await press(a, 'Add ours');
    await expect(b.getByRole('button', { name: 'Join ours' })).toBeEnabled(slow);
    await press(b, 'Join ours');
    await b.getByRole('button', { name: 'Tick Walk', exact: true }).first().click(slow);
    await expect(fact(b, 'tended')).toHaveText('Walk', slow);
    await expect(fact(a, 'tended')).not.toContainText('Walk');
    await shot('together');
  });

  await step('a Low Tide shows only when it is shared', async () => {
    await expect(fact(a, 'theirs')).toHaveText('home');
    await press(b, 'Rest, shown');
    await expect(fact(a, 'theirs')).toHaveText('resting', slow);
  });

  await step('one careful vote wins over an open one cast at the same moment', async () => {
    await Promise.all([press(a, 'Ask first'), press(b, 'Open')]);
    for (const page of [a, b]) await expect(fact(page, 'mode')).toHaveText('ask-first, mirrored ask-first', slow);
  });

  await step('both paws at once raft up, for one Pearl', async () => {
    const pads = [a, b].map((page) => page.getByRole('button', { name: 'Hold paws' }).first());
    for (const pad of pads) await pad.scrollIntoViewIfNeeded();
    await Promise.all(pads.map(async (pad, i) => {
      await pad.focus();
      await [a, b][i].keyboard.down('Enter');
    }));
    await expect(a.getByText('is holding too').first()).toBeVisible(slow);
    await shot('holding');
    for (const page of [a, b]) {
      await expect(page.getByText('Paws held. Drift safely.').first()).toBeVisible(slow);
      await page.keyboard.up('Enter');
      await expect(fact(page, 'nights')).toHaveText('1', slow);
      await expect(fact(page, 'raft')).toContainText('rafted', slow);
    }
    const said = await Promise.all([a, b].map((page) => fact(page, 'raft').textContent()));
    expect(said.filter((s) => s.includes('with a Pearl'))).toHaveLength(1);
    await shot('rafted');
  });

  await step('a self-care screen reads as "in the Cove" and nothing finer', async () => {
    await a.goto(new URL('/f/pet-calm', a.url()).href);
    await expect(fact(b, 'place')).toHaveText('cove', slow);
    await expect(fact(b, 'both')).toHaveText('both', slow);
    await b.getByText('Care log', { exact: true }).scrollIntoViewIfNeeded();
    await shot('in-the-cove');
    await a.goto(new URL('/play', a.url()).href);
    await expect(fact(b, 'both')).toHaveText('only me', slow);
  });

  await step('the wallet holds both Pearls and nothing twice', async () => {
    await expect.poll(async () => a.evaluate(async () => {
      const { rewards } = await import('/src/core/services/index.ts');
      return rewards.wallet().pearls;
    }), slow).toBe(2);
  });
}
