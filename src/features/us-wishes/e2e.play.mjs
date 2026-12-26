// Two phones: a dream from sky to scrapbook, a secret that stays one, and a story told on purpose.
export const timeout = 900;

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

export default async function ({ a, b, shot, step, expect, open, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /ERR_NETWORK/, /WebSocket connection/, /Failed to load resource/);
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const item = (p, name) => p.getByRole('menuitem', { name, exact: true });
  const row = (p, text) => p.locator('[data-row]').filter({ hasText: text });
  const info = (p) => p.evaluate(async () => {
    const { session } = await import('/src/core/sdk/index.ts');
    const { me } = session.get();
    return { id: me.id, name: me.name };
  });
  const [A, B] = [await info(a), await info(b)];
  const docs = (p, coll) => p.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, coll);
  const held = async (p, coll) => JSON.stringify(await docs(p, coll));
  /** Everything both of us can see that a gift could leave a trace in. */
  const SHARED = ['core.wallet', 'core.caps', `core.activity.${new Date().toISOString().slice(0, 7)}`, 'core.stats', 'core.inbox', 'us-common-kit.marks', 'us-common-kit.profile', 'us-common-kit.keepsakes', 'us-wishes.gifts'];
  const traces = async (p) => (await Promise.all(SHARED.map(async (c) => {
    const all = await docs(p, c);
    // My own phone tidies my own inbox when I read their list; what matters is what is addressed to them.
    return JSON.stringify(c === 'core.inbox' ? all.filter((d) => d.data.to === B.id) : all);
  }))).join('\n');
  const count = async (p, coll, kind) => (await docs(p, coll)).filter((d) => JSON.stringify(d.data).includes(kind)).length;
  const inbox = async (p, who, key) => (await docs(p, 'core.inbox')).filter((d) => JSON.stringify(d).includes(key) && JSON.stringify(d).includes(who));
  const purse = async () => {
    const [w] = await docs(b, 'core.wallet');
    return { shells: w?.data.shells ?? 0, pearls: w?.data.pearls ?? 0, xp: w?.data.xp ?? 0 };
  };
  const fold = (p, title) => p.locator('summary').filter({ hasText: title });
  const addDream = async (p, title) => {
    await p.getByRole('textbox', { name: 'Add a dream' }).fill(title);
    await btn(p, 'Add').click();
    await expect(row(p, title)).toBeVisible();
  };
  const setHidden = (p, hidden) => p.evaluate((h) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const text = (p) => p.evaluate(() => document.documentElement.outerHTML);
  const lift = async (p) => {
    await btn(p, 'Lift the lid').click();
    await expect(p.locator('[data-lid="closed"]')).toHaveCount(0);
  };

  await step('an empty sky offers a spark, and one tap puts a star up on both phones', async () => {
    await open(a, '/');
    await open(b, '/');
    await expect(a.getByText('Nothing up there yet.', { exact: false })).toBeVisible();
    await shot('empty-sky');
    await addDream(a, 'Stay up for a meteor shower');
    await expect(row(b, 'Stay up for a meteor shower')).toBeVisible({ timeout: 10_000 });
    await a.locator('[data-sparks] button').first().waitFor({ state: 'detached' });
  });

  await step('a pasted list becomes several dreams, and a comma splits nothing', async () => {
    await a.getByRole('textbox', { name: 'Add a dream' }).focus();
    await a.evaluate(() => {
      const data = new DataTransfer();
      data.setData('text', 'Learn to fold dumplings, slowly\nSleep in a lighthouse');
      document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(a.locator('[data-row]')).toHaveCount(3);
    await expect(row(b, 'Learn to fold dumplings, slowly')).toBeVisible({ timeout: 10_000 });
  });

  await step('me too makes a double star on both phones, and the order is the same after a move', async () => {
    await addDream(b, 'Swim before breakfast');
    await row(b, 'Sleep in a lighthouse').getByRole('button').first().click();
    await btn(b, 'Me too').click();
    await expect(btn(b, "I'm in ✓")).toBeVisible();
    await b.waitForTimeout(700);
    await shot('dream-detail');
    await open(b, '/');
    await expect(row(a, 'Sleep in a lighthouse').getByRole('img', { name: `You and ${B.name} both want this` })).toBeVisible({ timeout: 10_000 });
    await btn(a, 'More for Sleep in a lighthouse').click();
    await item(a, 'Move to top').click();
    const order = (p) => p.locator('[data-row]').evaluateAll((all) => all.map((el) => el.dataset.row).join());
    await expect.poll(async () => (await order(a)) === (await order(b)), { timeout: 10_000 }).toBe(true);
    await a.waitForTimeout(900);
    await shot('someday');
  });

  await step('one star comes down', async () => {
    await btn(a, 'What about this one?').click();
    await a.waitForTimeout(700);
    await shot('spotlight');
    await btn(a, 'Another one').click();
    await btn(a, 'Leave it up there').click();
    await btn(b, 'Need a spark?').click();
    await b.waitForTimeout(500);
    await shot('sparks');
    await b.keyboard.press('Escape');
  });

  await step('one stamp keeps it and asks the other; no Pearl yet', async () => {
    await row(a, 'Stay up for a meteor shower').getByRole('button').first().click();
    await btn(a, 'We did it!').click();
    await a.getByLabel('One line to remember it by').fill('You fell asleep at eleven.');
    await a.getByLabel('Add a photo').setInputFiles({ name: 'sky.png', mimeType: 'image/png', buffer: PNG });
    await a.waitForTimeout(800);
    await shot('done-form');
    await btn(a, 'Put it in the stars').click();
    await expect(a.locator('[data-celebration="one"]')).toBeVisible({ timeout: 15_000 });
    await a.waitForTimeout(1500);
    await shot('made-real');
    await btn(a, 'Lovely').click();
    await expect(a.locator('[data-done]')).toBeVisible();
    expect(await count(a, 'us-common-kit.keepsakes', 'meteor shower')).toBe(1);
    expect(await count(a, 'us-common-kit.marks', 'dream.done')).toBe(0);
    await expect.poll(async () => (await inbox(b, B.id, 'us-wishes:done:')).length, { timeout: 10_000 }).toBe(1);
  });

  await step('the second stamp makes it both of ours, and pays once', async () => {
    await expect(b.locator('[data-asked]')).toBeVisible({ timeout: 10_000 });
    await shot('were-you-there');
    const before = await purse();
    await btn(b, 'I was there too').click();
    await b.getByLabel('One line to remember it by').fill('I was resting my eyes.');
    await btn(b, 'Put it in the stars').click();
    await expect(b.locator('[data-celebration="pair"]')).toBeVisible({ timeout: 15_000 });
    await b.waitForTimeout(1500);
    await shot('both-stamped');
    await btn(b, 'Lovely').click();
    await expect(b.getByText('You fell asleep at eleven.', { exact: false })).toBeVisible();
    await expect(a.getByText('I was resting my eyes.', { exact: false })).toBeVisible({ timeout: 10_000 });
    await a.waitForTimeout(2500);
    await shot('done-dream');
    await expect.poll(async () => (await purse()).pearls - before.pearls, { timeout: 15_000 }).toBe(1);
    const after = await purse();
    expect({ shells: after.shells - before.shells, xp: after.xp - before.xp }).toEqual({ shells: 6, xp: 10 });
    expect(await count(b, 'us-common-kit.marks', 'dream.done')).toBe(1);
    expect((await docs(b, SHARED[2])).filter((d) => JSON.stringify(d.data).includes('made a Someday happen'))).toHaveLength(1);
    const keeps = (await docs(b, 'us-common-kit.keepsakes')).filter((d) => JSON.stringify(d.data).includes('meteor shower'));
    expect(keeps).toHaveLength(1);
    expect(keeps[0].data.by).toBe('both');
    expect(Object.keys(keeps[0].data.sides)).toHaveLength(2);
    const paid = await held(a, 'core.wallet');
    await reload(a);
    await a.waitForTimeout(2000);
    expect(await held(a, 'core.wallet')).toBe(paid);
    await open(a, '/made');
    await expect(a.getByText('1 dream made real')).toBeVisible();
    await a.waitForTimeout(400);
    await shot('constellation');
  });

  await step('a wishlist with three hints, and a fourth asks to swap', async () => {
    await open(b, '/lists/mine');
    for (const w of ['A coat with deep pockets', 'Good socks, the long kind', 'A tiny teapot', 'New watercolours']) {
      await b.getByRole('textbox', { name: 'Add a wish' }).fill(w);
      await btn(b, 'Add').click();
      await expect(row(b, w)).toBeVisible();
    }
    for (const w of ['A tiny teapot', 'New watercolours', 'A coat with deep pockets']) await btn(b, `Hint hint: ${w}`).click();
    await btn(b, 'Hint hint: Good socks, the long kind').click();
    await expect(b.getByText('Three hints at a time keeps them juicy. Swap one?')).toBeVisible();
    await b.waitForTimeout(400);
    await shot('swap-hints');
    await btn(b, 'Swap out A coat with deep pockets').click();
    await expect(b.locator('[aria-pressed="true"][aria-label^="Hint hint"]')).toHaveCount(3);
    await btn(b, 'Edit A tiny teapot').click();
    await b.getByLabel('Note').fill('Green if they have it, for one cup');
    await btn(b, 'A nice treat').click();
    await b.getByLabel('Where to find it').fill('The potter on Mill Lane');
    await b.waitForTimeout(400);
    await shot('wish-sheet');
    await btn(b, 'Save').click();
  });

  const bWishes = () => b.locator('main').first().innerText();
  let clean;
  let list;
  await step('the secret: marked, planned, budgeted, wrapped, removed, restored, and nothing moves over there', async () => {
    const today = new Date();
    const soon = new Date(today.getTime() + 20 * 86_400_000).toISOString().slice(0, 10);
    await a.evaluate(async ({ day, who }) => {
      const { saveKeyDate } = await import('/src/kits/us-common-kit/index.ts');
      await saveKeyDate({ kind: 'birthday', title: 'The big birthday', day, yearly: true, noYear: true, who, emoji: '🎂' });
    }, { day: soon, who: B.id });
    await open(a, '/lists/theirs');
    await expect(a.locator('[data-wish]')).toHaveCount(4, { timeout: 10_000 });
    await a.waitForTimeout(900);
    await shot('their-list');
    // Whatever Wishes itself had left to say is said now, so that anything after this would be a leak.
    await setHidden(a, true);
    await setHidden(b, true);
    await a.waitForTimeout(2500);
    await setHidden(a, false);
    await setHidden(b, false);
    await b.waitForTimeout(1000);
    clean = await traces(b);
    list = await bWishes();

    const wish = a.locator('[data-wish]').filter({ hasText: 'A tiny teapot' });
    await wish.getByRole('button', { name: "I'm on it" }).click();
    await expect(a.getByText("Your secret's safe")).toBeVisible();
    await a.waitForTimeout(400);
    await shot('secret-safe');
    await btn(a, 'Good').click();
    await wish.getByRole('button', { name: 'Make a plan' }).click();
    await expect(a.locator('[data-lid="closed"]')).toBeVisible();
    expect(await text(a)).not.toContain('tiny teapot');
    await shot('closed-chest');
    await lift(a);
    await expect(a.getByLabel('Idea')).toHaveValue('A tiny teapot');
    await expect(a.getByLabel('Notes')).toHaveValue(/Mill Lane/);
    await a.getByLabel('Budget').fill('24.50');
    await a.getByLabel('Why this one?').fill('You always make too much tea for one.');
    await a.getByLabel('For', { exact: true }).selectOption({ index: 1 });
    await a.waitForTimeout(500);
    await shot('new-idea');
    // The page is hidden halfway through: the lid falls, and the words are still there afterwards.
    await setHidden(a, true);
    await expect(a.locator('[data-lid="closed"]')).toBeVisible();
    expect(await text(a)).not.toContain('too much tea');
    await setHidden(a, false);
    await lift(a);
    await expect(a.getByLabel('Why this one?')).toHaveValue('You always make too much tea for one.');
    await btn(a, 'Tuck it away').click();
    await open(a, '/stash');
    await lift(a);
    await expect(a.locator('[data-coming-up="20"]')).toContainText('A tiny teapot');
    await a.waitForTimeout(600);
    await shot('open-chest');
    await a.getByRole('button', { name: /A tiny teapot/ }).click();
    await a.getByRole('radio', { name: 'Got it' }).click();
    await a.getByRole('radio', { name: 'Wrapped' }).click();
    await expect(a.locator('[data-parcel="wrapped"]')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('wrapped-idea');
    await btn(a, 'More').click();
    await item(a, 'Remove').click();
    await btn(a, 'Undo').click();
    await expect(a.getByRole('button', { name: /A tiny teapot/ })).toBeVisible();
    await a.waitForTimeout(1500);

    expect(await traces(b)).toBe(clean);
    expect(await bWishes()).toBe(list);
    await reload(b);
    expect(await held(b, 'us-wishes.stash')).toBe('[]');
    expect(await held(b, 'us-wishes.onit')).toBe('[]');
    expect(await held(b, 'us-wishes.drafts')).not.toContain('teapot');
    expect(await held(a, 'us-wishes.stash')).toContain('A tiny teapot');
  });

  await step('given, and kept between me and the chest: still nothing', async () => {
    await a.getByRole('button', { name: /A tiny teapot/ }).click();
    await a.getByRole('radio', { name: 'Given' }).click();
    await expect(a.getByText('You gave it.')).toBeVisible();
    await btn(a, 'Next').click();
    await a.waitForTimeout(500);
    await shot('tell-the-story');
    await btn(a, 'Keep it between me and the chest').click();
    await fold(a, 'Given').click();
    await expect(a.getByText('Between you and the chest')).toBeVisible();
    await a.waitForTimeout(1500);
    expect(await traces(b)).toBe(clean);
    expect(await held(b, 'us-wishes.stash')).toBe('[]');
  });

  await step('the story is told on purpose, once, and holds only what was shown', async () => {
    await btn(a, `Show ${B.name} the story`).click();
    await a.getByLabel('The thought behind it').fill('You always make too much tea for one.\nNow you can make exactly enough.');
    await btn(a, `Show ${B.name} the story`).click();
    await a.waitForTimeout(400);
    await shot('unwrapped-it');
    await btn(a, 'Yes, show them').dblclick();
    await expect(a.locator('[data-gift]')).toBeVisible({ timeout: 10_000 });
    await expect.poll(async () => (await docs(b, 'us-wishes.gifts')).length, { timeout: 10_000 }).toBe(1);
    const card = JSON.stringify(await docs(b, 'us-wishes.gifts'));
    for (const secret of ['24', '2450', 'budget', 'notes', 'wishId', 'Mill Lane']) expect(card.includes(`"${secret}`) || (secret === 'Mill Lane' && card.includes(secret))).toBe(false);
    expect(await count(b, 'us-common-kit.keepsakes', 'A tiny teapot')).toBe(1);
    expect(await count(b, 'us-common-kit.marks', 'gift.given')).toBe(1);
    await expect.poll(async () => (await inbox(b, B.id, 'us-wishes:gift:')).length, { timeout: 10_000 }).toBe(1);
    const [{ id }] = await docs(b, 'us-wishes.gifts');
    await open(b, `/gift/${id}`);
    await expect(btn(b, 'Unwrap the story')).toBeVisible();
    await b.waitForTimeout(300);
    await shot('wrapped-story');
    await btn(b, 'Unwrap the story').click();
    await b.waitForTimeout(1800);
    await shot('unwrapped-story');
    await expect(b.getByText('Now you can make exactly enough.')).toBeVisible();
    await btn(b, 'Add my side').click();
    await b.getByLabel('One line').fill('I cried into the good cup.');
    await btn(b, 'Save').click();
    await expect(a.getByText('I cried into the good cup.', { exact: false })).toBeVisible({ timeout: 10_000 });
    await reload(b);
    await expect(btn(b, 'Unwrap the story')).toHaveCount(0);
    await open(b, '/lists/mine');
    await fold(b, 'Came true').click();
    await expect(b.getByText('A tiny teapot')).toBeVisible();
  });

  await step('offline: a dream and a secret both keep, and arrive where they should', async () => {
    await open(a, '/');
    await open(b, '/');
    await a.context().setOffline(true);
    await addDream(a, 'Cook one dish from every coast');
    await addDream(a, 'Dance in the kitchen on a Tuesday');
    await a.getByRole('tab', { name: 'Stash' }).click();
    await lift(a);
    await btn(a, 'Add an idea').click();
    await a.getByLabel('Idea').fill('A kite shaped like a ray');
    await btn(a, 'Tuck it away').click();
    await expect(a.getByRole('button', { name: /A kite shaped/ })).toBeVisible();
    await a.context().setOffline(false);
    await expect(row(b, 'Dance in the kitchen on a Tuesday')).toBeVisible({ timeout: 30_000 });
    await expect(row(b, 'Cook one dish from every coast')).toBeVisible();
    expect(await held(b, 'us-wishes.stash')).toBe('[]');
  });

  await step('both offline: the same dream stamped twice is one memory and one Pearl, and the lists agree', async () => {
    const before = await purse();
    const title = 'Swim at first light';
    await addDream(b, title);
    await expect(row(a, title)).toHaveCount(0); // a is in the stash
    await open(a, '/');
    await expect(row(a, title)).toBeVisible({ timeout: 10_000 });
    for (const p of [a, b]) await p.context().setOffline(true);
    for (const [p, line, mine] of [[a, 'It was freezing.', 'Map every good bench'], [b, 'It was perfect.', 'Bake a bread with a name']]) {
      await addDream(p, mine);
      await row(p, title).getByRole('button').first().click();
      await btn(p, 'We did it!').click();
      await p.getByLabel('One line to remember it by').fill(line);
      await btn(p, 'Put it in the stars').click();
      await expect(p.locator('[data-celebration="one"]')).toBeVisible({ timeout: 15_000 });
      await btn(p, 'Lovely').click();
      await expect(p.locator('[data-done]')).toBeVisible();
    }
    for (const p of [a, b]) await p.context().setOffline(false);
    const mark = (p) => docs(p, 'us-common-kit.keepsakes').then((all) => all.filter((d) => d.data.title === title));
    await expect.poll(async () => (await mark(b))[0]?.data.by, { timeout: 40_000 }).toBe('both');
    await expect.poll(async () => Object.keys((await mark(a))[0]?.data.sides ?? {}).length, { timeout: 15_000 }).toBe(2);
    expect(await mark(b)).toHaveLength(1);
    await expect.poll(async () => (await purse()).pearls - before.pearls, { timeout: 20_000 }).toBe(1);
    await b.waitForTimeout(3000);
    expect((await purse()).pearls - before.pearls).toBe(1);
    await open(a, '/');
    await open(b, '/');
    await expect(row(a, 'Bake a bread with a name')).toBeVisible({ timeout: 10_000 });
    await expect(row(b, 'Map every good bench')).toBeVisible({ timeout: 10_000 });
    const order = (p) => p.locator('[data-row]').allInnerTexts();
    await expect.poll(async () => JSON.stringify(await order(a)) === JSON.stringify(await order(b)), { timeout: 10_000 }).toBe(true);
  });

  await step('removed things wait in two separate drawers', async () => {
    await btn(b, 'More for Swim before breakfast').click();
    await item(b, 'Remove').click();
    await expect(row(b, 'Swim before breakfast')).toHaveCount(0);
    await open(a, '/removed');
    await expect(a.getByText('Swim before breakfast')).toBeVisible({ timeout: 10_000 });
    expect((await text(a)).toLowerCase()).not.toContain('teapot');
    await btn(a, 'Restore Swim before breakfast').click();
    await expect(row(b, 'Swim before breakfast')).toBeVisible({ timeout: 10_000 });
  });

  await step('twice the text size: nothing runs off the side', async () => {
    const wide = (p) => p.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
const inRow = (el) => { // a row of chips that scrolls sideways on purpose
        for (let e = el.parentElement; e; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 && e.clientHeight < 200) return true;
        return false;
      };
      return [...document.querySelectorAll('button, a, input, h1, h2, h3, p')].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1 && r.right > innerWidth + 1 && !inRow(el);
      }).map((el) => `${el.tagName} ${el.getAttribute('aria-label') ?? el.textContent.slice(0, 40)}`);
    });
    for (const [path, name] of [['/', 'someday'], ['/lists/mine', 'mine'], ['/lists/theirs', 'theirs'], ['/stash', 'stash']]) {
      await open(b, path);
      await open(a, path);
      if (path === '/stash') await lift(a);
      await a.waitForTimeout(500);
      expect({ name, a: await wide(a), b: await wide(b) }).toEqual({ name, a: [], b: [] });
      await a.waitForTimeout(300);
      await shot(`big-${name}`);
    }
  });

  await step('old and wrong addresses land softly', async () => {
    await open(a, '/dream/nope');
    await expect(a.getByText('This one drifted off')).toBeVisible();
    await open(b, '/stash/nope');
    await expect(b.locator('[data-lid="closed"]')).toBeVisible();
    await lift(b);
    await expect(b.getByText('This one drifted off')).toBeVisible();
    await shot('drifted-off');
    await open(a, '/no/such/place');
    await expect(a.getByRole('textbox', { name: 'Add a dream' })).toBeVisible();
  });
}
