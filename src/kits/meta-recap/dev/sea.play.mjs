// A report day at sea: node scripts/play.mjs meta-recap --file src/kits/meta-recap/dev/sea.play.mjs
// A has no signal, reads and keeps its own provisional report; B composes the stored one; then A comes home.
export const timeout = 420;
const DAY = 86_400_000;

export default async function ({ a, b, goto, step, shot, expect, allowErrors }) {
  const both = [a, b];
  const slow = { timeout: 45_000 };
  const dev = (page, days) =>
    page.evaluate(async (ms) => {
      window.__recapDev.shiftClock(ms);
      await window.__recapDev.run();
    }, days * DAY);
  const nav = (page, path) => page.evaluate(async (to) => (await import('/src/core/nav.ts')).go(to), path);
  const reports = (page) => page.evaluate(async () => (await import('/src/core/sdk/index.ts')).db.list('meta-recap.reports').map((d) => ({ id: d.id, ...d.data })));
  const kept = (page) => page.evaluate(async () => (await import('/src/core/keepsakes/index.ts')).readStat('meta-recap.kept').r);

  let week = '';
  await step('a first week with something in it, and today as the report day', async () => {
    await Promise.all(both.map((page) => goto(page, '/')));
    for (const page of both) {
      await expect.poll(() => page.evaluate(() => typeof window.__recapDev)).toBe('object');
      await page.evaluate(async () => (await import('/src/core/days/index.ts')).stampDay('tool', 'meta-recap'));
      await dev(page, 0);
      await kept(page); // everything that is needed at sea has to be aboard before the signal goes
      await nav(page, '/report');
      await expect(page.getByText('washes up after your first full week', { exact: false })).toBeVisible(slow);
    }
    week = await a.evaluate(async () => {
      const { isoWeekOf } = await import('/src/kits/meta-recap/logic/dates.ts');
      const { localDay } = await import('/src/core/days/index.ts');
      return isoWeekOf(new Date(Date.parse(`${localDay()}T12:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10));
    });
    await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const dow = new Date(`${(await import('/src/core/days/index.ts')).localDay()}T12:00:00Z`).getUTCDay();
      await db.merge('meta-recap.settings', 'raft', { v: 1, dow, weekly: true });
    });
    await expect.poll(() => b.evaluate(async () => (await import('/src/core/sdk/index.ts')).db.get('meta-recap.settings', 'raft')?.data.weekly)).toBe(true);
  });

  await step('A reads and keeps a provisional report without a signal', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource|Failed to fetch/);
    await a.context().setOffline(true);
    await expect.poll(() => a.evaluate(async () => (await import('/src/core/sdk/index.ts')).session.get() && navigator.onLine)).toBe(false);
    await a.waitForTimeout(3000);
    await dev(a, 8);
    expect(await reports(a)).toEqual([]);
    await nav(a, `/report/${week}`);
    await expect(a.getByText('At sea', { exact: false })).toBeVisible();
    for (let i = 0; i < 3; i++) {
      await a.waitForTimeout(350);
      await a.getByRole('button', { name: 'Next', exact: true }).tap();
    }
    await expect(a.getByRole('button', { name: 'Heart' })).toHaveCount(0);
    await a.getByRole('button', { name: 'Keep in the Logbook' }).tap();
    await expect(a.getByRole('button', { name: 'In the Logbook' })).toBeVisible();
    await shot('kept at sea', { only: 'a' });
  });

  await step('B composes the stored report and keeps nothing', async () => {
    await dev(b, 8);
    await expect.poll(async () => (await reports(b)).map((r) => [r.status, Boolean(r.kept)])).toEqual([['ready', false]]);
  });

  await step('back in signal A shows the stored report, and its keep arrives once', async () => {
    await a.context().setOffline(false);
    await expect.poll(async () => (await reports(b))[0].kept?.counted, slow).toBe(true);
    await expect(a.getByText('At sea', { exact: false })).toHaveCount(0);
    await expect(a.getByRole('button', { name: 'Heart' })).toBeVisible();
    const [one, two] = await Promise.all(both.map(reports));
    expect(one).toHaveLength(1);
    expect(one[0].cards).toEqual(two[0].cards);
    expect(one[0].kept.cardId).toBeTruthy();
    for (const page of both) await expect.poll(() => kept(page), slow).toBe(1);
  });
  await shot('home again');
}
