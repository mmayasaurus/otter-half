// Checklist item 20 on two real phones, through the real app: the kit's facades are imported in each page, and the
// screens are the shell's own /inbox and /wake.
//   node scripts/play.mjs meta-notify            --theme dark | --w 360 | --reduced-motion
export const route = '/wake';
export const timeout = 420;

const api = (p, facade, method, ...args) =>
  p.evaluate(async ([from, name, params]) => {
    const mod = await import(from);
    return (from.includes('notify') ? mod.notify : mod.feed)[name](...params);
  }, [`/src/core/${facade}/index.ts`, method, args]);
const go = (p, path) => p.evaluate(async (to) => (await import('/src/core/nav/index.ts')).go(to), path);

const TURN = {
  to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive', title: 'Your move in Word Dive',
  titleMany: '{n} moves in Word Dive', link: '/together', tag: 'match-1', actionable: true,
};
const NOTE = { to: 'partner', cls: 'partner', kind: 'note.new', moduleId: 'us-notes', title: 'A note is bobbing in a bottle', link: '/together' };

export default async function ({ a, b, shot, step, expect, log }) {
  const toast = (p) => p.getByTestId('otter-toast');
  const cards = (p) => p.locator('main li[data-notice]');
  /** The delivery state of a sent notice, read the way a feature reads it. */
  const stamp = (id) => a.evaluate(async (noticeId) => (await import('/src/kits/meta-notify/api.ts')).liveKit().inbox.delivery(noticeId), id);

  await step('both land on an empty Wake with its way home', async () => {
    for (const p of [a, b]) await expect(p.getByText('Still water.', { exact: false })).toBeVisible({ timeout: 20_000 });
  });

  let id = '';
  await step('(a) A sends a turn: B gets an otter toast, A reads "on their phone"', async () => {
    const sent = Date.now();
    id = await api(a, 'notify', 'send', TURN);
    await expect(toast(b)).toContainText('Your move in Word Dive');
    log(`the toast showed ${Date.now() - sent} ms after the send was called (measured from outside the browsers)`);
    await expect.poll(() => stamp(id), { timeout: 10_000 }).toBe('on-their-device');
  });
  await shot('toast', { settle: 300 });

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
    const late = await api(a, 'notify', 'send', NOTE);
    expect(await stamp(late)).toBe('sending');
    await expect(b.getByText(NOTE.title)).toHaveCount(0);
    await a.context().setOffline(false);
    await expect(b.locator('main').getByText(NOTE.title)).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => stamp(late), { timeout: 15_000 }).toBe('on-their-device');
  });
  await shot('after-the-sea', { settle: 400 });

  await step('set adrift, and undo', async () => {
    await api(a, 'notify', 'send', { ...TURN, tag: 'match-2' });
    const card = b.locator('li[data-notice]').filter({ has: b.getByRole('button', { name: /^Open/ }) });
    await expect(card).toHaveCount(1);
    await card.getByRole('button', { name: 'More for this bottle' }).click();
    await b.getByRole('menuitem', { name: 'Set adrift' }).click();
    await expect(card).toHaveCount(0);
    await toast(b).getByRole('button', { name: 'Undo' }).click({ timeout: 20_000 });
    await expect(card).toHaveCount(1);
  });

  await step('nothing scrolls sideways', async () => {
    for (const p of [a, b]) expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
