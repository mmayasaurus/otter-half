// Two phones, one lantern (spec section 10, items 2 to 17, 19 and 20).
//   node scripts/play.mjs us-decks                                                      (phone B: 360 px, dark)
//   node scripts/play.mjs us-decks --unpaired --file src/features/us-decks/e2e.unpaired.play.mjs
export const timeout = 900;

const SDK = '/src/core/sdk/index.ts';
const COMMON = '/src/kits/us-common-kit/index.ts';
const REST = 4000; // a card is stamped after three seconds on screen

export default async function ({ a, b, pair, shot, step, expect, open, reload, allowErrors, log }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const card = (p) => p.locator('.pk-text');
  const words = async (p) => (await card(p).first().innerText()).trim();
  const flame = (p) => p.locator('button.dk-flamerow');
  const at = (p, where) => expect(p.getByText(where, { exact: true })).toBeVisible();
  const menu = async (p, item) => {
    await btn(p, 'More').click();
    await p.getByRole('menuitem', { name: item }).click();
  };
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const docs = (p, coll) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, coll]);
  const sessions = async (p) => (await docs(p, 'us-decks.sessions')).map((d) => d.data).sort((x, y) => y.startedAt - x.startedAt);
  const newest = async (p) => (await sessions(p))[0];
  const both = async (check) => {
    await check(a);
    await check(b);
  };
  const same = async () => {
    await expect(card(b)).toHaveCount(1);
    await expect.poll(async () => (await words(b)) === (await words(a))).toBe(true);
    return words(a);
  };
  const light = async (p, length) => {
    await p.getByRole('radio', { name: new RegExp(`^${length} min`) }).click();
    await btn(p, 'Light the lantern').click();
    await expect(card(p)).toBeVisible();
  };
  const press = async (p, name, ms) => {
    const box = await btn(p, name, false).boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(ms);
    await p.mouse.up();
  };

  await b.setViewportSize({ width: 360, height: 780 });
  await b.emulateMedia({ colorScheme: 'dark' });
  await b.evaluate(() => localStorage.setItem('oh.pref.theme', JSON.stringify('dark')));
  await reload(b);

  await step('the shelf shows every deck, the house rules and the closed ones without blame', async () => {
    for (const deck of ['Low Tide', 'Mischief', 'How We Got Here', 'Field Notes', 'Small Hours', 'Kitchen Table', 'The Map Room', 'Shop Talk', 'Weather Report', 'Roots & Rings', 'Loose Change', 'Across the Water', 'The Deep End']) {
      await expect(a.getByText(deck, { exact: true }).first()).toBeVisible();
    }
    await expect(a.getByText('Opens when Money is on for you both.')).toBeVisible();
    await expect(a.getByText('How lantern talks work')).toBeVisible();
    await expect(a.getByText('On your own tonight?')).toHaveCount(0); // B is right here
    await both(fits);
  });
  await shot('shelf');

  await step('A lights a lantern: Surprise us, five minutes', async () => {
    await btn(a, 'Surprise us').click();
    await expect(a.getByRole('radio', { name: /min · .* cards/ })).toHaveCount(4);
    await expect(a.getByText(`${nameB} holds the flame first tonight.`)).toBeVisible();
    await a.getByRole('radio', { name: /^5 min/ }).click();
    await shot('setup', { only: 'a' });
    await btn(a, 'Light the lantern').click();
    await expect(a.getByText('How lantern talks work')).toBeVisible();
    await shot('house-rules', { only: 'a' });
    await btn(a, 'Got it').click();
    await expect(card(a)).toBeVisible();
    await at(a, '1 of 3');
  });

  await step('B sees it still glowing and joins the same card', async () => {
    await expect(b.getByText('Still glowing')).toBeVisible({ timeout: 6000 });
    await shot('still-glowing', { only: 'b' });
    await btn(b, 'Pick it back up').click();
    await btn(b, 'Got it').click();
    await same();
    await expect(flame(a)).toContainText(nameB);
    await expect(flame(b)).toContainText(nameB);
    await expect(a.getByText('here too')).toBeVisible();
    await expect(b.getByText('here too')).toBeVisible();
    const { cards } = await a.evaluate(async (sdk) => {
      const { db } = await import(sdk);
      const coll = `us-prompt-kit.deals.${db.list('us-decks.sessions')[0].data.day.slice(0, 7)}`;
      return { cards: db.list(coll).find((d) => d.data.k === 'base').data.cards.map((c) => ({ depth: c.prompt.depth, closer: c.prompt.closer })) };
    }, SDK);
    expect(cards).toHaveLength(3);
    expect(cards[0].depth).toBe(1);
    expect(cards[2].depth).toBeLessThanOrEqual(2);
    expect(cards[2].closer).toBe(true);
    await a.waitForTimeout(REST);
    await both(fits);
  });
  await shot('together');

  await step('both tap Next at the same moment: one card on, not two', async () => {
    const before = await words(a);
    await Promise.all([btn(a, 'Next card').click(), btn(b, 'Next card').click()]);
    await both((p) => at(p, '2 of 3'));
    await expect.poll(() => words(a)).not.toBe(before);
    await same();
    await both((p) => expect(flame(p)).toContainText(nameA));
    await both((p) => expect(p.getByText('One more after this: a light one to land on.')).toBeVisible());
    expect((await newest(a)).at).toBe(1);
  });

  await step('B swaps: the same new card for both, and nobody is named', async () => {
    const before = await words(b);
    await btn(b, 'Swap this question').click();
    await expect.poll(() => words(a)).not.toBe(before);
    await same();
    await both((p) => expect(flame(p)).toContainText(nameA));
    await both((p) => expect(p.getByText(/swapped|skipped/i)).toHaveCount(0));
  });

  await step('the flame passes on both phones', async () => {
    await flame(a).click();
    await both((p) => expect(flame(p)).toContainText(nameB));
    await flame(b).click();
    await expect.poll(async () => (await newest(a)).flame).toEqual({ i: 1, n: 2 });
    await expect(a.locator('.dk-spot')).toHaveAttribute('data-at', 'middle');
  });

  await step('two hearts make it Ours', async () => {
    await btn(b, `${nameB} hearts this`).click();
    await expect(a.getByRole('img', { name: `${nameB} hearted this` })).toBeVisible();
    await btn(a, `${nameA} hearts this`).click();
    await both((p) => expect(p.getByText('Ours', { exact: true })).toBeVisible());
    await a.waitForTimeout(REST);
  });
  await shot('ours');

  await step("we're talking: both screens go dark, either one comes back", async () => {
    await btn(a, "We're talking").click();
    await both((p) => expect(p.getByRole('dialog', { name: "We're talking" })).toBeVisible());
    await a.waitForTimeout(2200);
    await shot('talking');
    await btn(b, 'Back to the cards').click();
    await both((p) => expect(p.getByRole('dialog', { name: "We're talking" })).toHaveCount(0));
    await expect.poll(async () => (await newest(a)).talkMs ?? 0).toBeGreaterThan(1500);
  });

  await step('saving for in person keeps one item, in neutral words', async () => {
    await menu(a, 'Save for in person');
    await expect(a.getByText('Saved for in person.')).toBeVisible();
    await menu(a, 'Save for in person');
    await expect(a.getByText('Already saved.')).toBeVisible();
    const items = await docs(a, 'us-seal-kit.talkLater');
    expect(items).toHaveLength(1);
    expect(items[0].data.text).not.toContain(nameB);
  });

  await step('a reload in the middle changes nothing', async () => {
    const text = await words(b);
    await reload(b);
    await at(b, '2 of 3');
    await expect.poll(() => words(b)).toBe(text);
  });

  await step('the last card, and out it goes: no sheet, both land on the recap', async () => {
    // An evening is longer than a test: move the start back so that it counts.
    await a.evaluate(async (sdk) => {
      const { db } = await import(sdk);
      const s = db.list('us-decks.sessions')[0];
      await db.merge('us-decks.sessions', s.id, { startedAt: s.data.startedAt - 20 * 60_000 });
      await db.flush();
    }, SDK);
    await btn(b, 'Next card').click();
    await both((p) => at(p, '3 of 3'));
    await a.waitForTimeout(REST);
    await shot('last-card');
    await btn(a, 'Blow out the lantern').click();
    await both((p) => expect(p.getByText('Talked by lantern light')).toBeVisible());
    await shot('recap');
    await both((p) => expect(card(p)).toHaveCount(3));
    await both((p) => expect(p.getByText(/3 cards · about 2\d minutes/)).toBeVisible());
    const s = await newest(b);
    expect(s.together).toBe(true);
    expect(s.endedHow).toBe('finished');
    await both(fits);
  });

  await step('one evening together, told once', async () => {
    const day = (await newest(a)).day;
    const marked = (p) => p.evaluate(async ([kit, d]) => (await import(kit)).hasMoment('deck.session-together', d), [COMMON, day]);
    await expect.poll(() => marked(a)).toBe(true);
    const grants = JSON.stringify(await docs(a, 'core.grants'));
    log(`grants: ${(grants.match(/A Lantern Decks evening together/g) ?? []).length} together, ${(grants.match(/Played Lantern Decks/g) ?? []).length} solo`);
    await expect.poll(async () => (await docs(a, 'us-decks.progress')).flatMap((d) => Object.keys(d.data.talked)).length).toBe(3);
  });

  await step('the next evening runs on one phone while B is away', async () => {
    await b.goto('about:blank');
    await btn(a, 'Done').click();
    await expect(a.getByText('Lantern log')).toBeVisible();
    await expect(a.getByText(/^1 evening · 3 cards · 2 hearts$/)).toBeVisible();
    await a.getByRole('button', { name: /^Low Tide/ }).first().click();
    await expect(a.getByText(`${nameA} holds the flame first tonight.`)).toBeVisible(); // the other one this time
    await light(a, 10);
    await at(a, '1 of 5');
    await btn(a, `${nameA} hearts this`).click();
    await btn(a, `${nameB} hearts this`).click(); // one phone lights both
    await expect(a.getByText('Ours', { exact: true })).toBeVisible();
    await shot('one-phone', { only: 'a' });
    // a swipe does what the buttons do, and too short a one does nothing
    const box = await card(a).boundingBox();
    const y = box.y + 10;
    const swipe = async (from, to) => {
      await a.mouse.move(from, y);
      await a.mouse.down();
      await a.mouse.move((from + to) / 2, y, { steps: 4 });
      await a.mouse.move(to, y, { steps: 4 });
      await a.mouse.up();
    };
    await swipe(250, 200);
    await at(a, '1 of 5');
    await swipe(300, 120);
    await at(a, '2 of 5');
    await a.waitForTimeout(400);
    await swipe(120, 300);
    await at(a, '1 of 5');
    await a.waitForTimeout(REST);
    await menu(a, 'Wrap up here');
    await at(a, '5 of 5');
    await btn(a, 'Blow out the lantern').click();
    await expect(a.getByText('Both here? Hold your otters.')).toBeVisible();
    await press(a, `${nameA}: hold to blow it out`, 300); // let go too soon
    await expect(btn(a, `${nameA} is ready`)).toHaveCount(0);
    await press(a, `${nameA}: hold to blow it out`, 1200);
    await expect(btn(a, `${nameA} is ready`)).toBeVisible();
    await shot('blow-it-out', { only: 'a' });
    await press(a, `${nameB}: hold to blow it out`, 1200);
    await expect(a.getByText('Talked by lantern light')).toBeVisible();
    const s = await newest(a);
    expect(s.together).toBe(true);
    expect(s.wrapped).toBe(true);
    expect(Object.keys(s.cards).sort()).toEqual(['c0', 'c4']);
    const passed = (await docs(a, 'us-prompt-kit.seen')).filter((d) => d.data.kind === 'passed').length;
    log(`seen as passed right after finishing: ${passed}`);
    await expect.poll(async () => (await docs(a, 'us-prompt-kit.seen')).filter((d) => d.data.kind === 'passed').length, { timeout: 8000 }).toBeGreaterThanOrEqual(3);
  });

  await step('B comes back later and finds the evening and the hearts', async () => {
    await open(b, '/hearts');
    await expect(b.getByRole('radio', { name: 'Ours' })).toBeVisible();
    await b.getByRole('radio', { name: 'Ours' }).click();
    await expect(b.getByRole('button', { name: /Ours$/ })).toHaveCount(2);
    await shot('hearts', { only: 'b' });
    await open(b, '/');
    await expect(b.getByText(/^2 evenings · 5 cards · 4 hearts$/)).toBeVisible();
    await b.getByText('Lantern log').scrollIntoViewIfNeeded();
    await shot('log', { only: 'b' });
  });

  await step('without a connection an evening still works, and arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch/);
    await open(a, '/');
    await expect(a.getByText('Lantern log')).toBeVisible();
    await a.waitForTimeout(1500);
    await btn(a, 'Surprise us').click();
    await expect(btn(a, 'Light the lantern')).toBeEnabled();
    await a.context().setOffline(true);
    await light(a, 5);
    const before = await words(a);
    await btn(a, 'Swap this question').click();
    await expect.poll(() => words(a)).not.toBe(before);
    await btn(a, `${nameA} hearts this`).click();
    await btn(a, 'Next card').click();
    await at(a, '2 of 3');
    await btn(a, 'Next card').click();
    await at(a, '3 of 3');
    await btn(a, 'Blow out the lantern').click();
    await btn(a, 'Finish quietly').click();
    await expect(a.getByText('Talked by lantern light')).toBeVisible();
    await a.context().setOffline(false);
    await expect.poll(async () => (await sessions(b)).length, { timeout: 40_000 }).toBe(3);
    const s = await newest(b);
    expect(s.together).toBe(false);
    expect((await docs(b, 'us-decks.hearts')).length).toBe(5);
    await open(b, `/session/${s.sid}`);
    await expect(b.getByText('Talked by lantern light')).toBeVisible();
  });

  await step('B deals when the phone that lit the lantern is gone', async () => {
    const sid = await a.evaluate(async (sdk) => {
      const { db, now } = await import(sdk);
      const last = db.list('us-decks.sessions').map((d) => d.data).sort((x, y) => y.startedAt - x.startedAt)[0];
      const { cards, endedAt, endedHow, together, count, talkMs, flame, ...rest } = last;
      const s = { ...rest, n: 'takeov', sid: `${last.sid.slice(0, 8)}-takeov`, at: 0, startedAt: now() };
      await db.set('us-decks.sessions', s.sid, s);
      await db.flush();
      return s.sid;
    }, SDK);
    await open(b, `/session/${sid}`);
    await expect(b.getByText('Lighting the lantern…')).toBeVisible();
    await expect(card(b)).toBeVisible({ timeout: 25_000 });
    await open(a, `/session/${sid}`);
    await same();
  });

  await step('single cards never repeat in a visit, and a flick is not a look', async () => {
    await open(a, '/one');
    const seen = new Set();
    for (let k = 0; k < 6; k++) {
      await expect(card(a)).toHaveCount(1);
      const text = await words(a);
      expect(seen.has(text)).toBe(false);
      seen.add(text);
      await btn(a, 'Another one').click();
      await expect.poll(() => words(a)).not.toBe(text);
      await a.waitForTimeout(600);
    }
    await shot('one-card', { only: 'a' });
    await btn(a, "We're talking").click();
    await btn(a, 'Back to the cards').click();
    await expect(card(a)).toBeVisible();
  });

  await step('The Deep End opens for two who both choose it, and stays quiet', async () => {
    await open(a, '/new/deep-end');
    await expect(a.getByRole('radio', { name: /min · .* cards/ })).toHaveCount(2);
    await expect(a.getByText(/The Deep End opens when/)).toBeVisible();
    await expect(btn(a, 'Light the lantern')).toBeDisabled();
    await shot('deep-end-closed', { only: 'a' });
    await a.getByRole('button', { name: `${nameA}: hold to say yes` }).scrollIntoViewIfNeeded();
    await press(a, `${nameA}: hold to say yes`, 1500);
    await press(a, `${nameB}: hold to say yes`, 1500);
    await expect(a.getByText('You both chose a Dive')).toBeVisible();
    await expect(btn(a, 'Light the lantern')).toBeEnabled();
    await btn(a, 'Light the lantern').click();
    await expect(card(a)).toBeVisible();
    const s = await newest(a);
    expect([s.quiet, s.opts.dive, s.opts.minutes]).toEqual([true, true, 15]);
    await menu(a, 'Come up for air');
    await expect(a.getByText('Shallower water from here.')).toBeVisible();
    await btn(a, 'More').click();
    await expect(a.getByRole('menuitem', { name: 'Come up for air' })).toHaveCount(0);
    await a.keyboard.press('Escape');
  });

  await step('settings end with the lantern and can start at the writing desk', async () => {
    await open(b, '/settings?to=write');
    await expect(b.getByRole('heading', { name: 'Written by us' })).toBeInViewport();
    await b.getByRole('switch', { name: 'Keep the screen awake during a session' }).scrollIntoViewIfNeeded();
    await shot('settings', { only: 'b' });
    await fits(b);
    await open(b, '/session/20200101-zzzzzz');
    await expect(b.getByText('That lantern has gone out')).toBeVisible();
    await open(b, '/new/no-such-deck');
    await expect(b.getByText("That deck isn't on the shelf")).toBeVisible();
    await open(b, '/card/lt-999');
    await expect(b.getByText('This card has drifted off')).toBeVisible();
  });
}
