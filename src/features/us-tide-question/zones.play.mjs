// Two calendars, and a question dealt with no connection (spec 2, 4.2 steps 2 and 4).
//   node scripts/play.mjs us-tide-question --file src/features/us-tide-question/zones.play.mjs
export const timeout = 300;

const SDK = '/src/core/sdk/index.ts';
const DAYS = 'us-tide-question.days';

export default async function ({ a, b, pair, shot, step, expect, reload, allowErrors }) {
  const btn = (p, name) => p.getByRole('button', { name, exact: true });
  const days = (p) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, DAYS]);
  const todayOf = (p) => p.evaluate(() => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); });
  const zone = async (p, timezoneId) => {
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Emulation.setTimezoneOverride', { timezoneId });
  };
  const answer = async (p, words) => {
    const box = p.getByRole('textbox', { name: /Your answer|Finish the sentence/ });
    const radio = p.getByRole('radio');
    const slider = p.getByRole('slider');
    const moods = p.getByRole('group', { name: 'Emoji to choose from' });
    await expect(box.or(radio).or(slider).or(moods).first()).toBeVisible();
    if (await box.count()) return box.fill(words);
    if (await radio.count()) await radio.first().click();
    else if (await slider.count()) { await slider.focus(); await slider.press('ArrowRight'); }
    else await moods.getByRole('button').first().click();
    return p.getByRole('textbox', { name: /Add a few words/ }).fill(words);
  };

  let ahead = '';
  await step('A is a calendar day ahead and offline: the question is provisional and can be answered', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/i, /Failed to fetch/i, /Failed to load resource/i, /net::ERR/);
    await zone(b, 'Pacific/Pago_Pago');
    await reload(b);
    await zone(a, 'Pacific/Pago_Pago');
    await reload(a);
    await expect(btn(a, 'Swap this question')).toBeVisible();
    await expect(btn(b, 'Swap this question')).toBeVisible();
    await a.context().setOffline(true);
    await zone(a, 'Pacific/Kiritimati');
    ahead = await todayOf(a);
    expect(ahead > (await todayOf(b))).toBe(true);
    await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(a.getByText("This one settles when you're back online.")).toBeVisible({ timeout: 90_000 });
    expect((await days(a)).some((d) => d.id === ahead)).toBe(false);
    await shot('zones-provisional', { only: 'a' });
    await answer(a, 'Written on the other side of midnight');
    await btn(a, 'Tuck it in').click();
    await a.getByRole('dialog').getByRole('button', { name: 'Tuck it in' }).click();
    await expect(a.getByText('Written on the other side of midnight')).toBeVisible();
  });

  await step('back online the day settles, and B may answer early', async () => {
    await a.context().setOffline(false);
    await expect.poll(async () => (await days(b)).find((d) => d.id === ahead)?.data.promptText ?? '', { timeout: 60_000 }).not.toBe('');
    const row = b.getByRole('button', { name: `${pair.a.name} is already on tomorrow's question` });
    await expect(row).toBeVisible();
    await shot('zones-early');
    await row.click();
    await answer(b, 'Answered from yesterday');
    await btn(b, 'Tuck it in and open').click();
    await expect(b.getByText('Written on the other side of midnight')).toBeVisible();
    await expect.poll(async () => (await days(b)).find((d) => d.id === ahead)?.data.pearlDay ?? null).not.toBe(null);
    await btn(a, 'Open together').click();
    await expect(a.getByText('Answered from yesterday')).toBeVisible();
  });
}
