// Two phones, one calendar: a plan from both sides with its thread, a series, the Someday tray, offline adds,
// key dates with a hidden note, date nights, a trip, reminders, a surprise and two clocks (spec section 10).
export const timeout = 700;

const DAY = 86_400_000;
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default async function ({ a, b, shot, step, expect, open, goto, reload, pair, allowErrors }) {
  const A = pair.a.name;
  const B = pair.b.name;
  const base = await a.evaluate(() => Date.now());
  const noon = new Date(base);
  noon.setHours(12, 0, 0, 0);
  const plus = (n) => iso(new Date(noon.getTime() + n * DAY));
  // Days are counted from today, never named, so that the run means the same on every day of the week.
  const NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const word = (n) => NAMES[(noon.getDay() + n) % 7];
  const today = plus(0);
  const soon = plus(4); // close enough to be in the month that is on screen
  const soonWord = word(4).slice(0, 3);

  const docs = (page, coll) => page.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data, private: !!d.private }));
  }, coll);
  const events = async (page) => (await docs(page, 'us-calendar.events')).filter((e) => !e.data.deletedAt);
  const named = async (page, title) => (await events(page)).find((e) => e.data.title === title);
  const inbox = async (page, text) => (await docs(page, 'core.inbox')).filter((d) => JSON.stringify(d.data).includes(text));
  const settle = (page) => page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const cell = (page, day) => page.locator(`[role="grid"]:not([inert]) [data-day="${day}"]`).first();
  const row = (page, title) => page.locator('[data-occ]', { hasText: title }).first();
  const btn = (page, name) => page.getByRole('button', { name, exact: true }).first();
  const sheet = (page) => page.getByRole('dialog');
  // An optional field says so inside its label.
  const field = (page, name) => page.getByLabel(new RegExp(`^${name}( ?optional)?$`)).first();
  const quick = async (page, text) => {
    const box = page.getByRole('textbox', { name: 'Add to the calendar' });
    await box.fill(text);
    await box.press('Enter');
    await expect(box).toHaveValue('');
  };
  const more = async (page, item) => {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  const say = async (page, text) => {
    await page.getByRole('button', { name: /Comments on/ }).first().click();
    await sheet(page).getByRole('textbox').fill(text);
    await sheet(page).getByRole('textbox').press('Enter');
    if (await sheet(page).getByRole('textbox').inputValue()) await sheet(page).getByRole('button', { name: /send/i }).click();
    await expect(sheet(page).getByText(text)).toBeVisible();
  };
  const kept = async (page, title) => (await docs(page, 'us-common-kit.keepsakes')).filter((d) => d.data.title === title && !d.data.deletedAt).length;
  /** A real finger: down, held until the thing lifts, along the points, and up. */
  const finger = async (page, from, stops, mid) => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y }] : [] });
    let at = from;
    await touch('touchStart', at);
    await page.waitForTimeout(450);
    for (const to of stops) {
      for (let i = 1; i <= 8; i++) {
        await touch('touchMove', { x: at.x + ((to.x - at.x) * i) / 8, y: at.y + ((to.y - at.y) * i) / 8 });
        await page.waitForTimeout(25);
      }
      at = to;
    }
    await page.waitForTimeout(300);
    if (mid) await mid();
    await touch('touchEnd');
    await cdp.detach();
  };
  const middle = async (locator) => {
    const r = await locator.boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  };
  const tidy = async (page, where) => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, `no sideways scroll on ${where}`).toBeLessThanOrEqual(0);
  };

  await step('one line becomes a plan, and it reaches the other phone', async () => {
    await expect(a.getByRole('gridcell')).toHaveCount(42);
    await quick(a, `${soonWord} 7pm Dinner at Luca's @us`);
    await expect(row(a, "Dinner at Luca's")).toBeVisible();
    const made = await named(a, "Dinner at Luca's");
    expect(made.data).toMatchObject({ day: soon, start: '19:00', who: 'both', allDay: false, remind: [60] });
    await expect(cell(b, soon)).toHaveAttribute('aria-label', /1 plan/);
    await cell(b, soon).click();
    await expect(row(b, "Dinner at Luca's")).toContainText('7 pm');
    await shot('first-plan');
    await settle(a);
  });

  await step('mine, yours and ours, a third thing to count, and a trip across the week', async () => {
    await quick(a, `${soonWord} picnic`);
    expect((await named(a, 'picnic')).data).toMatchObject({ allDay: true, day: soon });
    await quick(a, `${soonWord} 10am dentist @me`);
    await quick(b, `${soonWord} 11am haircut @me`);
    await quick(a, 'kite flying #someday');
    await expect(a.getByRole('tab', { name: 'Someday (1)' })).toBeVisible();
    await expect(cell(a, soon)).toHaveAttribute('aria-label', /4 plans/);
    await expect(cell(a, soon)).toContainText('+2');
    await quick(b, `${word(5)} 6pm choir @me`);
    await expect(cell(a, plus(5))).toHaveAttribute('aria-label', /1 plan/);
    await open(a, `/new?day=${plus((12 - noon.getDay()) % 7 + 7)}`);
    await field(a, 'Title').fill('Lakeside cabin');
    await btn(a, 'Trip').click();
    const start = await field(a, 'Day').inputValue();
    const until = iso(new Date(new Date(`${start}T12:00`).getTime() + 3 * DAY));
    await field(a, 'Until').fill(until);
    await shot('editor-trip');
    await btn(a, 'Add to calendar').click();
    await expect(a.getByRole('grid')).toBeVisible();
    expect((await named(a, 'Lakeside cabin')).data).toMatchObject({ kind: 'trip', allDay: true, day: start, endDay: until });
    await open(b, `/day/${until}`);
    await expect(cell(b, until)).toHaveAttribute('aria-label', /1 plan/);
    await expect(row(a, 'Lakeside cabin')).toContainText('day 1 of 4');
    await shot('trip-bar');
    await Promise.all([a, b].map((p) => open(p, `/day/${soon}`)));
    await expect(row(a, 'picnic')).toBeVisible();
    await shot('grid');
    await tidy(a, 'the month');
  });

  await step('the plan has a conversation', async () => {
    await row(b, "Dinner at Luca's").getByRole('button').first().click();
    await expect(b.getByRole('heading', { name: "Dinner at Luca's" })).toBeVisible();
    await say(b, "I'll book");
    const thread = row(a, "Dinner at Luca's").getByRole('button', { name: /Comments on Dinner at Luca's, 1/ });
    await expect(thread).toBeVisible();
    await thread.click();
    await expect(sheet(a).getByText("I'll book")).toBeVisible();
    await shot('thread');
    for (const p of [a, b]) {
      await p.keyboard.press('Escape');
      await expect(sheet(p)).toHaveCount(0);
    }
  });

  await step('A moves it to six: B sees it at once and gets one line about it', async () => {
    await row(a, "Dinner at Luca's").getByRole('button').first().click();
    await btn(a, 'Edit').click();
    await expect(field(a, 'Title')).toHaveValue("Dinner at Luca's");
    await field(a, 'Starts').fill('18:00');
    await btn(a, 'Save').click();
    await expect(b.getByText(/· 6 pm/)).toBeVisible();
    await shot('detail');
    await settle(a);
    await expect.poll(async () => (await inbox(b, "Dinner at Luca's moved to 6 pm")).length).toBe(1);
    expect((await inbox(b, "Dinner at Luca's")).filter((d) => JSON.stringify(d.data).includes('us-calendar')).length).toBe(1);
  });

  await step('two edits at the same moment both stay', async () => {
    for (const p of [a, b]) await btn(p, 'Edit').click();
    await field(a, 'Place').fill('Harbour street');
    await field(b, 'Notes').fill('Ask for the window table');
    await Promise.all([btn(a, 'Save').click(), btn(b, 'Save').click()]);
    for (const p of [a, b]) {
      await expect(p.getByText('Harbour street')).toBeVisible();
      await expect(p.getByText('Ask for the window table')).toBeVisible();
    }
  });

  await step('a series: one changed, all moved after a question, one taken off and put back', async () => {
    await open(a);
    await quick(a, `every 2 weeks ${word(3)} 7pm pottery @us`);
    const pottery = async () => named(a, 'pottery');
    const first = (await pottery()).data.day;
    expect((await pottery()).data.repeat).toMatchObject({ unit: 'week', every: 2, weekdays: [(noon.getDay() + 3) % 7] });
    const second = iso(new Date(new Date(`${first}T12:00`).getTime() + 14 * DAY));
    const { id } = await pottery();
    await open(a, `/e/${id}/${second}`);
    await btn(a, 'Edit').click();
    await sheet(a).getByRole('button', { name: /Just this one/ }).click();
    await field(a, 'Starts').fill('20:00');
    await btn(a, 'Save').click();
    await expect(a.getByText('Changed for this day')).toBeVisible();
    await shot('changed-for-this-day');
    await open(b, `/day/${first}`);
    await expect(row(b, 'pottery')).toContainText('7 pm');
    await open(b, `/day/${second}`);
    await expect(row(b, 'pottery')).toContainText('8 pm');

    await btn(a, 'Edit').click();
    await sheet(a).getByRole('button', { name: /^Every one/ }).click();
    await field(a, 'Day').fill(iso(new Date(new Date(`${second}T12:00`).getTime() + DAY)));
    await btn(a, 'Save').click();
    await expect(sheet(a)).toContainText('This resets 1 one-day change');
    await shot('reset-question');
    await sheet(a).getByRole('button', { name: 'Change them' }).click();
    const friday = iso(new Date(new Date(`${first}T12:00`).getTime() + DAY));
    await open(b, `/day/${friday}`);
    await expect(row(b, 'pottery')).toContainText('7 pm');

    await open(a, `/e/${id}/${friday}`);
    await a.getByRole('button', { name: 'More', exact: true }).click();
    await a.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(sheet(a).getByRole('button', { name: 'This and all later ones' })).toBeVisible();
    await shot('delete-scope');
    await sheet(a).getByRole('button', { name: /Just this one/ }).click();
    await expect(row(b, 'pottery')).toHaveCount(0);
    await btn(a, 'Undo').click();
    await expect(row(b, 'pottery')).toBeVisible();
  });

  await step('a series already under way keeps its past when the rhythm moves', async () => {
    const weekday = (day) => new Date(`${day}T12:00`).getDay();
    const start = plus(-19); // so that the next one is two days from now
    await a.evaluate(async ([day, w]) => {
      const { db } = await import('/src/core/sdk/index.ts');
      await db.set('us-calendar.events', 'e2ewalk', {
        v: 1, title: 'long walk', kind: 'plain', who: 'both', allDay: true, day, repeat: { mode: 'schedule', unit: 'week', every: 1, weekdays: [w], anchor: day },
      });
    }, [start, weekday(start)]);
    await open(a, `/e/e2ewalk/${plus(2)}`);
    await btn(a, 'Edit').click();
    await sheet(a).getByRole('button', { name: 'Every one from now on' }).click();
    await field(a, 'Day').fill(plus(3));
    await btn(a, 'Save').click();
    await expect(a.getByRole('heading', { name: 'long walk' })).toBeVisible();
    await expect.poll(async () => (await events(b)).filter((e) => e.data.title === 'long walk').length).toBe(2);
    await open(b, `/day/${plus(-5)}`);
    await expect(row(b, 'long walk')).toBeVisible();
    await open(b, `/day/${plus(2)}`);
    await expect(b.getByRole('grid')).toBeVisible();
    await expect(row(b, 'long walk')).toHaveCount(0);
    await open(b, `/day/${plus(10)}`);
    await expect(row(b, 'long walk')).toBeVisible();
  });

  await step('from a cold link, back leads out: to the plan, then to its day', async () => {
    const id = (await events(b)).find((e) => e.data.title === 'long walk' && e.id !== 'e2ewalk').id;
    await open(b, `/e/${id}/${plus(10)}/edit?scope=one`);
    await expect(field(b, 'Title')).toHaveValue('long walk');
    await btn(b, 'Back').click();
    await expect(b.getByRole('heading', { name: 'long walk' })).toBeVisible();
    await btn(b, 'Back').click();
    await expect(b.getByRole('grid')).toBeVisible();
    expect(b.url()).toContain(`/day/${plus(10)}`);
    // The phone's own back: it closes a sheet first, then the plan.
    await row(b, 'long walk').getByRole('button').first().click();
    await btn(b, 'Edit').click();
    await expect(sheet(b)).toBeVisible();
    await b.goBack();
    await expect(sheet(b)).toHaveCount(0);
    await expect(b.getByRole('heading', { name: 'long walk' })).toBeVisible();
    await b.goBack();
    await expect(b.getByRole('grid')).toBeVisible();
  });

  await step('two quick taps on Add make one plan', async () => {
    await open(a, `/new?day=${plus(8)}`);
    await field(a, 'Title').fill('stargazing');
    await btn(a, 'Add to calendar').evaluate((el) => {
      el.click();
      el.click();
    });
    await expect(a.getByRole('grid')).toBeVisible();
    await a.waitForTimeout(600);
    expect(a.url()).toContain('/f/us-calendar');
    expect((await events(a)).filter((e) => e.data.title === 'stargazing').length).toBe(1);
  });

  await step('what I typed outlives the plan being taken off under my hands', async () => {
    await expect.poll(async () => !!(await named(b, 'stargazing'))).toBe(true);
    const { id } = await named(a, 'stargazing');
    await Promise.all([open(b, `/e/${id}/edit`), open(a, `/e/${id}`)]);
    await field(b, 'Place').fill('The north tower');
    await more(a, 'Delete');
    await expect(b.getByText(`${A} took this off the calendar while you were typing.`)).toBeVisible();
    await expect(field(b, 'Place')).toHaveValue('The north tower');
    await b.getByRole('heading', { name: 'Change plan' }).scrollIntoViewIfNeeded();
    await shot('gone-under-the-editor');
    await btn(b, 'Put it back and save').click();
    await expect.poll(async () => (await named(a, 'stargazing'))?.data.place).toBe('The north tower');
  });

  await step('an idea gets a day, by hand and by dragging', async () => {
    await open(a);
    await quick(a, 'moonlight swim #someday');
    await a.getByRole('tab', { name: 'Someday (2)' }).click();
    await a.getByRole('button', { name: 'Pick a day for kite flying' }).click();
    await expect(sheet(a).getByRole('gridcell')).toHaveCount(42);
    await shot('pick-a-day');
    await sheet(a).locator(`[data-day="${soon}"]`).first().click();
    await expect(field(a, 'Title')).toHaveValue('kite flying');
    await expect(field(a, 'Day')).toHaveValue(soon);
    await btn(a, 'Add to calendar').click();
    await a.getByRole('tab', { name: 'Someday (1)' }).click();
    const chip = a.locator('[data-idea]', { hasText: 'moonlight swim' });
    await chip.scrollIntoViewIfNeeded();
    const at = await chip.boundingBox();
    const from = { x: at.x + 20, y: at.y + 20 };
    await finger(a, from, [{ x: from.x + 10, y: from.y - 40 }, await middle(cell(a, soon))], () => shot('dragging'));
    await expect(field(a, 'Title')).toHaveValue('moonlight swim');
    await expect(field(a, 'Day')).toHaveValue(soon);
    await btn(a, 'Add to calendar').click();
    await expect(a.getByRole('tab', { name: 'Someday (0)' })).toBeVisible();
    await row(a, 'moonlight swim').getByRole('button').first().click();
    await more(a, 'Delete');
    await open(b);
    await expect(b.getByRole('tab', { name: 'Someday (1)' })).toBeVisible();
    await open(a, '/someday');
    await expect(a.getByText('moonlight swim')).toBeVisible();
    await shot('someday');
    await tidy(a, 'the tray');
  });

  await step('ideas that were added in the same moment can still be put in order', async () => {
    await a.evaluate(async () => {
      const { db, session } = await import('/src/core/sdk/index.ts');
      const pos = db.list('us-calendar.someday').find((d) => d.data.title === 'moonlight swim').data.pos;
      for (const title of ['twin one', 'twin two']) await db.set('us-calendar.someday', `e2e${title.slice(5)}`, { v: 1, title, pos, by: session.get().me.id });
    });
    const order = async (page) => (await page.locator('[data-idea]').allInnerTexts()).map((t) => t.split('\n').find((l) => /swim|twin/.test(l)));
    await expect(a.locator('[data-idea]')).toHaveCount(3);
    const was = await order(a);
    const grip = (i) => a.locator('[data-idea]').nth(i).locator('span[aria-hidden]').first();
    await finger(a, await middle(grip(2)), [await middle(grip(1))]);
    await expect.poll(() => order(a)).toEqual([was[0], was[2], was[1]]);
    await open(b, '/someday');
    await expect.poll(() => order(b)).toEqual([was[0], was[2], was[1]]);
    await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      for (const id of ['e2eone', 'e2etwo']) await db.del('us-calendar.someday', id);
    });
  });

  await step('a handoff without a day may stay an idea; one with a day is ready to save', async () => {
    const hand = (draft) => a.evaluate(async (d) => {
      const { handoff } = await import('/src/kits/us-common-kit/index.ts');
      handoff({ to: 'us-calendar', action: 'new-event', draft: d });
    }, draft);
    await hand({ title: 'See the northern lights' });
    await expect(btn(a, 'Keep it in Someday')).toBeVisible();
    await expect(field(a, 'Title')).toHaveValue('See the northern lights');
    await shot('handoff');
    await btn(a, 'Keep it in Someday').click();
    await expect.poll(async () => (await docs(a, 'us-calendar.someday')).some((d) => d.data.title === 'See the northern lights')).toBe(true);
    await hand({ title: 'Blanket fort film night', day: soon, kind: 'date' });
    await expect(field(a, 'Title')).toHaveValue('Blanket fort film night');
    await expect(field(a, 'Day')).toHaveValue(soon);
    await expect(btn(a, 'Date night')).toHaveAttribute('aria-pressed', 'true');
    await btn(a, 'Add to calendar').click();
    await expect.poll(async () => (await named(b, 'Blanket fort film night'))?.data.kind).toBe('date');
  });

  await step('offline it still adds, and everything arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|Failed to fetch|WebSocket|net::/);
    await open(a);
    await a.context().setOffline(true);
    await quick(a, `${word(6)} 10am pancakes @us`);
    await expect(row(a, 'pancakes')).toBeVisible();
    await expect(a.getByText("It'll sync when you're back")).toBeVisible();
    await shot('offline');
    expect(await named(b, 'pancakes')).toBeUndefined();
    await a.context().setOffline(false);
    await expect.poll(async () => !!(await named(b, 'pancakes')), { timeout: 30_000 }).toBe(true);
    await a.context().setOffline(true);
    await row(a, 'pancakes').getByRole('button').first().click();
    await more(a, 'Delete');
    await expect(a.getByRole('grid')).toBeVisible();
    await expect(row(a, 'pancakes')).toHaveCount(0);
    expect(!!(await named(b, 'pancakes'))).toBe(true);
    await a.context().setOffline(false);
    await expect.poll(async () => !!(await named(b, 'pancakes')), { timeout: 30_000 }).toBe(false);
  });

  await step('countdowns: a birthday today, things to prepare, and one of them a secret', async () => {
    await open(a, '/countdowns');
    await shot('shelf-empty');
    await btn(a, 'Add a day').click();
    await btn(a, 'Birthday').click();
    await btn(a, `${B}'s birthday`).click();
    await field(a, 'Day').fill(`1996-${plus(40).slice(5)}`);
    await btn(a, 'Add to the shelf').click();
    await expect(a.getByText(/days/).first()).toBeVisible();
    await btn(a, 'Add a day').click();
    await btn(a, 'Our day').click();
    await field(a, 'Title').fill('Pancake day');
    await field(a, 'Day').fill(`2020-${today.slice(5)}`);
    await shot('date-editor');
    await btn(a, 'Add to the shelf').click();
    await expect(a.getByText('Today', { exact: true }).first()).toBeVisible();
    await field(a, 'The day').fill(plus(-957));
    await btn(a, 'Save').click();
    await expect(a.getByText('Day milestones')).toBeVisible();
    await expect(a.getByText('1,000 days').or(a.getByText('1000 days')).first()).toBeVisible();
    await shot('shelf');
    await tidy(a, 'the shelf');
    const dates = (await docs(a, 'us-common-kit.dates')).filter((d) => !d.data.deletedAt);
    expect(dates.length).toBe(2);

    await a.getByText(`${B}'s birthday`).first().click();
    for (const [text, only] of [['Order the cake', false], ['Hide the present', true]]) {
      const box = a.getByRole('textbox', { name: 'Add something to prepare' });
      const secret = a.getByRole('checkbox', { name: 'Only I see this' });
      if ((await secret.isChecked()) !== only) await secret.click();
      await box.fill(text);
      await box.press('Enter');
      await expect(a.getByRole('checkbox', { name: text })).toBeVisible();
    }
    await a.getByRole('checkbox', { name: 'Order the cake' }).click();
  });

  await step('a note tucked in for later leaves no trace; one for today can be opened', async () => {
    const write = async (text) => {
      await btn(a, 'Write a note').click();
      await field(a, 'Your note').fill(text);
      await btn(a, 'Tuck it in').click();
      await expect(a.locator('[data-note="mine"]')).toBeVisible();
    };
    await write('Happy birthday, my favourite sea creature.');
    await expect(btn(a, 'Write a note')).toHaveCount(0);
    await shot('date-detail');
    await tidy(a, 'a countdown');
    await open(b, '/countdowns');
    await b.getByText(`${B}'s birthday`).first().click();
    await expect(b.getByText('Order the cake')).toBeVisible();
    await expect(b.getByText('Hide the present')).toHaveCount(0);
    await expect(b.locator('[data-note]')).toHaveCount(0);
    await expect(b.getByText(/tucked/)).toHaveCount(0);
    await expect(a.getByRole('checkbox', { name: 'Hide the present' })).toBeVisible();

    // The date moves by a day and the note goes along; then it is removed and put back, and the note is still there.
    await btn(a, 'Edit').click();
    await field(a, 'Day').fill(`1996-${plus(41).slice(5)}`);
    await btn(a, 'Save').click();
    await expect(a.locator('[data-note="mine"]')).toBeVisible();
    await expect(btn(a, 'Write a note')).toHaveCount(0);
    const tucked = async () => (await docs(a, 'us-calendar.prep')).filter((d) => d.data.t === 'slot').map((d) => d.data.occ);
    await expect.poll(tucked).toEqual([plus(41)]);
    await more(a, 'Remove');
    await expect(sheet(a)).toContainText('The note you tucked in waits with it');
    await shot('remove-with-note');
    await sheet(a).getByRole('button', { name: 'Remove' }).click();
    await expect(sheet(a)).toHaveCount(0);
    await a.waitForTimeout(1500);
    expect(await tucked()).toEqual([plus(41)]);
    await open(a, '/settings');
    await a.locator('.oh-listrow, li, [role="listitem"], div').filter({ hasText: `${B}'s birthday` }).filter({ has: a.getByRole('button', { name: 'Put it back' }) }).last().getByRole('button', { name: 'Put it back' }).click();
    await open(a, '/countdowns');
    await a.getByText(`${B}'s birthday`).first().click();
    await expect(a.locator('[data-note="mine"]')).toBeVisible();

    await open(a, '/countdowns');
    await a.getByText('Pancake day').first().click();
    await write('Extra syrup. Always.');
    await open(b);
    await expect(b.getByText('Today: Pancake day')).toBeVisible();
    await expect(b.locator('[data-banner="note"]')).toBeVisible();
    await shot('today');
    await b.locator('[data-banner="note"]').getByRole('button').first().click();
    await btn(b, 'Break the seal').click();
    await expect(sheet(b).getByText('Extra syrup. Always.')).toBeVisible();
    await expect(btn(b, 'Keep in Driftwood')).toBeVisible();
    await shot('note-open');
    await b.keyboard.press('Escape');
    await expect(sheet(b)).toHaveCount(0);
    await expect(b.locator('[data-banner="note"]')).toHaveCount(0);
  });

  await step('a date night asks both, and is kept once', async () => {
    await open(a, `/new?day=${plus(-1)}`);
    await field(a, 'Title').fill('Rooftop cinema');
    await btn(a, 'Date night').click();
    await field(a, 'Starts').fill('19:00');
    await btn(a, 'Add to calendar').click();
    const card = (p) => p.locator('[data-banner="outcome"]');
    await open(b, `/day/${plus(-1)}`);
    await row(b, 'Rooftop cinema').getByRole('button').first().click();
    await row(a, 'Rooftop cinema').getByRole('button').first().click();
    await expect(btn(b, 'Yes, it did')).toBeVisible();
    await shot('did-it-happen');
    await btn(a, 'Yes, it did').click();
    await expect(sheet(a)).toBeVisible();
    await a.waitForTimeout(1200);
    await shot('kept');
    await a.keyboard.press('Escape');
    await expect(b.getByText(`${A} says Rooftop cinema happened`)).toBeVisible();
    await btn(b, 'It did!').click();
    await expect(b.getByText('It happened')).toBeVisible();
    await expect(card(b)).toHaveCount(0);
    expect(await kept(b, 'Rooftop cinema')).toBe(1);
  });

  await step('made to repeat, that evening keeps its answer, its thread and its one keepsake', async () => {
    await say(b, 'Best seats in town');
    await b.keyboard.press('Escape');
    const { id } = await named(a, 'Rooftop cinema');
    await expect(a.getByRole('button', { name: /Comments on Rooftop cinema, 1/ })).toBeVisible();
    await btn(a, 'Edit').click();
    await btn(a, 'Every week').click();
    await btn(a, 'Save').click();
    const same = async () => {
      await expect(a.getByText('It happened')).toBeVisible();
      await expect(a.getByRole('button', { name: /Comments on Rooftop cinema, 1/ })).toBeVisible();
    };
    await same();
    expect(a.url()).toContain(`/e/${id}/${plus(-1)}`);
    await shot('repeats-and-kept');
    await a.waitForTimeout(800);
    expect(await kept(a, 'Rooftop cinema')).toBe(1);
    await goto(a, `/f/us-calendar/event/${id}`);
    await same();
    await open(a, `/e/${id}/${plus(6)}`);
    await expect(a.getByRole('heading', { name: 'Rooftop cinema' })).toBeVisible();
    await expect(a.getByText('It happened')).toHaveCount(0);
    await expect(a.getByRole('button', { name: /Comments on Rooftop cinema, 1/ })).toHaveCount(0);

    // Off the calendar the keepsake goes too; Undo brings back both.
    await open(a, `/e/${id}/${plus(-1)}`);
    await more(a, 'Delete');
    await sheet(a).getByRole('button', { name: 'This and all later ones' }).click();
    await expect.poll(() => kept(b, 'Rooftop cinema')).toBe(0);
    await btn(a, 'Undo').click();
    await expect.poll(() => kept(b, 'Rooftop cinema')).toBe(1);
  });

  await step('a finished trip leaves exactly one keepsake with both phones open', async () => {
    await Promise.all([open(a), open(b)]);
    await open(a, `/new?day=${plus(-3)}`);
    await field(a, 'Title').fill('Dune walk');
    await btn(a, 'Trip').click();
    await field(a, 'Until').fill(plus(-1));
    await btn(a, 'Add to calendar').click();
    await Promise.all([reload(a), reload(b)]);
    await expect.poll(async () => (await docs(b, 'us-common-kit.keepsakes')).filter((d) => d.data.title === 'Dune walk').length, { timeout: 20_000 }).toBe(1);
    await a.waitForTimeout(1500);
    expect((await docs(a, 'us-common-kit.keepsakes')).filter((d) => d.data.title === 'Dune walk').length).toBe(1);
  });

  await step('a reminder that is due reaches both, once', async () => {
    await goto(b, '/settings');
    await open(a);
    const id = await a.evaluate(async () => {
      const { db } = await import('/src/core/sdk/index.ts');
      const at = new Date(Date.now() + 25 * 60_000);
      const two = (n) => String(n).padStart(2, '0');
      const clock = `${two(at.getHours())}:${two(at.getMinutes())}`;
      const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
      await db.set('us-calendar.events', 'e2ereminder', {
        v: 1, title: 'Catch the ferry', kind: 'plain', who: 'both', allDay: false, day, start: clock, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, remind: [30],
      });
      return 'e2ereminder';
    });
    await reload(a);
    if (await btn(a, '+1 more').count()) await btn(a, '+1 more').click();
    else if (await a.getByRole('button', { name: /^\+\d more$/ }).count()) await a.getByRole('button', { name: /^\+\d more$/ }).click();
    await expect(a.locator('[data-banner="reminder"]').first()).toContainText('Catch the ferry');
    await expect.poll(async () => (await inbox(b, 'Catch the ferry')).length, { timeout: 40_000 }).toBe(1);
    await reload(a);
    await a.waitForTimeout(1500);
    expect((await inbox(b, 'Catch the ferry')).length).toBe(1);
    // Taken off the calendar, its reminder is no news any more.
    await open(a, `/e/${id}`);
    await more(a, 'Delete');
    await expect.poll(async () => (await inbox(b, 'Today')).filter((d) => JSON.stringify(d.data).includes('Catch the ferry')).length).toBe(0);
  });

  await step('a surprise shows only its wrapping until it is revealed', async () => {
    await open(a, `/new?day=${soon}&surprise=1`);
    await field(a, 'Title').fill('Balloon ride');
    await field(a, 'Place').fill('North meadow');
    await field(a, 'Notes').fill('Meet the pilot at five');
    await field(a, 'Dress').fill('warm layers');
    await field(a, 'Hint').fill('No heels');
    await a.getByLabel('Preview').scrollIntoViewIfNeeded();
    await shot('surprise-editor');
    await btn(a, 'Wrap it up').click();
    await open(b, `/day/${soon}`);
    await expect(row(b, "Something's planned")).toContainText('dress: warm layers');
    const raw = JSON.stringify(await docs(b, 'us-calendar.events'));
    for (const secret of ['Balloon', 'North meadow', 'pilot']) expect(raw).not.toContain(secret);
    expect(await docs(b, 'us-calendar.surprises')).toEqual([]);
    expect((await docs(a, 'us-calendar.surprises'))[0].private).toBe(true);
    await row(b, "Something's planned").getByRole('button').first().click();
    await expect(b.getByText('“No heels”')).toBeVisible();
    await expect(btn(b, 'Edit')).toHaveCount(0);
    await row(a, 'Balloon ride').getByRole('button').first().click();
    await expect(btn(a, 'Reveal now')).toBeVisible();
    await shot('surprise');
    await btn(a, 'Reveal now').click();
    await sheet(a).getByRole('button', { name: 'Reveal now' }).click();
    await b.waitForTimeout(700);
    await shot('unwrapping');
    await expect(b.getByRole('heading', { name: 'Balloon ride' })).toBeVisible({ timeout: 15_000 });
    await expect(b.getByText('North meadow')).toBeVisible();
    await expect.poll(async () => (await inbox(b, `${A} revealed the surprise`)).length).toBe(1);
  });

  await step('a surprise trip asks for all of its days', async () => {
    await open(a, `/new?day=${plus(9)}&surprise=1`);
    await field(a, 'Title').fill('Cabin by the lake');
    await btn(a, 'Trip').click();
    await field(a, 'Until').fill(plus(11));
    await expect(a.getByLabel('Preview')).toContainText('keep these days free');
    await btn(a, 'Wrap it up').click();
    await open(b, `/day/${plus(10)}`);
    await expect(row(b, "Something's planned")).toContainText('keep these days free');
    await row(b, "Something's planned").getByRole('button').first().click();
    await open(a, `/day/${plus(10)}`);
    await row(a, 'Cabin by the lake').getByRole('button').first().click();
    await expect(a.getByText(`${B} sees:`)).toBeVisible();
    await expect(b.getByText('keep these days free')).toBeVisible();
    await shot('surprise-trip');
  });

  await step('two clocks, the agenda, settings and the Home card', async () => {
    await open(a, '/settings');
    await a.getByRole('switch', { name: 'Apart mode' }).click();
    // B's phone would report its own zone; this browser has only one, so the profile is told directly.
    await b.evaluate(async () => {
      const { db, session } = await import('/src/core/sdk/index.ts');
      await db.merge('us-common-kit.profile', 'main', { places: { [session.get().me.id]: { tz: 'Asia/Tokyo', label: 'Kyoto' } } });
    });
    await open(a, `/day/${soon}`);
    await expect(row(a, "Dinner at Luca's")).toContainText(`for ${B}`);
    await expect(row(a, 'picnic')).not.toContainText(`for ${B}`);
    await shot('two-clocks');
    await a.getByRole('radio', { name: 'Agenda' }).or(btn(a, 'Agenda')).first().click();
    await expect(a.getByText(/until /).first()).toBeVisible();
    await shot('agenda');
    await tidy(a, 'the agenda');
    await open(a, '/settings');
    await expect(a.getByText('How reminders work here')).toBeVisible();
    await expect(btn(a, 'Put it back')).toBeVisible();
    await shot('settings', { full: true });
    await tidy(a, 'settings');
    await goto(a, '/');
    // The card is on Home; whether it is on top is up to Home, which shows one card on the first day.
    await expect(a.getByText('Today: Pancake day')).toBeAttached();
  });

  await step('no copy scolds', async () => {
    for (const p of [a, b]) expect(await p.evaluate(() => document.body.innerText)).not.toMatch(/overdue|missed|forgot/i);
  });
}
