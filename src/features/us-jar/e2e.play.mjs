// Two phones and one jar (spec section 10, items 11–13, 15, 16, 20).
//   node scripts/play.mjs us-jar                 --theme dark | --w 360 | --reduced-motion
export const timeout = 600;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DEMO = '/src/kits/us-common-kit/dev/demo.html?only=thanks';
const PURSE = '/f/meta-services-demo';

export default async function ({ a, b, shot, step, expect, open, goto, reload, ready, allowErrors, log }) {
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const sheet = (p) => p.getByRole('dialog');
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const drop = async (p, text, { hold = false, current } = {}) => {
    await btn(p, 'Drop in a thank-you').click();
    await p.getByLabel('Your thank-you').fill(text);
    if (current) await p.getByRole('button', { name: new RegExp(`^${current}:`) }).click();
    if (hold) await p.getByRole('radio', { name: 'Save for jar day' }).or(p.getByRole('button', { name: 'Save for jar day' })).first().click();
    await btn(p, 'Drop it in').click();
    await expect(p.getByLabel('Your thank-you')).toHaveCount(0);
  };
  const setJarDay = async (p, weekday) => {
    await btn(p, 'Jar settings').click();
    await sheet(p).getByRole('button', { name: /^Jar day:/ }).click();
    const profile = p.getByRole('dialog').filter({ hasText: 'You two' });
    await profile.getByRole('group', { name: 'Jar day' }).or(profile.getByRole('radiogroup', { name: 'Jar day' })).first().locator(`[aria-label="${weekday}"]`).first().click();
    await profile.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(profile).toHaveCount(0);
    await sheet(p).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(sheet(p)).toHaveCount(0);
  };
  const pearls = async (p) => {
    await goto(p, PURSE);
    await p.waitForTimeout(1200);
    return Number((await p.getByTestId('pearls').innerText()).replace(/\D/g, ''));
  };
  const today = DAYS[await a.evaluate(() => new Date().getDay())];
  const tomorrow = DAYS[(DAYS.indexOf(today) + 1) % 7];

  let before = 0;
  await step('the purse before we start', async () => {
    before = await pearls(a);
    await open(a, '/');
  });

  await step('an empty jar invites, and nothing scrolls sideways', async () => {
    for (const p of [a, b]) {
      await expect(p.getByText('Empty for now. Three words is plenty.')).toBeVisible();
      await expect(p.getByRole('img', { name: 'The jar is empty' })).toBeVisible();
      await fits(p);
    }
  });
  await shot('home-empty');

  await step('A makes tomorrow jar day and tucks a note away: B learns only that something is there', async () => {
    await setJarDay(a, tomorrow);
    await expect(b.getByText(`Jar day is ${tomorrow}`)).toBeVisible();
    await drop(a, 'You sang in the car park and I needed it', { hold: true, current: 'Cheered' });
    await expect(b.getByText("Something's tucked in for jar day.")).toBeVisible();
    await expect(b.locator('[data-tray]')).toHaveCount(0);
    await expect(b.getByRole('img', { name: 'The jar has glass in it' })).toBeVisible();
    expect(await b.locator('body').innerText()).not.toMatch(/car park|Cheered/);
    await a.getByRole('button', { name: /^Yours in the jar/ }).click();
    await expect(sheet(a).getByText('You sang in the car park and I needed it')).toBeVisible();
    await expect(sheet(a).getByText('for jar day')).toBeVisible();
  });
  await shot('yours-and-tucked-in');

  await step('A changes jar day to today and B sees it', async () => {
    await sheet(a).getByRole('button', { name: 'Close', exact: true }).click();
    await setJarDay(a, today);
    for (const p of [a, b]) await expect(p.getByText("It's jar day").first()).toBeVisible();
    await expect(b.getByText("Something's tucked in for jar day.")).toBeVisible();
  });

  await step('A writes: a spark fills an empty field, never a full one; the glass takes the colour', async () => {
    await btn(a, 'Drop in a thank-you').click();
    const field = a.getByLabel('Your thank-you');
    await expect(btn(a, 'Drop it in')).toBeDisabled();
    await a.locator('[data-starters] button').first().click();
    const stem = await field.inputValue();
    expect(stem.length).toBeGreaterThan(5);
    await a.locator('[data-starters] button').nth(1).click();
    expect(await field.inputValue()).toBe(stem);
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      for (const t of await a.locator('[data-starters] button').allInnerTexts()) seen.add(t);
      await btn(a, 'Other ideas').click();
    }
    expect(seen.size).toBe(24);
    await field.fill('Thanks for the tea');
    await a.getByRole('button', { name: /^Carried:/ }).click();
    await expect(a.locator('[data-preview="carried"]')).toBeVisible();
    await fits(a);
  });
  await shot('composer');

  await step('it lands in B\'s tray as plain frosted glass, with no words', async () => {
    await btn(a, 'Drop it in').click();
    await expect(b.locator('[data-tray] button')).toHaveCount(1);
    expect(await b.locator('body').innerText()).not.toMatch(/tea|Carried/);
  });
  await shot('home-for-you', { settle: 500 });

  await step('B turns it over, reads it, reacts and answers', async () => {
    await b.locator('[data-tray] button').click();
    await expect(btn(sheet(b), 'Turn it over')).toBeVisible();
    await btn(sheet(b), 'Turn it over').click();
    await expect(sheet(b).getByText('Thanks for the tea')).toBeVisible();
    await expect(sheet(b).getByText('Carried')).toBeVisible();
    await expect(sheet(b).getByRole('group', { name: 'Say something back' })).toBeVisible();
  });
  await shot('reveal', { settle: 700 });
  await step('and A sees it land, with the reaction', async () => {
    await btn(sheet(b), 'React').click();
    await sheet(b).getByRole('group', { name: 'Choose a reaction' }).getByText('🫶').click();
    await sheet(b).getByRole('group', { name: 'Say something back' }).getByRole('button').first().click();
    await expect(sheet(b).getByText(/^You said:/)).toBeVisible();
    await btn(sheet(b), 'Keep this one').click();
    await expect(btn(sheet(b), 'Kept')).toBeVisible();
    await expect(a.getByText('Just landed')).toBeVisible();
    await expect(a.getByRole('button', { name: /reaction 🫶/ })).toBeVisible();
    await btn(sheet(b), 'Close').click();
    await expect(sheet(b)).toHaveCount(0);
    await expect(b.locator('[data-tray]')).toHaveCount(0);
  });
  await shot('just-landed', { settle: 500 });

  await step('the giver sees the piece, its kept rim and no keep button', async () => {
    await a.getByRole('button', { name: /reaction 🫶/ }).click();
    await expect(sheet(a).getByText('Thanks for the tea')).toBeVisible();
    await expect(sheet(a).getByRole('button', { name: /Keep this one|Kept/ })).toHaveCount(0);
    await expect(a.locator('[data-kept]')).toHaveCount(1);
  });
  await shot('mosaic-note', { settle: 400 });
  await step('closing it leaves the mosaic; back leads home', async () => {
    await btn(sheet(a), 'Close').click();
    await expect(a).toHaveURL(/\/mosaic$/);
    await btn(a, 'Back').click();
    await expect(btn(a, 'Drop in a thank-you')).toBeVisible();
  });

  await step('a stamp from elsewhere arrives as a chip, and "Say more" carries its subject into a note', async () => {
    await goto(a, DEMO);
    await a.locator('[data-job="theirs"]').getByRole('button', { name: 'I saw that' }).click();
    await a.locator('[data-job="theirs"]').getByRole('button', { name: 'Add a current' }).click();
    await a.locator('[data-job="theirs"]').getByRole('button', { name: /^Steadied:/ }).click();
    await expect(b.getByRole('button', { name: /^Turn over a chip from/ })).toBeVisible();
    await a.locator('[data-job="theirs"]').getByRole('button', { name: /Seen/ }).click();
    await a.locator('[data-job="theirs"]').getByRole('button', { name: 'Say more' }).click();
    await a.waitForTimeout(600);
    await open(a, '/new');
    await expect(a.getByText('fixed the shelf')).toBeVisible();
    await expect(a.locator('[data-preview="steadied"]')).toBeVisible();
    await a.getByRole('radio', { name: 'Three small parts' }).or(btn(a, 'Three small parts')).first().click();
    await a.getByLabel('What it meant to me').fill('I could stop worrying about it');
    await a.getByRole('radio', { name: 'Save for jar day' }).or(btn(a, 'Save for jar day')).first().click();
    await expect(a.getByText("Goes into today's tip-out")).toBeVisible();
  });
  await shot('composer-parts');
  await step('the handoff is used up once it is sent', async () => {
    await btn(a, 'Drop it in').click();
    // Sending leads back to where "Say more" was tapped, here the kit's demo page.
    await expect(a.getByLabel('What it meant to me')).toHaveCount(0);
    await expect(b.getByText("Something's tucked in for jar day.")).toBeVisible();
    await open(a, '/new');
    await expect(a.getByLabel('What it meant to me')).toHaveValue('');
    await expect(a.getByText('fixed the shelf')).toHaveCount(0);
    await btn(a, 'Back').click();
    await expect(btn(a, 'Drop in a thank-you')).toBeVisible();
    // Back to the quick shape for the notes that follow.
    await btn(b, 'Drop in a thank-you').click();
    await expect(b.getByLabel('Your thank-you')).toBeVisible();
    await btn(b, 'Back').click();
  });

  await step('B tucks two in for A; no words show', async () => {
    await drop(b, 'You waited up for my train', { hold: true });
    await drop(b, 'The terrible owl impression', { hold: true, current: 'Played with' });
    await expect(btn(a, 'Tip out the jar')).toBeVisible();
    expect(await a.locator('body').innerText()).not.toMatch(/train|owl/);
  });

  await step('B goes to the jar first, and A is asked to join', async () => {
    await btn(b, 'Tip out the jar').click();
    await expect(b.getByText("There's glass in here for you.")).toBeVisible();
    await expect(b.getByRole('button', { name: /over, \d of 3 left today/ })).toBeVisible();
    await expect(a.getByText(/is at the jar$/)).toBeVisible();
  });
  await shot('rim-alone-and-join');
  await step('both at the rim', async () => {
    await btn(a, 'Join them').click();
    for (const p of [a, b]) {
      await expect(p.getByText("You're both here.")).toBeVisible();
      await expect(btn(p, 'Tip it out together')).toBeVisible();
      await expect(p.locator('[data-partner-otter]')).toBeVisible();
      await fits(p);
    }
  });
  await shot('rim-together');

  const card = (p, text) => p.locator('[data-face="up"]').filter({ hasText: text });
  await step('A tips; B\'s phone pours by itself; one piece each to turn over', async () => {
    await btn(a, 'Tip it out together').click();
    for (const p of [a, b]) {
      await expect(p.locator('[data-column]')).toBeVisible({ timeout: 10_000 });
      await expect(p.getByRole('button', { name: /^Turn over a piece from/ })).toHaveCount(1);
      await expect(p.getByText(/'s to turn over$/).first()).toBeVisible();
    }
    expect(await a.locator('[data-column]').innerText()).not.toMatch(/train|owl|worrying/);
    expect(await b.locator('[data-column]').innerText()).not.toMatch(/train|owl|worrying/);
  });
  await shot('pouring');

  await step('A turns one over; B sees it within two seconds; the Pearl drops on both', async () => {
    await a.getByRole('button', { name: /^Turn over a piece from/ }).click();
    const at = Date.now();
    await expect(card(b, 'You waited up for my train')).toBeVisible({ timeout: 2500 });
    log(`the other phone showed it after ${Date.now() - at} ms (measured from outside the browsers)`);
    await expect(card(a, 'You waited up for my train')).toBeVisible();
    for (const p of [a, b]) await expect(p.getByText('Opened together')).toBeVisible();
  });
  await shot('opened-together', { settle: 500 });

  await step('reloading in the middle comes back to the same table', async () => {
    await reload(b);
    await expect(card(b, 'You waited up for my train')).toBeVisible();
    await expect(b.getByText('Opened together')).toBeVisible();
    await expect(b.getByRole('button', { name: /^Turn over a piece from/ })).toHaveCount(1);
    await expect(btn(b, 'Gather them up')).toHaveCount(0);
  });

  await step('the rest is turned over, and B gathers the chips last', async () => {
    await b.getByRole('button', { name: /^Turn over a piece from/ }).click();
    await expect(card(a, 'I could stop worrying about it')).toBeVisible();
    await btn(b, 'Gather them up').click();
    await expect(b.getByText(/saw:/)).toBeVisible();
    await expect(a.getByRole('button', { name: /^Turn over a piece from/ })).toHaveCount(1);
    await a.getByRole('button', { name: /^Turn over a piece from/ }).click();
    for (const p of [a, b]) {
      await expect(card(p, 'The terrible owl impression')).toBeVisible();
      await expect(p.locator('[data-closing]').getByText('4 new pieces in the mosaic')).toBeVisible();
      await fits(p);
    }
    await b.locator('[data-closing]').scrollIntoViewIfNeeded();
    await btn(a, 'A little joy', false).click();
  });
  await shot('closing', { settle: 300 });

  await step('the mosaic is the same on both phones, tile for tile', async () => {
    const tiles = [];
    for (const p of [a, b]) {
      await p.locator('[data-closing]').getByRole('button', { name: 'See the mosaic' }).click();
      await expect(p.locator('[data-piece]')).toHaveCount(5);
      await expect(p.getByText('5 pieces · 1 jar day')).toBeVisible();
      tiles.push(await p.locator('[data-piece]').evaluateAll((els) => els.map((el) => [el.dataset.piece, el.querySelector('polygon').getAttribute('points')])));
      await fits(p);
    }
    expect(tiles[0]).toEqual(tiles[1]);
  });
  await shot('mosaic', { settle: 1300 });

  await step('a tap finds the nearest piece; the list has them all', async () => {
    await b.getByRole('button', { name: /^Thank-you from .*Carried/ }).focus();
    await b.keyboard.press('Enter');
    await expect(sheet(b).getByText('Thanks for the tea')).toBeVisible();
    await btn(sheet(b), 'Kept').click();
    await expect(btn(sheet(b), 'Keep this one')).toBeVisible();
    await btn(sheet(b), 'Close').click();
    await expect(a.locator('[data-kept]')).toHaveCount(0);
    await a.getByRole('radio', { name: 'List' }).or(btn(a, 'List')).first().click();
    await expect(a.getByText('Thanks for the tea')).toBeVisible();
    await expect(a.getByText(/^You saw: .* fixed the shelf$/)).toBeVisible();
  });
  await shot('mosaic-list');

  await step('one Pearl, one feed line, however often the screen is opened again', async () => {
    await open(b, '/pour/today');
    await expect(b.getByText('Opened together')).toBeVisible();
    const after = await pearls(a);
    expect(after).toBe(before + 1);
    await expect(a.getByText(/tipped out the jar/)).toHaveCount(1);
    await open(a, '/');
  });

  await step('every address lands somewhere sensible from cold', async () => {
    const id = await (async () => {
      await open(b, '/mosaic');
      return b.locator('[data-piece]').first().getAttribute('data-piece');
    })();
    await open(b, `/note/${id}`);
    await expect(sheet(b).getByText('Thanks for the tea')).toBeVisible();
    for (const [from, to] of [['/note/nothing-here', /\/mosaic$/], ['/pane/0', /\/mosaic$/], ['/jar/main', /\/us-jar\/?$/], ['/pour/2020-01-01', /\/us-jar\/?$/], ['/elsewhere', /\/us-jar\/?$/]]) {
      await open(b, from);
      await expect(b).toHaveURL(to, { timeout: 12_000 });
    }
    await open(b, '/');
  });

  allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch|WebSocket|Failed to load resource/);
  await step('offline, A still gives and turns over; it all arrives later', async () => {
    await drop(b, 'Quick one before you go under');
    await expect(a.locator('[data-tray] button')).toHaveCount(1);
    await a.context().setOffline(true);
    await a.locator('[data-tray] button').click();
    await btn(sheet(a), 'Turn it over').click();
    await expect(sheet(a).getByText('Quick one before you go under')).toBeVisible();
    await btn(sheet(a), 'Close').click();
    await expect(sheet(a)).toHaveCount(0);
    await btn(a, 'Drop in a thank-you').click();
    await a.getByRole('radio', { name: 'Quick' }).or(btn(a, 'Quick')).first().click();
    await a.getByLabel('Your thank-you').fill('Written under water');
    await btn(a, 'Drop it in').click();
    await expect(a.getByRole('button', { name: /^Yours in the jar/ })).toBeVisible();
    await expect(a.locator('[data-pending="true"]').first()).toBeVisible();
  });
  await shot('offline');
  await step('back online, B gets both', async () => {
    await a.context().setOffline(false);
    await expect(b.locator('[data-tray] button')).toHaveCount(1, { timeout: 45_000 });
    await b.getByRole('button', { name: /Our mosaic/ }).click();
    await expect(b.locator('[data-piece]')).toHaveCount(6);
    await ready(a);
    await expect(a.locator('[data-pending="true"]')).toHaveCount(0, { timeout: 30_000 });
  });
  await shot('back-online');

  await step('360 px wide, one phone in Night Cove, one with reduced motion', async () => {
    await a.emulateMedia({ colorScheme: 'dark' });
    await b.emulateMedia({ reducedMotion: 'reduce' });
    for (const p of [a, b]) await p.setViewportSize({ width: 360, height: 740 });
    await drop(a, 'One for the small screen', { hold: true });
    for (const [sub, name] of [['/', 'narrow-home'], ['/new', 'narrow-composer'], ['/pour/today', 'narrow-pour'], ['/mosaic', 'narrow-mosaic']]) {
      for (const p of [a, b]) {
        await open(p, sub);
        await p.waitForTimeout(700);
        await fits(p);
      }
      const loops = await b.evaluate(() => document.getAnimations().filter((x) => x.effect?.getComputedTiming().iterations === Infinity && x.playState === 'running').length);
      expect(loops).toBe(0);
      await shot(name);
    }
  });
}
