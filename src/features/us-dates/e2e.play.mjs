// Two phones and a deck, a jar and a passport (spec section 10, items 2, 6, 7, 8, 12, 13, 15, 19, 21).
//   node scripts/play.mjs us-dates
// Other screens it opens: meta-services-demo (the purse and the feed).
export const timeout = 600;

const PURSE = '/f/meta-services-demo';
/** A tiny sunset: 24 by 18 pixels. */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAASCAIAAADOjonJAAADBklEQVR42g3MocquMACA4XNhfzKZbCaTyWaZQQRBVlY0DOEFsaxoGMJAVlZmEEHwps73XMDz74834U15M96ct+AteSvemrfh7XgHXsU78c68C6/h3XkP3pM38F68D+/H+++PO+FOuTPunLvgLrkr7pq74e64B27FPXHP3Au34d65D+6TO3Bf3A/3x/2LYkJMiRkxJxbEklgRa2JD7IgDUREn4kxciIa4Ew/iSQzEi/gQP+IvCgkhJWSEnFAQSkJFqAkNoSMMBEWYCDNhIRjCTjgIJyEQLsJD+Ai/yCf4FJ/hc3yBL/EVvsY3+A4/4BV+ws/4BW/wO/7An/iAv/AP/sP/IpfgUlyGy3EFrsRVuBrX4DrcgFO4CTfjFpzB7bgDd+IC7sI9uA/3i2yCTbEZNscW2BJbYWtsg+2wA1ZhJ+yMXbAGu2MP7IkN2Av7YD/sL9oStpQtY8vZCraSrWKr2Rq2jm1gU2wT28y2sBm2ne1gO9kC28X2sH1sv8gkmBSTYXJMgSkxFabGNJgOM2AUZsLMmAVjMDvmwJyYgLkwD+bD/KI1YU1ZM9actWAtWSvWmrVh7VgHVsU6sc6sC6th3VkP1pM1sF6sD+vH+otIIIUMciighApqaKCDARRMMMMCBnY44IQAFzzwwS/SCTpFZ+gcXaBLdIWu0Q26Qw9ohZ7QM3pBG/SOPtAnOqAv9IP+0L9oTBhTxowxZywYS8aKsWZsGDvGgVExTowz48JoGHfGg/FkDIwX48P4Mf4ilaBSVIbKUQWqRFWoGtWgOtSAUqgJNaMWlEHtqAN1ogLqQj2oD/WLZIJMkRkyRxbIElkha2SD7JADUiEn5IxckAa5Iw/kiQzIC/kgP+Qv6hP6lD6jz+kL+pK+oq/pG/qOfqBX9BP9TL/QG/qd/qA/6QP9Rf/Qf/S/qE1oU9qMNqctaEvairambWg72oFW0U60M+1Ca2h32oP2pA20F+1D+9H+IpEgUkSGyBEFokRUiBrRIDrEgFCICTEjFoRB7IgDcSIC4kI8iA/xH15e5O/fcY+7AAAAAElFTkSuQmCC', 'base64');

export default async function ({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors, log }) {
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const sheet = (p) => p.getByRole('dialog');
  const vote = async (p, v) => {
    const before = await topId(p);
    await p.locator(`[data-vote=${v}]`).click();
    await expect.poll(() => topId(p)).not.toBe(before);
    await p.waitForTimeout(350);
  };
  /** A pile row, a hub tile: anything one can open by its title. */
  const row = (p, title) => p.getByRole('button', { name: title }).first();
  const topId = (p) => p.evaluate(() => document.querySelector('[data-swipe-card=top] [data-card]')?.getAttribute('data-card') ?? 'none');
  const topTitle = (p) => p.locator('[data-swipe-card=top] h2').innerText();
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const look = async (theme) => {
    for (const p of [a, b]) {
      await p.setViewportSize({ width: theme === 'small' ? 360 : 390, height: theme === 'small' ? 700 : 844 });
      await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme === 'small' ? 'dark' : 'light');
    }
  };
  const purse = async (p) => {
    await goto(p, PURSE);
    await p.waitForTimeout(1200);
    const read = async (id) => Number((await p.getByTestId(id).innerText()).replace(/\D/g, ''));
    return { shells: await read('shells'), pearls: await read('pearls') };
  };

  let before;
  await step('the purse before we start', async () => {
    before = await purse(a);
    await open(a, '/');
    await expect(a.getByText('What shall we do?')).toBeVisible();
    await fits(a);
  });
  await shot('hub-empty');

  let x;
  let y;
  const floated = [];
  await step('A swipes: yes, not for us, undo, and three more yeses', async () => {
    await btn(a, 'Open the deck').click();
    await expect(a.locator('[data-swipe-card=top]')).toBeVisible();
    x = { id: await topId(a), title: await topTitle(a) };
    await vote(a, 'yes');
    y = { id: await topId(a), title: await topTitle(a) };
    await vote(a, 'no');
    await btn(a, 'Undo').click();
    await expect.poll(() => topId(a)).toBe(y.id);
    await vote(a, 'no');
    for (let i = 0; i < 3; i++) {
      floated.push({ id: await topId(a), title: await topTitle(a) });
      await vote(a, 'yes');
    }
    const twist = a.locator('[data-swipe-card=top]').getByRole('button', { name: 'Twist' });
    if (await twist.count()) await twist.click();
    await open(b, '/deck');
    await expect(b.locator('[data-swipe-card=top]')).toBeVisible();
    await fits(a);
  });
  await shot('deck');

  await step('B says yes to what A passed on: nobody hears a thing', async () => {
    await open(b, `/idea/${y.id}`);
    await b.getByRole('radio', { name: 'Yes', exact: true }).click();
    await b.waitForTimeout(1500);
    await expect(a.getByTestId('match-banner')).toHaveCount(0);
    await expect(sheet(b)).toHaveCount(0);
    await shot('your-answer', { only: 'b' });
  });
  await step('B says yes to the other one: both phones light up', async () => {
    await open(b, `/idea/${x.id}`);
    await b.getByRole('radio', { name: 'Yes', exact: true }).click();
    await expect(a.getByTestId('match-banner')).toContainText(x.title);
    await expect(sheet(b).getByText('You both said yes', { exact: true })).toBeVisible();
    await shot('match', { settle: 150 });
    await btn(sheet(b), 'See the Yes pile').click();
    await expect(row(b, x.title)).toBeVisible();
    await expect(b.getByRole('button', { name: y.title })).toHaveCount(0);
  });

  await step('A floats three sealed yeses, and may not do it twice', async () => {
    await btn(a, 'My yeses').click();
    for (const c of floated) await sheet(a).getByRole('checkbox', { name: c.title }).click();
    await sheet(a).getByLabel('A note').fill('Rainy Sunday material');
    await shot('my-yeses', { only: 'a' });
    await btn(sheet(a), `Float to ${pair.b.name}`).click();
    await expect(sheet(a)).toHaveCount(0);
    await btn(a, 'My yeses').click();
    await expect(sheet(a).getByText('One shortlist a day keeps it special.')).toBeVisible();
    await btn(sheet(a), 'Close').click();
  });
  await step('B finds them first in the deck, ribboned, and one matches while swiping', async () => {
    await open(b, '/');
    await b.getByRole('button', { name: `${pair.a.name} scouted 3 ideas for you` }).click();
    await expect(b.locator('[data-swipe-card=top]').getByText(`Scouted by ${pair.a.name}`)).toBeVisible();
    await shot('scouted', { only: 'b' });
    await vote(b, 'yes');
    await expect(b.getByTestId('match-banner')).toBeVisible();
    await vote(b, 'no');
    await shot('banner', { only: 'b', settle: 50 });
  });

  await step('an idea of our own is in both piles at once, and follows an edit', async () => {
    await open(b, '/pile');
    await open(a, '/new');
    await a.getByLabel('What is it?').fill('Balcony picnic');
    await a.getByLabel('How does it go?').fill('Blanket, two forks, whatever the fridge has.');
    await shot('new-idea', { only: 'a' });
    await btn(a, 'Into the Yes pile').click();
    await expect(row(b, 'Balcony picnic')).toBeVisible();
    await row(a, 'Balcony picnic').click();
    await btn(a, 'Idea options').click();
    await a.getByRole('menuitem', { name: 'Edit' }).click();
    await a.getByLabel('What is it?').fill('Balcony picnic, deluxe');
    await btn(a, 'Save').click();
    await expect(row(b, 'Balcony picnic, deluxe')).toBeVisible();
    await open(a, '/pile');
  });
  await shot('pile');

  await step('the jar: B sees the same three that A shook out', async () => {
    await open(b, '/jar');
    await open(a, '/jar');
    await a.getByRole('radio', { name: 'Any', exact: true }).click();
    await a.getByRole('radio', { name: 'Splurge', exact: true }).click();
    await a.getByRole('radio', { name: 'Full tilt', exact: true }).click();
    await look('small');
    await fits(a);
    await shot('jar-setup');
    await look('normal');
    await a.getByRole('button', { name: 'Shake the jar' }).last().click();
    for (const p of [a, b]) await expect(p.getByRole('button', { name: /^Not numbered: / })).toHaveCount(3);
    const three = (p) => p.getByRole('button', { name: /^Not numbered: / }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    expect(await three(a)).toEqual(await three(b));
  });
  const label = (p, i) => p.getByRole('button', { name: /(^Not numbered|of three): / }).nth(i);
  await step('A shakes again: fresh three on both phones', async () => {
    const old = await label(b, 0).getAttribute('aria-label');
    await btn(a, 'Shake again (2 left)').click();
    await expect(btn(b, 'Shake again (1 left)')).toBeVisible();
    await expect(b.getByText('The jar got another shake. Fresh three!').first()).toBeVisible();
    log('was', old, 'now', await label(b, 0).getAttribute('aria-label'));
  });
  await step('both seal opposite tops; nobody sees the other order', async () => {
    for (const i of [0, 1, 2]) await label(a, i).click();
    for (const i of [1, 0, 2]) await label(b, i).click();
    await shot('jar-order');
    await btn(a, 'Seal my order').click();
    await expect(a.getByText('Your order is in', { exact: true })).toBeVisible();
    await expect(b.getByText(`${pair.a.name}’s order is in their clam.`).first()).toBeVisible();
    await expect(btn(b, 'Shake again (1 left)')).toHaveCount(0);
    await shot('jar-sealed', { settle: 600 });
    await btn(b, 'Seal my order').click();
    for (const p of [a, b]) await expect(p.getByTestId('jar-line')).toHaveText('A dead heat, so the tide chose.', { timeout: 15_000 });
    expect(await a.locator('[data-card] h2').first().innerText()).toBe(await b.locator('[data-card] h2').first().innerText());
  });
  await shot('jar-result', { settle: 900 });
  let winner;
  await step('the same after a reload, without the ceremony', async () => {
    winner = await a.locator('[data-card] h2').first().innerText();
    await reload(a);
    await expect(a.getByTestId('jar-line')).toBeVisible();
    await expect(a.locator('[data-card] h2').first()).toHaveText(winner);
    await open(b, '/');
    await expect(b.getByRole('button', { name: `The jar has spoken: ${winner}` })).toBeVisible();
  });

  await step('A pencils it in for tomorrow and B sees it coming up', async () => {
    await btn(a, 'Another day').click();
    await sheet(a).getByRole('button', { name: 'Tomorrow' }).click();
    await shot('when', { only: 'a' });
    await sheet(a).getByRole('button', { name: /pencil it in/i }).click();
    await expect(b.getByText('Coming up')).toBeVisible();
    await expect(row(b, winner)).toBeVisible();
    await btn(a, 'Open the idea').click();
    await expect(a.getByText(/^Pencilled in for/).first()).toBeVisible();
  });
  await shot('planned', { settle: 600 });

  await step('A stamps it with a line and a photo; one paw print, no reward yet', async () => {
    await btn(a, 'We did this').click();
    await a.getByLabel('One line about it').fill('We laughed until the neighbours joined in');
    await a.getByLabel('Choose a photo').setInputFiles({ name: 'us.png', mimeType: 'image/png', buffer: PIXEL });
    await expect(a.getByAltText('Your photo')).toBeVisible({ timeout: 20_000 });
    await a.getByRole('switch', { name: 'A first for us' }).click();
    await shot('stamp-sheet', { only: 'a' });
    await btn(a, 'Stamp it').click();
    await expect(btn(a, 'See it in the Passport')).toBeVisible();
    await shot('stamped', { only: 'a', settle: 900 });
    await btn(a, 'See it in the Passport').click();
    await expect(b.getByRole('button', { name: /paw/i }).first()).toBeVisible();
    const now = await purse(b);
    expect(now.pearls).toBe(before.pearls);
  });
  await step('B was there too, without a word: both paid once', async () => {
    await open(b, '/');
    await b.getByRole('button', { name: /paw/i }).first().click();
    await shot('paw-invite', { settle: 700 });
    await btn(b, 'I was there too').click();
    await expect(btn(b, 'I was there too')).toHaveCount(0);
    await b.waitForTimeout(2500);
    const [mine, theirs] = [await purse(a), await purse(b)];
    log('purse', JSON.stringify({ before, mine, theirs }));
    expect(theirs.pearls).toBe(before.pearls + 2);
    expect(mine.pearls).toBe(before.pearls + 2);
    await expect(b.getByTestId('feed').getByText(new RegExp('went on a date'))).toHaveCount(1);
    await open(a, '/');
    await a.waitForTimeout(1500);
    expect((await purse(a)).pearls).toBe(before.pearls + 2);
  });

  await step('the Passport on both phones', async () => {
    for (const p of [a, b]) {
      await open(p, '/passport');
      await expect(p.getByText('1 stamp · 1 first')).toBeVisible();
      await expect(p.getByRole('img', { name: /a first, stamped by both$/ })).toBeVisible();
      await fits(p);
    }
  });
  await shot('passport', { settle: 700 });

  await step('out of range B still swipes and saves; A gets it when B is back', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|Failed to load resource/);
    await open(a, '/pile');
    await open(b, '/new');
    await b.context().setOffline(true);
    await expect(b.getByText('Out of range. Everything here still works and will sync.')).toBeVisible({ timeout: 20_000 });
    await b.getByLabel('What is it?').fill('Lighthouse of cushions');
    await btn(b, 'Into the Yes pile').click();
    await expect(row(b, 'Lighthouse of cushions')).toBeVisible();
    await shot('offline', { only: 'b' });
    await b.context().setOffline(false);
    await expect(row(a, 'Lighthouse of cushions')).toBeVisible({ timeout: 30_000 });
  });

  // The rest is for looking at: a small phone, at night.
  await step('small and dark', async () => {
    for (const [name, left, right] of [['hub', '/', '/deck'], ['jar', '/pile', '/jar'], ['stamp', '/passport', null]]) {
      await open(a, left);
      if (right) await open(b, right);
      else {
        await open(b, '/passport');
        await b.getByRole('button', { name: /a first/ }).last().click();
      }
      await look('small');
      await a.waitForTimeout(500);
      for (const p of [a, b]) await fits(p);
      await shot(`dark-${name}`);
    }
  });
}
