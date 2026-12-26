// The slower half of the two-phone story: one of us is away, the Calendar takes over, and a small phone.
//   node scripts/play.mjs us-dates --file src/features/us-dates/testing/away.play.mjs
//   … --unpaired --reduced-motion   the same file on one phone, before there is a partner
// Other screens it opens: us-calendar.
export const timeout = 600;

export default async function ({ a, b, pair, shot, step, expect, open, log }) {
  const btn = (p, name) => p.getByRole('button', { name, exact: true });
  const topId = (p) => p.evaluate(() => document.querySelector('[data-swipe-card=top] [data-card]')?.getAttribute('data-card') ?? 'none');
  const topTitle = (p) => p.locator('[data-swipe-card=top] h2').innerText();
  const vote = async (p, v) => {
    const was = await topId(p);
    await p.locator(`[data-vote=${v}]`).click();
    await expect.poll(() => topId(p)).not.toBe(was);
    await p.waitForTimeout(350);
  };
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const size = (p, width, height) => p.setViewportSize({ width, height });
  /** How far the lowest vote button (without its label) hangs below the screen; 0 or less is good. */
  const hang = (p) => p.evaluate(() => Math.round(Math.max(...[...document.querySelectorAll('[data-vote] > span:first-child')].map((e) => e.getBoundingClientRect().bottom)) - innerHeight));

  if (!b) {
    await step('alone: every screen opens', async () => {
      await size(a, 360, 700);
      for (const [name, to] of [['hub', '/'], ['pile', '/pile'], ['passport', '/passport'], ['jar', '/jar'], ['deck', '/deck'], ['new', '/new']]) {
        await open(a, to);
        await a.waitForTimeout(700);
        await fits(a);
        await shot(`alone-${name}`);
      }
    });
    await step('alone: yeses are kept, floating waits for a partner', async () => {
      await open(a, '/deck');
      for (let i = 0; i < 2; i++) await vote(a, 'yes');
      await btn(a, 'My yeses').click();
      await expect(a.getByRole('dialog').getByRole('checkbox')).toHaveCount(2);
      await shot('alone-yeses');
      await btn(a.getByRole('dialog'), 'Close').click();
    });
    await step('alone: the jar still picks, and the pick can be stamped', async () => {
      await open(a, '/jar');
      await btn(a, 'Shake the jar').last().click();
      const cards = a.getByRole('button', { name: /^Not numbered: / });
      await expect(cards).toHaveCount(3);
      await cards.first().click();
      await shot('alone-order');
      await btn(a, 'Go with my top pick').click();
      await expect(a.getByTestId('jar-line')).toBeVisible();
      await shot('alone-result', { settle: 900 });
      await btn(a, 'Tonight').click();
      await open(a, '/');
      await expect(a.getByText('Coming up')).toBeVisible();
      await shot('alone-planned');
    });
    return;
  }

  const yeses = [];
  await step('A swipes a handful while B is away, on a short phone', async () => {
    await b.goto('about:blank');
    await size(a, 360, 700);
    await open(a, '/deck');
    await expect(a.locator('[data-swipe-card=top]')).toBeVisible();
    const hangs = [];
    for (let i = 0; i < 12; i++) {
      hangs.push(await hang(a));
      if (i === 0) await shot('short-deck', { only: 'a' });
      if (i < 3) yeses.push({ id: await topId(a), title: await topTitle(a) });
      if (i < 11) await vote(a, i < 3 ? 'yes' : i % 2 ? 'no' : 'later');
    }
    log('vote buttons below the screen, px:', hangs.join(' '));
    expect(Math.max(...hangs)).toBeLessThanOrEqual(0);
    await a.locator('[data-vote=no]').click();
    await expect(btn(a, 'Deal 12 more')).toBeVisible();
    await shot('short-handful-end', { only: 'a', settle: 600 });
    await size(a, 390, 844);
    await a.goto('about:blank');
  });
  await step('B says yes to all three while A is away; A hears of exactly those, once', async () => {
    for (const y of yeses) {
      await open(b, `/idea/${y.id}`);
      await b.getByRole('radio', { name: 'Yes', exact: true }).click();
      await expect(b.getByRole('dialog').getByText('You both said yes', { exact: true })).toBeVisible();
      await b.waitForTimeout(1200);
    }
    await open(b, '/');
    await open(a, '/');
    const found = a.getByRole('dialog');
    await expect(found.getByText('You both said yes', { exact: true })).toBeVisible();
    for (const y of yeses) await expect(found.getByRole('heading', { name: y.title }).or(found.getByRole('button', { name: y.title })).or(found.getByRole('listitem').filter({ hasText: y.title })).first()).toBeVisible();
    await shot('found-on-open', { only: 'a', settle: 1200 });
    await btn(found, 'See the Yes pile').click();
    await expect(a.getByText('3 ideas you both want')).toBeVisible();
    await open(a, '/');
    await a.waitForTimeout(2500);
    await expect(a.getByRole('dialog')).toHaveCount(0);
  });

  await step('the Calendar opens with the date filled in', async () => {
    await open(a, `/idea/${yeses[0].id}`);
    await btn(a, 'Schedule it').click();
    await a.getByRole('dialog').getByRole('button', { name: 'Tomorrow' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Put it on the Calendar' }).click();
    await expect(a).toHaveURL(/\/f\/us-calendar/);
    await expect(a.locator('input').filter({ visible: true }).first()).toHaveValue(new RegExp(yeses[0].title.slice(0, 12)));
    await a.waitForTimeout(800);
    await shot('calendar', { only: 'a' });
    await expect(b.getByText('Coming up')).toBeVisible();
  });

  await step('A goes ahead alone; B finds out on return, without A’s order', async () => {
    await b.goto('about:blank');
    await open(a, '/jar');
    await a.getByRole('radio', { name: 'Any', exact: true }).click();
    await btn(a, 'Shake the jar').last().click();
    const cards = a.getByRole('button', { name: /^Not numbered: / });
    await expect(cards).toHaveCount(3);
    await cards.first().click();
    await btn(a, 'Seal my order').click();
    await btn(a, 'Go with my top pick').click();
    await expect(a.getByTestId('jar-line')).toBeVisible();
    await a.waitForTimeout(1500);
    await open(b, '/jar');
    await expect(b.getByTestId('jar-line')).toHaveText(`${pair.a.name} went ahead with this one.`);
    await shot('went-ahead', { settle: 900 });
  });
  await step('the deck on a middling phone', async () => {
    await size(a, 375, 667);
    await size(b, 412, 780);
    for (const p of [a, b]) {
      await open(p, '/deck');
      const more = btn(p, 'Deal 12 more');
      if (await more.count()) await more.click();
      await p.waitForTimeout(600);
      await fits(p);
    }
    log('hang at 375x667 and 412x780:', await hang(a), await hang(b));
    await shot('deck-sizes');
  });
}
