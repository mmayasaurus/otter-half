// Checklist item 20 on two real phones, through the real app: the kit's own functions are called in each page, and the
// screens are the shell's own /inbox and /wake.
//   node scripts/play.mjs meta-notify            --theme dark | --w 360 | --reduced-motion
export const route = '/wake';
export const timeout = 420;

/** Runs in the page: a module as the page itself loaded it (the dev server adds ?t= to a file that has changed). */
const load = `globalThis.__own ??= (path) => {
  const urls = performance.getEntriesByType('resource').map((r) => new URL(r.name)).filter((u) => u.pathname === path);
  return import(urls.length ? urls.at(-1).pathname + urls.at(-1).search : path);
}; performance.setResourceTimingBufferSize(5000);`;
const API = '/src/kits/meta-notify/api.ts';
const api = (p, area, method, ...args) =>
  p.evaluate(async ([path, name, fn, params]) => (await globalThis.__own(path))[name][fn](...params), [API, area, method, args]);
const SERVICES = '/src/core/services/index.ts';
const go = (p, path) => p.evaluate(async ([from, to]) => (await globalThis.__own(from)).liveKit().platform.go(to), [API, path]);

const TURN = {
  to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive', title: 'Your move in Word Dive',
  titleMany: '{n} moves in Word Dive', link: '/together', tag: 'match-1', actionable: true,
};
const NOTE = { to: 'partner', cls: 'partner', kind: 'note.new', moduleId: 'us-notes', title: 'A note is bobbing in a bottle', link: '/together' };
const GIFT = {
  to: 'partner', cls: 'partner', kind: 'gift.arrived', moduleId: 'us-gifts', title: 'A striped scarf is folded inside', link: '/together',
  tag: 'gift-1', actionable: true,
};

export default async function ({ a, b, shot, step, expect, log }) {
  const toast = (p) => p.getByTestId('otter-toast');
  /** The shell's own small toasts: they stay out of the way while this kit is aboard. */
  const shellToast = (p) => p.locator('.oh-toast');
  const cards = (p) => p.locator('main li[data-notice]');
  /** The delivery state of a sent notice, read the way a feature reads it. */
  const stamp = (id) => a.evaluate(async ([path, noticeId]) => (await globalThis.__own(path)).liveKit().inbox.delivery(noticeId), [API, id]);

  for (const p of [a, b]) {
    await p.addInitScript(load); // from the start of the page: the browser's own list stops at 250 files
    await p.reload();
  }

  await step('both land on an empty Wake with its way home', async () => {
    for (const p of [a, b]) await expect(p.getByText('Still water.', { exact: false })).toBeVisible({ timeout: 60_000 });
    // The dev server hands out a screen's code on its first visit, so B has to have seen the inbox before the sea.
    await go(b, '/inbox');
    await expect(b.getByText('No bottles right now', { exact: false })).toBeVisible({ timeout: 60_000 });
    await go(b, '/wake');
    await expect(b.getByText('Still water.', { exact: false })).toBeVisible();
    for (const p of [a, b]) await p.evaluate((path) => globalThis.__own(path).then(() => 0), API);
  });

  let id = '';
  await step('(a) A sends a turn: B gets an otter toast', async () => {
    const sent = Date.now();
    id = await api(a, 'notify', 'send', TURN);
    await expect(toast(b)).toContainText('Your move in Word Dive', { timeout: 20_000 });
    await expect(shellToast(b)).toHaveCount(0);
    log(`the toast showed ${Date.now() - sent} ms after the send was called (measured from outside the browsers)`);
  });
  await shot('toast', { settle: 300 });
  await step('and A reads "on their phone"', () => expect.poll(() => stamp(id), { timeout: 10_000 }).toBe('on-their-device'));

  await step('(b) three more while B is out of range are still one bottle', async () => {
    await b.context().setOffline(true);
    for (let i = 0; i < 3; i++) await api(a, 'notify', 'send', TURN);
    await expect.poll(() => stamp(id), { timeout: 10_000 }).toBe('on-raft');
  });
  await step('(c) B comes back in a quiet tide: no otter toast, one card, and A cannot tell', async () => {
    await expect(toast(b)).toHaveCount(0, { timeout: 15_000 });
    await go(b, '/inbox');
    await b.getByRole('button', { name: 'Quiet tide', exact: true }).click();
    await b.getByRole('button', { name: 'An hour', exact: true }).click();
    await expect(b.getByRole('button', { name: /^Quiet until/ })).toBeVisible();
    await b.context().setOffline(false);
    await expect(cards(b)).toHaveCount(1, { timeout: 15_000 });
    await expect(cards(b)).toContainText('4 moves in Word Dive', { timeout: 15_000 });
    await expect(toast(b)).toHaveCount(0);
    await expect.poll(() => stamp(id), { timeout: 15_000 }).toBe('on-their-device');
  });
  await shot('quiet-inbox', { settle: 400 });

  await step('(d) B moves: the card is done, A gets a toast', async () => {
    await api(b, 'notify', 'resolve', 'match-1');
    await api(b, 'notify', 'send', TURN);
    await expect(b.getByRole('heading', { name: 'Waiting for you' })).toHaveCount(0);
    await expect(b.getByText('Done')).toBeVisible();
    await expect(toast(a)).toContainText('Your move in Word Dive');
  });
  await shot('moved', { settle: 300 });

  await step('(e) both report the same match: one line on both; a heart arrives', async () => {
    const post = {
      kind: 'match.done', moduleId: 'word-dive', line: '{actors} finished a round of Word Dive',
      lineMany: '{actors} finished {n} rounds of Word Dive', actors: 'raft', dedupeKey: 'word-dive', sourceId: 'match-1',
    };
    await Promise.all([api(a, 'feed', 'post', post), api(b, 'feed', 'post', post)]);
    await go(b, '/wake');
    for (const p of [a, b]) {
      await expect(p.locator('li[data-moment]')).toHaveCount(1);
      await expect(p.locator('li[data-moment]')).toContainText('We finished a round of Word Dive');
    }
    await a.getByRole('button', { name: 'React', exact: true }).click();
    await a.getByRole('button', { name: 'Heart', exact: true }).click();
    await expect(b.getByRole('button', { name: /^React\. .*: Heart$/ })).toBeVisible();
  });
  await shot('wake', { settle: 700 });
  await step('and leaves one line in B\'s Bottle Post', async () => {
    await go(b, '/inbox');
    await expect(b.getByText('left a reaction on the Wake', { exact: false })).toHaveCount(1);
  });

  await step('(f) a note sent at sea waits, then lands', async () => {
    await b.getByRole('button', { name: /^Quiet until/ }).click();
    await b.getByRole('button', { name: 'End quiet tide' }).click();
    await a.context().setOffline(true);
    await api(a, 'notify', 'send', NOTE);
    const late = await api(a, 'notify', 'send', NOTE); // untagged and within two minutes: still one bottle
    expect(await stamp(late)).toBe('sending');
    await expect(b.getByText(NOTE.title)).toHaveCount(0);
    await a.context().setOffline(false);
    await expect(b.locator('main').getByText(NOTE.title)).toBeVisible({ timeout: 20_000 });
    await expect(b.locator('main li').filter({ hasText: NOTE.title })).toContainText('×2');
    await expect.poll(() => stamp(late), { timeout: 15_000 }).toBe('on-their-device');
  });
  await shot('after-the-sea', { settle: 400 });

  await step('two set adrift one after the other share one Undo, ahead of the bottles that wait to toast', async () => {
    for (const tag of ['match-2', 'match-3', 'match-4']) await api(a, 'notify', 'send', { ...TURN, tag });
    const card = b.locator('li[data-notice]').filter({ has: b.getByRole('button', { name: /^Open/ }) });
    await expect(card).toHaveCount(3);
    for (const left of [2, 1]) {
      await card.first().getByRole('button', { name: 'More for this bottle' }).click();
      await b.getByRole('menuitem', { name: 'Set adrift' }).click();
      await expect(card).toHaveCount(left);
    }
    await expect(toast(b)).toContainText('2 set adrift');
    await shot('undo');
    await toast(b).getByRole('button', { name: 'Undo' }).click();
    await expect(card).toHaveCount(3);
    for (const tag of ['match-3', 'match-4']) await api(b, 'notify', 'resolve', tag);
  });

  await step('a quiet tide also silences the toasts already waiting', async () => {
    await expect(toast(b)).toHaveCount(0, { timeout: 40_000 });
    for (const tag of ['q1', 'q2', 'q3']) await api(a, 'notify', 'send', { ...NOTE, tag, title: `A queued note, ${tag}` });
    await expect(toast(b)).toBeVisible();
    await b.getByRole('button', { name: 'Quiet tide', exact: true }).click();
    await b.getByRole('button', { name: 'An hour', exact: true }).click();
    await expect(toast(b)).toHaveCount(0);
    for (let i = 0; i < 8; i++) {
      await b.waitForTimeout(700);
      expect(await toast(b).count()).toBe(0);
    }
    await expect(b.locator('main').getByText('A queued note', { exact: false })).toHaveCount(3);
    await b.getByRole('button', { name: /^Quiet until/ }).click();
    await b.getByRole('button', { name: 'End quiet tide' }).click();
    await b.getByRole('button', { name: 'End quiet tide' }).waitFor({ state: 'detached' });
  });

  await step('a gift stays under wax on the toast and in the inbox, also after a look round, until it is tapped', async () => {
    await expect(toast(b)).toHaveCount(0, { timeout: 30_000 });
    await api(a, 'notify', 'send', GIFT);
    await expect(toast(b)).toBeVisible();
    const sealed = b.getByRole('button', { name: /^Open: A bottle from/ });
    await expect(sealed).toBeVisible();
    for (const path of ['/wake', '/inbox']) await go(b, path);
    await expect(sealed).toBeVisible();
    expect(await b.locator('body').innerText()).not.toContain('striped scarf');
  });
  await shot('sealed-gift', { settle: 300 });
  await step('and stays open once it has been', async () => {
    await b.getByRole('button', { name: /^Open: A bottle from/ }).click();
    await expect.poll(() => new URL(b.url()).pathname).toBe('/together');
    for (const path of ['/inbox', '/wake', '/inbox']) await go(b, path);
    await expect(b.locator('main').getByText(GIFT.title)).toBeVisible();
    await api(b, 'notify', 'resolve', 'gift-1');
  });

  await step('a bottle sent straight through the services toasts once and is in Bottle Post too', async () => {
    await expect(toast(b)).toHaveCount(0, { timeout: 30_000 });
    await a.evaluate(async (path) => {
      const { notify } = await globalThis.__own(path);
      await notify.partner({ feature: 'us-notes', title: 'A plain note floated in', link: '/together', kind: 'info', key: 'plain-1' });
    }, SERVICES);
    await expect(toast(b)).toContainText('A plain note floated in');
    await expect(shellToast(b)).toHaveCount(0);
    await expect(b.locator('main').getByText('A plain note floated in')).toHaveCount(1);
  });

  await step('a tapped notification (/?n=) opens the app at its bottle', async () => {
    const tapped = await api(a, 'notify', 'send', { ...NOTE, title: 'A note about the lighthouse', link: '/wake' });
    await expect(b.locator('main').getByText('A note about the lighthouse')).toBeVisible();
    await b.goto(new URL(`/?n=${tapped}`, b.url()).href);
    await expect.poll(() => b.url().replace(new URL(b.url()).origin, ''), { timeout: 30_000 }).toBe('/wake');
    await expect(b.getByRole('heading', { name: 'The Wake' })).toBeVisible();
  });

  await step('one that never comes ends in Bottle Post', async () => {
    await b.goto(new URL('/?n=nope', b.url()).href);
    await expect.poll(() => new URL(b.url()).pathname, { timeout: 30_000 }).toBe('/inbox');
  });

  await step('opening the app on a bottle\'s own screen reads it', async () => {
    const unread = () => b.evaluate(async (path) => (await globalThis.__own(path)).liveKit().inbox.snapshot().unread, API);
    await api(a, 'notify', 'send', { ...NOTE, tag: 'cold', title: 'A note for a cold morning', link: '/together' });
    await expect(b.locator('main').getByText('A note for a cold morning')).toBeVisible();
    expect(await unread()).toBeGreaterThan(0);
    await b.goto(new URL('/together', b.url()).href);
    await expect.poll(unread, { timeout: 30_000 }).toBe(0);
  });

  await step('at 200% text on a narrow phone the words of a switch keep their room', async () => {
    const size = b.viewportSize();
    await b.setViewportSize({ width: 360, height: 780 });
    await go(b, '/settings/notifications');
    await b.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const words = b.locator('main .oh-toggle__text');
    await expect.poll(() => words.count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(5);
    const widths = await words.evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().width)));
    log(`words of the switches: ${widths.join(', ')} px`);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(200);
    await shot('large-text', { only: 'b' });
    await b.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await b.setViewportSize(size);
  });

  await step('nothing scrolls sideways', async () => {
    for (const p of [a, b]) expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
