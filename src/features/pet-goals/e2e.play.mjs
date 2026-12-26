// Two phones in Forage: A lives a day in it, while B, open on the same screen, sees nothing of it.
export const timeout = 900;

export default async function play({ a, b, open, goto, reload, ready, shot, step, expect, allowErrors, log }) {
  const slow = { timeout: 30_000 };
  const btn = (page, name) => page.getByRole('button', { name, exact: true }).first();
  const heading = (page, name) => page.getByRole('heading', { name, exact: true }).first();
  const toast = (page) => page.getByRole('status', { name: 'Care logged' });
  /** A goal's row, whatever state it is in: "{title}, {state}". */
  const row = (page, title, state) => page.getByRole('button', { name: new RegExp(`^${title}, ${state ?? ''}`) }).first();
  const path = (page) => page.evaluate(() => window.location.pathname + window.location.search);
  const menu = async (page, title, item) => {
    await btn(page, `More for ${title}`).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  const press = async (page, target, ms) => {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    await page.mouse.move(box.x + box.width / 3, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(ms);
    await page.mouse.up();
  };
  const swipeLeft = async (page, target, beforeRelease) => {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width - 20, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + box.width - 20 - i * 26, y);
    await beforeRelease?.();
    await page.mouse.up();
  };

  // Everything B's phone is told, to prove that A's private goals never reach it.
  const heard = [];
  b.on('websocket', (ws) => ws.on('framereceived', (f) => heard.push(String(f.payload))));
  b.on('response', (r) => { if (r.url().includes('/api/')) r.text().then((t) => heard.push(t), () => {}); });
  const quietAbout = (text) => expect(heard.some((h) => h.includes(text))).toBe(false);

  await step('both start with an empty kelp bed', async () => {
    await open(b, '/');
    for (const page of [a, b]) {
      await expect(heading(page, 'Nothing to forage yet')).toBeVisible(slow);
      await expect(btn(page, 'Drink a glass of water')).toBeVisible(slow);
    }
    await shot('empty');
  });

  await step('a starter is planted with one tap, in the right part of the day', async () => {
    await btn(a, 'Drink a glass of water').click();
    await expect(row(a, 'Drink a glass of water', 'not done yet today')).toBeVisible(slow);
    await shot('first-goal', { only: 'a' });
  });

  await step('the editor blocks what cannot work and keeps every field', async () => {
    await btn(a, 'Add a goal').click();
    await a.getByRole('button', { name: /Write my own/ }).click();
    await expect(heading(a, 'New goal')).toBeVisible(slow);
    await expect(btn(a, 'Save')).toBeDisabled();
    await a.getByLabel('I will…').fill('Sketch the Quillwort lighthouse');
    await a.getByLabel(/^Tiny version/).fill('Draw one window');
    await btn(a, 'put the kettle on').click();
    await expect(a.getByText('After I put the kettle on, I will sketch the Quillwort lighthouse.')).toBeVisible();
    await a.getByRole('radio', { name: 'Some days' }).click();
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) await a.getByRole('checkbox', { name: d }).click();
    await expect(a.getByText('Pick at least one day.')).toBeVisible();
    await expect(btn(a, 'Save')).toBeDisabled();
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await a.getByRole('checkbox', { name: d }).click();
    await a.getByRole('radio', { name: 'Evening' }).click();
    await a.getByRole('radio', { name: /Play/ }).click();
    await shot('editor', { only: 'a', fullPage: true });
    await btn(a, 'Save').click();
    await expect(row(a, 'Sketch the Quillwort lighthouse', 'not done yet today')).toBeVisible(slow);
    await menu(a, 'Sketch the Quillwort lighthouse', 'Open');
    await btn(a, 'Edit goal').click();
    await ready(a);
    await reload(a);
    await expect(a.getByLabel('I will…')).toHaveValue('Sketch the Quillwort lighthouse', slow);
    await expect(a.getByLabel(/^Tiny version/)).toHaveValue('Draw one window');
    await expect(a.getByLabel(/^After I/)).toHaveValue('put the kettle on');
    await expect(a.getByRole('radio', { name: 'Some days' })).toBeChecked();
    await expect(a.getByRole('radio', { name: 'Evening' })).toBeChecked();
  });

  await step('a tap is a dive', async () => {
    await open(a, '/');
    await row(a, 'Drink a glass of water', 'not done').click();
    await a.waitForTimeout(200);
    await shot('dive', { only: 'a' });
    await expect(toast(a)).toBeVisible(slow);
    await expect(a.getByText('1 gathered today')).toBeVisible(slow);
    await expect(row(a, 'Drink a glass of water', 'done')).toBeVisible();
    await a.waitForTimeout(1400);
    await shot('gathered', { only: 'a' });
  });

  await step('a long press is the tiny version, and the last one fills the belly', async () => {
    await press(a, row(a, 'Sketch the Quillwort lighthouse', 'not done'), 650);
    await expect(row(a, 'Sketch the Quillwort lighthouse', 'done, tiny version')).toBeVisible(slow);
    await expect(a.getByText('2 gathered today')).toBeVisible(slow);
    await a.waitForTimeout(1300);
    await shot('belly-full', { only: 'a' });
    await menu(a, 'Sketch the Quillwort lighthouse', 'Open');
    await expect(a.getByRole('img', { name: /Last 14 days: .*tiny on 1/ })).toBeVisible(slow);
    await a.waitForTimeout(1500);
    await shot('detail', { only: 'a', fullPage: true });
  });

  await step('untick puts it back, and a goal without a tiny version asks for one', async () => {
    await open(a, '/');
    // Finished groups start folded.
    await a.getByRole('button', { name: /^Evening/ }).click();
    await menu(a, 'Sketch the Quillwort lighthouse', 'Untick');
    await expect(row(a, 'Sketch the Quillwort lighthouse', 'not done')).toBeVisible(slow);
    await expect(a.getByText('1 gathered today')).toBeVisible();

    await open(a, '/new?title=Tidy%20one%20pocket');
    await expect(a.getByLabel('I will…')).toHaveValue('Tidy one pocket', slow);
    await btn(a, 'Save').click();
    await expect(heading(a, 'Forage')).toBeVisible(slow);
    await open(a, '/');
    await press(a, row(a, 'Tidy one pocket', 'not done'), 650);
    await expect(a.getByRole('dialog', { name: "What's the tiny version?" })).toBeVisible(slow);
    await shot('ask-tiny', { only: 'a' });
    await a.getByRole('textbox', { name: 'Tiny version' }).fill('Empty one receipt');
    await btn(a, 'Save and tick').click();
    await expect(row(a, 'Tidy one pocket', 'done, tiny version')).toBeVisible(slow);
  });

  await step('a swipe sets a goal aside, and Undo brings it back', async () => {
    const title = 'Sketch the Quillwort lighthouse';
    await swipeLeft(a, row(a, title), () => shot('swipe', { only: 'a' }));
    await expect(a.getByText('1 set aside for today')).toBeVisible(slow);
    await expect(row(a, title)).toHaveCount(0);
    await a.getByRole('status').filter({ hasText: 'Set aside for today' }).getByRole('button', { name: 'Undo' }).click();
    await expect(row(a, title, 'not done')).toBeVisible(slow);
    await menu(a, title, 'Not today');
    await a.getByRole('button', { name: '1 set aside for today' }).click();
    await expect(btn(a, `Bring back ${title}`)).toBeVisible(slow);
    await shot('set-aside', { only: 'a' });
    await btn(a, `Bring back ${title}`).click();
    await expect(row(a, title, 'not done')).toBeVisible(slow);
  });

  await step("B's phone never learned any of it", async () => {
    await expect(heading(b, 'Nothing to forage yet')).toBeVisible();
    for (const t of ['Quillwort', 'Drink a glass', 'one pocket', 'gathered']) await expect(b.getByText(t)).toHaveCount(t === 'Drink a glass' ? 1 : 0);
    quietAbout('Quillwort');
    quietAbout('Tidy one pocket');
  });

  await step('B finds an idea, plants it and ticks it: the Pearl is whole', async () => {
    await btn(b, 'Browse ideas').click();
    await expect(heading(b, 'Goal ideas')).toBeVisible(slow);
    await shot('ideas', { only: 'b' });
    await btn(b, 'Low battery').click();
    await b.getByRole('searchbox', { name: 'Search ideas' }).fill('zzz');
    await expect(heading(b, 'Nothing by that name.')).toBeVisible(slow);
    await btn(b, 'All').click();
    await b.getByRole('searchbox', { name: 'Search ideas' }).fill('glass of');
    await b.getByRole('button', { name: /Drink a glass of water/ }).click();
    await shot('idea-sheet', { only: 'b' });
    await btn(b, 'Add as is').click();
    await expect(b.getByText('In your Forage').first()).toBeVisible(slow);
    await open(b, '/');
    await row(b, 'Drink a glass of water', 'not done').click();
    await expect(toast(b)).toContainText(/Pearl/i, slow);
    await shot('pearl', { only: 'b' });
  });

  await step('A shares the title of one goal; Forage on B still says nothing', async () => {
    await menu(a, 'Sketch the Quillwort lighthouse', 'Open');
    await btn(a, 'Edit goal').click();
    await a.getByRole('radio', { name: /Shown/ }).click();
    await expect(a.getByText(/sees the title and icon, and a mark when you finish/)).toBeVisible(slow);
    await a.waitForTimeout(900);
    await expect(a.getByText(/sees the title and icon, and a mark when you finish/)).toBeInViewport(slow);
    await shot('sharing', { only: 'a', fullPage: true });
    await btn(a, 'Save').click();
    await expect(heading(a, 'Goal')).toBeVisible(slow);
    await btn(a, 'Done today').click();
    await expect(btn(a, 'Done for today')).toBeVisible(slow);
    await b.waitForTimeout(2500);
    await expect(b.getByText('Quillwort')).toHaveCount(0);
    await expect(b.getByText('1 gathered today')).toBeVisible();
  });

  await step('a goal of ours sits in both lists, and B sees that A has been', async () => {
    const title = 'Water before anything';
    await goto(a, '/f/pet-holdfasts/plant/new?t=table-water');
    await btn(a, 'Plant it').click(slow);
    await expect(a).toHaveURL(/\/f\/pet-holdfasts\/?$/, slow);
    await goto(b, '/f/pet-holdfasts');
    await btn(b, 'Join in').click(slow);
    await b.getByRole('dialog').getByRole('button', { name: 'Join in' }).click(slow);
    await expect(btn(b, `Tick ${title}`)).toBeVisible(slow);
    for (const page of [a, b]) {
      await open(page, '/');
      await expect(row(page, title, 'not done')).toContainText('Ours', slow);
    }
    await row(a, title).click();
    await expect(row(a, title, 'done')).toBeVisible(slow);
    await expect(row(b, title, 'not done')).toContainText('dived for this one today', slow);
    await shot('ours');
  });

  await step('an exercise opens with the way back, and Forage asks when nothing was logged', async () => {
    const title = 'Name one feeling';
    await open(a, '/new?idea=mind-name');
    await expect(a.getByLabel('Opens').first()).toBeVisible(slow);
    await btn(a, 'Save').click();
    await expect(row(a, title, 'not done')).toBeVisible(slow);
    await shot('launch-row', { only: 'a' });
    await row(a, title).click();
    await expect.poll(() => path(a), slow).toMatch(/^\/f\/pet-checkin\/new\?.*item=/);
    const url = new URL(await a.evaluate(() => window.location.href));
    const id = url.searchParams.get('item');
    expect(url.searchParams.get('from')).toBe(`/f/pet-goals/?returned=${id}`);
    await open(a, `/?returned=${encodeURIComponent(id)}`);
    await expect(a.getByRole('dialog', { name: 'Did you do it?' })).toBeVisible(slow);
    await shot('did-you', { only: 'a' });
    await btn(a, 'Tick it').click();
    await expect(row(a, title, 'done')).toBeVisible(slow);
    expect(await path(a)).toBe('/f/pet-goals');
  });

  await step('resting, waking, tucking away and bringing back', async () => {
    await menu(a, 'Tidy one pocket', 'Open').catch(async () => {
      await open(a, '/');
      await a.getByRole('button', { name: /^Any time/ }).click();
      await menu(a, 'Tidy one pocket', 'Open');
    });
    await btn(a, 'More').click();
    await a.getByRole('menuitem', { name: 'Rest this goal…' }).click();
    await a.waitForTimeout(400);
    await shot('rest-sheet', { only: 'a' });
    await btn(a, 'Let it rest').click();
    await expect(btn(a, 'Wake now')).toBeVisible(slow);
    await open(a, '/tucked');
    await btn(a, 'Wake Tidy one pocket now').click();
    await expect(a.getByText('Nothing resting.')).toBeVisible(slow);
    await open(a, '/');
    await a.getByRole('button', { name: /^Any time/ }).click();
    await menu(a, 'Tidy one pocket', 'Open');
    await btn(a, 'More').click();
    await a.getByRole('menuitem', { name: 'Tuck away' }).click();
    await a.getByRole('dialog', { name: 'Tuck this away?' }).getByRole('button', { name: 'Tuck away' }).click();
    await expect(heading(a, 'Forage')).toBeVisible(slow);
    await open(a, '/tucked?tab=away');
    await expect(a.getByText('Tidy one pocket')).toBeVisible(slow);
    await shot('tucked', { only: 'a' });
    await btn(a, 'Bring back Tidy one pocket').click();
    await expect(a.getByText("Nothing tucked away. Everything's out in the kelp.")).toBeVisible(slow);
  });

  await step('a double tap is one dive, and the next goal keeps its place', async () => {
    const chores = ['Fold one shirt', 'Fold two socks', 'Fold three towels'];
    for (const t of [...chores, 'Wipe the table']) {
      await open(a, `/new?title=${encodeURIComponent(t)}&part=afternoon`);
      await btn(a, 'Save').click(slow);
      await expect(row(a, t, 'not done')).toBeVisible(slow);
    }
    await a.evaluate(() => {
      window.pgTaps = [];
      window.addEventListener('click', (e) => window.pgTaps.push(e.timeStamp), true);
    });
    // Waiting for the page after each touch makes the second tap over a second late on a crowded machine, so all four
    // touches are sent without waiting. The gap is still measured in the page: if it was too long for a double tap, the
    // menu it rightly opened is put away and the next goal gets its turn.
    const cdp = await a.context().newCDPSession(a);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    let gap = Infinity;
    for (const t of chores) {
      await row(a, t, 'not done').scrollIntoViewIfNeeded();
      const box = await row(a, t, 'not done').boundingBox();
      const [x, y] = [box.x + 90, box.y + box.height / 2];
      await a.evaluate(() => { window.pgTaps.length = 0; });
      const down = [touch('touchStart', [{ x, y }]), touch('touchEnd', [])];
      await new Promise((done) => { setTimeout(done, 120); });
      await Promise.all([...down, touch('touchStart', [{ x, y }]), touch('touchEnd', [])]);
      await expect(row(a, t, 'done')).toBeVisible(slow);
      await a.waitForTimeout(2600); // the finished row has sunk by now
      gap = await a.evaluate(() => (window.pgTaps.length === 2 ? window.pgTaps[1] - window.pgTaps[0] : Infinity));
      log(`the two taps on "${t}" were ${Math.round(gap)} ms apart`);
      if (gap > 550) {
        await a.keyboard.press('Escape');
        await a.waitForTimeout(700);
        continue;
      }
      const next = chores[chores.indexOf(t) + 1] ?? 'Wipe the table';
      await expect(row(a, next, 'not done')).toBeVisible();
      await expect(a.getByRole('menuitem')).toHaveCount(0);
      const waiting = await row(a, next).boundingBox();
      const finished = await row(a, t).boundingBox();
      expect(waiting.y < finished.y).toBe(true);
      break;
    }
    expect(gap).toBeLessThan(550);
  });

  await step('the keyboard ticks too, and a goal opened by a link leads back to Today', async () => {
    await row(a, 'Wipe the table', 'not done').focus();
    await a.keyboard.press('Enter');
    await expect(row(a, 'Wipe the table', 'done')).toBeVisible(slow);
    await menu(a, 'Wipe the table', 'Open');
    await expect(heading(a, 'Wipe the table')).toBeVisible(slow);
    const goal = (await path(a)).replace('/f/pet-goals', '');
    await open(a, goal);
    await btn(a, 'Back').click(slow);
    await expect(heading(a, 'Forage')).toBeVisible(slow);
    await expect.poll(() => path(a), slow).toMatch(/^\/f\/pet-goals\/?$/);
  });

  await step('without signal a goal is planted and ticked, once, and arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/, /Failed to fetch/);
    await open(a, '/');
    await a.context().setOffline(true);
    await btn(a, 'Add a goal').click();
    await a.getByRole('button', { name: /Write my own/ }).click();
    await a.getByLabel('I will…').fill('Hum in the hallway');
    await btn(a, 'Save').click();
    await row(a, 'Hum in the hallway', 'not done').click(slow);
    await expect(row(a, 'Hum in the hallway', 'done')).toBeVisible(slow);
    await shot('offline', { only: 'a' });
    await a.context().setOffline(false);
    await a.waitForTimeout(4000);
    await reload(a);
    await a.getByRole('button', { name: /^Any time/ }).click(slow);
    await expect(a.getByRole('button', { name: /^Hum in the hallway, done/ })).toHaveCount(1, slow);
  });

  await step('Low Tide: the list sleeps, a squeeze is plenty, and the tide comes back in', async () => {
    await goto(a, '/f/pet-cove/low-tide');
    await a.getByRole('switch', { name: 'Low Tide' }).click();
    await expect(a.getByRole('switch', { name: 'Low Tide' })).toBeChecked(slow);
    await open(a, '/');
    await expect(heading(a, 'Low Tide')).toBeVisible(slow);
    await expect(a.getByText('Hum in the hallway')).toHaveCount(0);
    await shot('low-tide', { only: 'a' });
    await btn(a, 'Just a squeeze').click();
    await expect(a.getByText("Squeezed. That's plenty.")).toBeVisible(slow);
    await btn(a, 'Peek at my list').click();
    await expect(a.getByText('Hum in the hallway').or(a.getByRole('button', { name: /^Any time/ })).first()).toBeVisible(slow);
    await shot('low-tide-peek', { only: 'a' });
    await btn(a, 'Tuck the list back in').click();
    await btn(a, "Tide's coming in").click();
    await btn(a, 'Bring it in').click();
    await expect(heading(a, 'Low Tide')).toHaveCount(0, slow);
  });

  await step('a tick in the Cove shows here, and the other way round, without a reload', async () => {
    await open(b, '/new?title=Water%20the%20basil');
    await btn(b, 'Save').click();
    await expect(row(b, 'Water the basil', 'not done')).toBeVisible(slow);
    await goto(b, '/f/pet-cove');
    // On a first visit the Cove introduces my otter before it shows the day.
    const tick = btn(b, 'Tick Water the basil');
    const skip = btn(b, 'Skip for now');
    await expect(skip.or(tick).first()).toBeVisible(slow);
    if (await skip.isVisible()) await skip.click();
    await tick.click(slow);
    await expect(btn(b, 'Water the basil, done')).toBeVisible(slow);
    await btn(b, 'All of today').click();
    await expect(b.getByText('2 gathered today')).toBeVisible(slow);
    await shot('from-the-cove', { only: 'b' });
  });
}
