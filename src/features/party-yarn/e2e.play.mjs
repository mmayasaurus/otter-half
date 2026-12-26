// Two phones, one Raft (spec 10.18, 11.3): a yarn started and folded back and forth, a draft that stays private, lines
// written while the other phone is away, a whole short story with its twist, two sealed titles, one book, one stamp.
export const timeout = 1200;

const ID = 'party-yarn';
const SDK = '/src/core/sdk/index.ts';
const docs = (page, coll) => page.evaluate(async ([sdk, name]) => {
  const { db } = await import(sdk);
  await db.load(name);
  return db.list(name).filter((d) => d.data).map((d) => ({ id: d.id, ...d.data }));
}, [SDK, coll]);
const wallet = (page) => page.evaluate(async () => {
  const { rewards } = await import('/src/core/services/index.ts');
  const { shells, pearls, xp } = rewards.wallet();
  return `${shells}/${pearls}/${xp}`;
});
const go4 = Buffer.from(JSON.stringify({ m: 'classic', r: 4 })).toString('base64url');

export default async function ({ a, b, shot, step, expect, goto, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket/);
  const slow = { timeout: 30000 };
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' }).last();
  const lobby = (page) => goto(page, `/f/${ID}`);
  const box = (page) => page.getByLabel('Your line');
  const dice = (page) => page.getByRole('button', { name: /^Story die: / });
  const matches = async (page) => (await docs(page, `${ID}.matches`));
  const idOf = (page) => page.url().split('/m/')[1].split(/[/?#]/)[0];
  const noSideways = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  /** The same screens once more at night on the narrowest phone; nothing may stick out. */
  async function small(name, opts = {}) {
    const was = [a, b].map((p) => p.viewportSize());
    const theme = (page, to) => page.evaluate((t) => { const old = document.documentElement.dataset.theme; document.documentElement.dataset.theme = t; return old ?? 'system'; }, to);
    const old = [];
    for (const p of [a, b]) { await p.setViewportSize({ width: 360, height: 740 }); old.push(await theme(p, 'dark')); }
    await shot(`${name}-small-dark`, { settle: 700, ...opts });
    for (const p of [a, b]) await noSideways(p);
    for (const [i, p] of [a, b].entries()) { await p.setViewportSize(was[i]); await theme(p, old[i]); }
  }

  /** My turn: work a die in, write, fold. */
  async function write(page, text, { die = 0, last = false } = {}) {
    await expect(box(page)).toBeEnabled(slow);
    await expect(dice(page)).toHaveCount(2, slow);
    if (die === null) await button(page, 'Neither this time, one per yarn').click();
    else await dice(page).nth(die).click();
    await box(page).fill(text);
    await button(page, last ? 'Tie it off' : 'Fold it over').click();
  }
  const folded = (page) => expect(page.getByText(/^Folded over\. (It comes back with the tide|The pen is moving)\.$/).first()).toBeVisible(slow);

  let first = '';
  let second = '';
  let opener = '';

  await step('A starts a yarn; the draft survives a reload and never shows on B', async () => {
    await lobby(b);
    await lobby(a);
    await expect(a.getByText('Nothing on the line yet')).toBeVisible(slow);
    await shot('lobby-empty');
    await button(a, 'Start a yarn').click();
    const cards = a.getByRole('radiogroup', { name: 'Opener' }).getByRole('radio');
    await expect(cards).toHaveCount(4, slow);
    await expect(a.getByRole('radiogroup', { name: 'What you each see' }).getByRole('radio').first()).toBeChecked();
    const before = await cards.first().innerText();
    await shot('new-yarn', { only: 'a' });
    await button(a, 'Shuffle').click();
    await expect(cards).toHaveCount(4, slow);
    await expect(cards.first()).not.toHaveText(before, slow);
    await expect(button(a, 'Start writing')).toBeDisabled();
    await cards.first().click();
    await cards.first().scrollIntoViewIfNeeded();
    await shot('new-yarn-openers', { only: 'a' });
    await small('new-yarn', { only: 'a' });
    await button(a, 'Start writing').click();
    await expect(box(a)).toBeVisible(slow);
    first = idOf(a);
    opener = (await matches(a))[0].config.opener.text;
    await expect(a.getByText(opener)).toBeVisible();
    await expect(dice(a)).toHaveCount(2, slow);
    await expect(button(a, 'Fold it over')).toBeDisabled();
    await dice(a).nth(1).click();
    await box(a).fill('The harbour master opened his ledger and found it full of <b>soup</b>\nand one apology.');
    await expect(button(a, 'Fold it over')).toBeEnabled();
    await noSideways(a);
    await shot('write-turn-one', { settle: 900 });
    await a.waitForTimeout(1500);
    await reload(a);
    await expect(box(a)).toHaveValue(/ledger and found it full of <b>soup/, slow);
    await expect(dice(a).nth(1)).toHaveAttribute('aria-pressed', 'true');
    expect(await docs(b, `${ID}.drafts`)).toEqual([]);
    await expect(b.getByText('Your line', { exact: true })).toHaveCount(0);
  });

  await step('A folds it over; B sees that line, no opener, and markup stays plain text', async () => {
    await button(a, 'Fold it over').click();
    await folded(a);
    await expect(a.getByText(/found it full of/)).toBeVisible();
    await expect(b.getByText('Turn 2 of 12')).toBeVisible(slow);
    await shot('folded-and-lobby', { settle: 900 });
    await expect(a.getByText(/found it full of/)).toHaveCount(0, { timeout: 9000 });
    await button(b, 'Add your line').click();
    await expect(b.getByText('The harbour master opened his ledger and found it full of <b>soup</b> and one apology.')).toBeVisible(slow);
    await expect(b.getByText(opener)).toHaveCount(0);
    await write(b, 'He tasted it, sighed, and wrote "needs salt" in the margin.', { die: null });
    await folded(b);
    await expect(box(a)).toBeVisible(slow);
    await expect(a.getByText('He tasted it, sighed, and wrote "needs salt" in the margin.')).toBeVisible();
    await expect(a.getByText(/found it full of/)).toHaveCount(0);
    await shot('the-pen-comes-back');
    await small('the-pen-comes-back');
  });

  await step('B is away: A keeps writing, a lifted line falls back, and B comes back to all of it', async () => {
    await lobby(b);
    await b.context().setOffline(true);
    await write(a, 'Outside, the tide came in twice by mistake.');
    await folded(a);
    await goto(a, `/f/${ID}/go/${go4}`);
    await expect(a.getByText('Your opener')).toBeVisible(slow);
    second = idOf(a);
    expect(second).not.toBe(first);
    await write(a, 'Nobody trusted the lighthouse after it started humming.');
    await folded(a);
    await lobby(a);
    await expect(a.getByText('Folded over. It comes back with the tide.')).toHaveCount(2, slow);
    await b.context().setOffline(false);
    await expect(b.getByText('Turn 4 of 12')).toBeVisible(slow);
    await expect(b.getByText('Turn 2 of 4')).toBeVisible(slow);
    await expect(b.getByText('last line only')).toHaveCount(2);
    await shot('two-on-the-line');
    // A lifts the line B is about to answer: B falls back to the one before it, and nothing says why.
    await goto(b, `/f/${ID}/m/${first}`);
    await expect(b.getByText('Outside, the tide came in twice by mistake.')).toBeVisible(slow);
    await goto(a, `/f/${ID}/m/${first}`);
    await button(a, 'Yarn options').click();
    await a.getByRole('menuitem', { name: 'My lines' }).click();
    await shot('my-lines', { only: 'a' });
    await button(a, 'Lift out turn 3').click();
    await a.getByRole('alertdialog').or(a.getByRole('dialog')).last().getByRole('button', { name: 'Lift out', exact: true }).click();
    await expect(b.getByText('Outside, the tide came in twice by mistake.')).toHaveCount(0, slow);
    await expect(b.getByText('He tasted it, sighed, and wrote "needs salt" in the margin.')).toBeVisible();
  });

  await step('no signal: the line stays put, and goes once the phone is back', async () => {
    await b.context().setOffline(true);
    await expect(dice(b)).toHaveCount(2, slow);
    await b.waitForTimeout(1500);
    await dice(b).first().click();
    await box(b).fill('A very small choir arrived by rowing boat.');
    await button(b, 'Fold it over').click();
    await expect(b.getByText(/No signal\. Your line is tucked away/).first()).toBeVisible(slow);
    await expect(box(b)).toHaveValue('A very small choir arrived by rowing boat.');
    await b.context().setOffline(false);
    await expect(async () => {
      await button(b, 'Fold it over').click({ timeout: 2000 }).catch(() => undefined);
      await expect(b.getByText(/^Folded over\./).first()).toBeVisible({ timeout: 6000 });
    }).toPass({ timeout: 60000 });
    await expect(a.getByText('A very small choir arrived by rowing boat.')).toBeVisible(slow);
  });

  await step('the short yarn: a twist in the middle, a last line, and nobody may write twice', async () => {
    await goto(b, `/f/${ID}/m/${second}`);
    await goto(a, `/f/${ID}/m/${second}`);
    await folded(a);
    const { twist } = (await matches(a)).find((m) => m.id === second).config;
    const faces = await Promise.all((await dice(b).all()).map((d) => d.getAttribute('aria-label')));
    expect(new Set(faces).size).toBe(2);
    const twistOn = async (page, t) => expect(page.getByText(twist.text)).toHaveCount(twist.turn === t ? 1 : 0);
    await twistOn(b, 2);
    if (twist.turn === 2) await shot('twist-turn', { only: 'b', fullPage: true });
    await write(b, 'It hummed in B flat, which was considered rude.');
    await expect(box(a)).toBeVisible(slow);
    await twistOn(a, 3);
    await expect(a.getByText(twist.turn === 3 ? 'Twist turn' : 'One more after this')).toBeVisible();
    if (twist.turn === 3) await shot('twist-turn', { only: 'a', fullPage: true });
    await write(a, 'So the gulls formed a committee.', { die: 1 });
    await expect(b.getByText(/^Last line\./)).toBeVisible(slow);
    await shot('last-line');
    await small('last-line');
    await write(b, 'And that is why ships now whistle back.', { last: true });
    await expect(b.getByText("It's told.")).toBeVisible(slow);
    await expect(a.getByText("It's told.")).toBeVisible(slow);
    await expect(button(b, 'Read the pages')).toHaveCount(0);
  });

  await step('B seals a title and reads at once; A is away and cannot be spoiled', async () => {
    await lobby(a);
    await expect(a.getByText("It's told. Name it.")).toBeVisible(slow);
    await a.context().setOffline(true);
    await b.getByLabel('Your title').fill('The Soggy Heist');
    await shot('title', { only: 'b' });
    await button(b, 'Seal the title').click();
    await expect(b.getByText('Your title is sealed and floating.')).toBeVisible(slow);
    await shot('sealed', { only: 'b', fullPage: true });
    await small('sealed', { only: 'b' });
    await button(b, 'Read the pages').click();
    await expect(b.getByText('Untitled, for now').first()).toBeVisible(slow);
    await b.keyboard.press('Escape');
    await a.context().setOffline(false);
    await goto(a, `/f/${ID}/m/${second}`);
    await expect(a.getByText("It's told.")).toBeVisible(slow);
    await expect(a.getByText('The Soggy Heist')).toHaveCount(0);
    await a.getByLabel('Your title').fill('Kettle Trouble');
    await button(a, 'Seal the title').click();
  });

  const stitched = 'Kettle Trouble, or The Soggy Heist';
  await step('both titles pop, both stitch, one book', async () => {
    for (const p of [a, b]) await expect(p.getByRole('radio', { name: /Stitch/ }).or(p.getByRole('button', { name: /Stitch/ })).first()).toBeVisible(slow);
    await shot('vote', { settle: 900 });
    await small('vote');
    const stitchIt = (p) => p.getByRole('radio', { name: /Stitch/ }).or(p.getByRole('button', { name: /Stitch/ })).first().click();
    await stitchIt(a);
    await expect(b.getByText(/picked this one/)).toBeVisible(slow);
    await stitchIt(b);
    for (const p of [a, b]) {
      await expect(p.getByRole('heading', { name: stitched })).toBeVisible(slow);
      await expect(p.getByText('4 lines, 2 authors, 1 twist.')).toBeVisible(slow);
      await expect(p.locator('[data-rewards]')).toBeVisible(slow);
    }
    await shot('bound', { settle: 900 });
    await small('bound');
    const [x, y] = [await docs(a, `${ID}.books`), await docs(b, `${ID}.books`)];
    expect(x).toHaveLength(1);
    expect(x[0].pages).toEqual(y[0].pages);
    expect(x[0].pages).toHaveLength(5);
    expect(x[0].title).toBe(stitched);
  });

  await step('the manuscript, a stamp, and reading it aloud', async () => {
    for (const p of [a, b]) {
      await goto(p, `/f/${ID}/b/${second}`);
      await expect(p.getByText('So the gulls formed a committee.')).toBeVisible(slow);
      await expect(p.getByText('Was called:')).toBeVisible();
      await noSideways(p);
    }
    await shot('manuscript', { fullPage: true });
    await small('manuscript');
    await b.getByRole('button', { name: /^Stamp this line: So the gulls/ }).click();
    await shot('stamp', { only: 'b' });
    await b.locator('[data-stage="StampTray"] button').first().click();
    await expect(a.getByText(/^Funniest/)).toBeVisible(slow);
    await button(b, 'Read it aloud').click();
    await button(b, 'Open the cover').click();
    await expect(b.getByRole('dialog').getByText(stitched).first()).toBeVisible(slow);
    await shot('cover', { only: 'b' });
    await b.keyboard.press('ArrowRight');
    await b.keyboard.press('ArrowRight');
    await shot('page', { only: 'b', settle: 900 });
  });

  await step('a reload changes nothing: same book, same wallets, one keepsake, one feed line', async () => {
    await a.waitForTimeout(3000);
    const before = [await wallet(a), await wallet(b)];
    for (const p of [a, b]) {
      await goto(p, `/f/${ID}/b/${second}`);
      await reload(p);
      await expect(p.getByRole('heading', { name: stitched })).toBeVisible(slow);
    }
    await a.waitForTimeout(3000);
    expect([await wallet(a), await wallet(b)]).toEqual(before);
    expect((await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.moduleId === ID)).toHaveLength(1);
    // The loose lines of the bound story are gone; those of the other yarn are not.
    await expect(async () => {
      const left = await docs(a, `${ID}.lines`);
      expect(left.filter((l) => l.m === second)).toEqual([]);
      expect(left.filter((l) => l.m === first).length).toBeGreaterThan(0);
    }).toPass(slow);
    await lobby(a);
    await expect(a.getByText('1 book · 4 lines between you.')).toBeVisible(slow);
    await lobby(b);
    await a.getByText('1 book · 4 lines between you.').scrollIntoViewIfNeeded();
    await shot('lobby-with-a-shelf', { fullPage: true });
    await small('lobby');
  });

  await step('a yarn drifts off, a book is removed, and neither comes back', async () => {
    await goto(a, `/f/${ID}/m/${first}`);
    await goto(b, `/f/${ID}/m/${first}`);
    await button(b, 'Yarn options').click();
    await b.getByRole('menuitem', { name: 'Let it drift' }).click();
    await b.getByRole('alertdialog').or(b.getByRole('dialog')).last().getByRole('button', { name: 'Let it drift', exact: true }).click();
    for (const p of [a, b]) await expect(p.getByText('This yarn drifted off.')).toBeVisible(slow);
    await expect(async () => expect((await matches(a)).find((m) => m.id === first).status).toBe('finished')).toPass(slow);
    await goto(a, `/f/${ID}/b/${second}`);
    await button(a, 'Book options').click();
    await a.getByRole('menuitem', { name: 'Remove this book' }).click();
    await button(a, 'Remove the book').click();
    for (const p of [a, b]) {
      await lobby(p);
      await reload(p);
      await expect(p.getByText('Nothing on the line yet')).toBeVisible(slow);
    }
    await expect(async () => expect((await docs(a, 'party-play-kit.keepsakes')).filter((k) => k.moduleId === ID)).toEqual([])).toPass(slow);
  });
}
