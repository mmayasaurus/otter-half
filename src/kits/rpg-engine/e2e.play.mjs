// The rules on two real browsers: equal sums, telegraphs that are kept, one write that wins, Fray, a phone that comes back.
export const route = '/src/kits/rpg-engine/dev/bench.html';
export const timeout = 300;

export default async function ({ a, b, pair, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  const both = [a, b];
  const id = (page, name) => page.getByTestId(name);
  const press = (page, name) => page.getByRole('button', { name }).first().click();
  const round = async (page) => Number((await id(page, 'round').textContent()).replace(/\D/g, ''));
  const hash = (page) => id(page, 'hash').textContent();
  const log = (page) => page.getByRole('list', { name: 'What happened' });
  const over = async (page) => (await page.getByRole('button', { name: 'Start another' }).count()) > 0;
  /** Both phones show round `n` (or the end), the same hash, and each worked it out for itself. */
  const agree = async (n) => {
    for (const page of both) {
      await expect(id(page, 'round')).toHaveText(`Round ${n}`);
      await expect(id(page, 'hash')).toHaveAttribute('data-same', 'true');
    }
    expect(await hash(a)).toBe(await hash(b));
  };

  await step('both start one at the same moment: one untangling', async () => {
    await expect(a.getByText('Nothing in a twist')).toBeVisible();
    await expect(b.getByText('Nothing in a twist')).toBeVisible();
    await Promise.all(both.map((p) => press(p, 'Start an untangling')));
    await agree(1);
  });
  await shot('start');

  await step('A touches the copycat, B guards; both phones reach the same round 2', async () => {
    await press(a, /^Basic move on /);
    await expect(a.getByText('can seal whenever suits')).toBeVisible();
    await press(b, /^Guard/);
    await agree(2);
  });
  await shot('round-2');

  await step('the copycat said it would answer A, and does, though B touches it first', async () => {
    for (const page of both) await expect(id(page, 'next-f0')).toHaveAttribute('data-target', 'a');
    await expect(id(b, 'next-f0')).toContainText(`on ${pair.a.name}`);
    await press(a, /^Guard/);
    const swift = b.getByRole('button', { name: /swift.*loosens/ }).first(); // the copycat comes first in the tray
    await swift.click();
    await agree(3);
    const events = JSON.parse(await log(b).getAttribute('data-events'));
    const first = (test) => events.findIndex(test);
    const touched = first((e) => e.t === 'hit' && e.src === 'b' && e.dst === 'f0');
    const answered = first((e) => e.t === 'hit' && e.src === 'f0');
    expect(touched).toBeGreaterThan(0);
    expect(answered).toBeGreaterThan(touched);
    expect(events[answered].dst).toBe('a');
    for (const page of both) await expect(id(page, 'next-f0')).toHaveAttribute('data-target', 'b');
  });
  await shot('answered');

  await step('B is away: A plays on, and Fray holds the other end', async () => {
    await b.context().setOffline(true);
    for (let i = 0; i < 2; i++) {
      const n = await round(a);
      await press(a, /^Basic move on /);
      await press(a, 'Let Fray hold the other end');
      await expect(id(a, 'round')).toHaveText(`Round ${n + 1}`);
    }
    await expect(id(b, 'round')).toHaveText('Round 3');
    await b.context().setOffline(false);
    await reload(b);
    await agree(5);
    expect(await log(b).innerText()).toBe(await log(a).innerText());
  });
  await shot('back-again');

  await step('they settle it, and the log never shows an id or a gap', async () => {
    for (let i = 0; i < 25 && !(await over(a)); i++) {
      const n = await round(a);
      await Promise.all(both.map((p) => press(p, /^Basic move on /)));
      await expect.poll(async () => (await round(a)) > n || (await over(a))).toBe(true);
      await expect.poll(async () => (await hash(b)) === (await hash(a))).toBe(true);
      expect(await log(a).innerText()).not.toMatch(/fx-|mv-|[{}]|undefined/);
    }
    for (const page of both) {
      await expect(page.getByRole('button', { name: 'Start another' })).toBeVisible();
      await expect(log(page)).toContainText('All settled.');
    }
    await agree(await round(a));
  });
  await shot('settled');
}
