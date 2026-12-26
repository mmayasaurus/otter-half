// The Adventure's home on two phones: one roster, two ends, the chart, shared settings, a moment kept for two, news of the other
// end, a line that lights once per member, a level for the pair, offline and back.
// The stops themselves belong to other features, so /dev/walk plays them here.
export const timeout = 900;
export const endlessAnimations = true;

export default async function ({ a, b, step, shot, expect, open, goto, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const both = [a, b];
  const id = (page, name) => page.getByTestId(name);
  const button = (page, name) => page.getByRole('button', { name });
  const go = (page) => id(page, 'hub-go');
  const ceremony = (page) => id(page, 'hub-ceremony');
  const setting = (page, name) => page.getByRole('switch', { name });
  const noSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const walk = async (page, name) => {
    await id(page, `walk-${name}`).click();
    await expect(id(page, 'walk-said')).toHaveText(`done ${name}`);
  };
  /** Playing earns levels along the way: closes such a card if one is up. */
  const levelSeen = async (page) => {
    await page.waitForTimeout(1500);
    if (await ceremony(page).isVisible()) await ceremony(page).getByRole('button', { name: 'Lovely' }).click();
    await expect(ceremony(page)).toHaveCount(0);
  };
  const close = async (page, title, name) => {
    await expect(ceremony(page).getByRole('heading')).toHaveText(title);
    await ceremony(page).getByRole('button', { name }).click();
  };

  await step('the prologue, one card at a time or all at once', async () => {
    await expect(a.getByText(/warm sea of small islands/)).toBeVisible();
    await shot('prologue-1');
    await button(a, 'Next').click();
    await expect(a.getByText(/Loose Ends turn up/)).toBeVisible();
    await expect(a.getByRole('img', { name: 'Card 2 of 3' })).toBeVisible();
    await shot('prologue-2');
    await button(b, 'Skip the speech').click();
    await button(a, 'Next').click();
    for (const page of both) await expect(page.getByText(/Form 1-A/)).toBeVisible();
  });

  await step('both sign in the same second: one campaign, at the pace that was picked', async () => {
    for (const page of both) await page.getByRole('radio', { name: 'Mostly weekends' }).click();
    await shot('roster');
    await Promise.all(both.map((page) => button(page, /^Sign /).click()));
    for (const page of both) await expect(button(page, 'Make my Tender')).toBeVisible();
    await shot('hand-off');
  });

  await step('one Tender: Home, the sworn-in card, and Fray at the other end', async () => {
    await open(a, '/dev/seed');
    await close(a, 'Tender Mo, Whipcord.', 'To the map');
    await expect(button(a, 'Mo, Whipcord, level 1, you')).toBeVisible();
    await expect(button(a, 'Fray, holding the spare end')).toBeVisible();
    await expect(b.getByText(/Mo has tied on to one end/)).toBeVisible();
    await expect(button(a, '9 Steps').or(button(a, '3 Steps'))).toBeVisible();
    await shot('home-alone');
    await reload(a);
    await expect(go(a)).toBeVisible();
    await expect(ceremony(a)).toHaveCount(0);
  });

  await step('the second Tender: two ends held, once', async () => {
    await open(b, '/dev/seed');
    await expect(ceremony(b).getByText('Two ends held.')).toBeVisible();
    await expect(ceremony(a).getByRole('heading')).toHaveText('Pip has tied on. Two ends held.');
    await shot('ceremony-joined');
    await close(b, 'Tender Pip, Kelpwright.', 'To the map');
    await close(a, 'Pip has tied on. Two ends held.', 'Welcome aboard');
    for (const page of both) {
      await expect(page.getByText('You are both here.')).toBeVisible();
      await expect(button(page, /^Pip, Kelpwright, level 1/)).toBeVisible();
      await expect(button(page, 'Fray, holding the spare end')).toHaveCount(0);
      expect(await noSideways(page)).toBe(true);
    }
    for (const page of both) await expect(id(page, 'hub-recap')).toHaveCount(0); // the cards have told it
    await shot('home-together');
  });

  await step('islands are addresses', async () => {
    await button(a, 'Whole chart').click();
    await expect(id(a, 'hub-map')).toHaveAttribute('data-open', 'true');
    await shot('whole-chart');
    await a.getByRole('button', { name: /Greenhush/ }).first().click();
    await expect(id(a, 'hub-island')).toHaveAttribute('data-state', 'reachable');
    await reload(a);
    await expect(id(a, 'hub-island')).toHaveAttribute('data-state', 'reachable');
    await shot('island');
    await open(a, '/island/pebble-harbor');
    await expect(id(a, 'hub-island')).toContainText('Arrive: now.');
    await open(a, '/island/nowhere');
    await expect(a).toHaveURL(/\/f\/rpg-hub\/?$/);
    await expect(go(a)).toBeVisible();
  });

  await step('settings: the pace for both, an ask that stands for the pair, and the Kettle', async () => {
    await button(b, 'Adventure settings').click();
    await b.getByRole('radio', { name: 'A little most days' }).click();
    await expect(a.getByText('The pace is now A little most days.')).toBeVisible();
    await button(a, 'Adventure settings').click();
    await setting(a, /Gentler untanglings/).click();
    await expect(b.getByText('On for the pair right now.')).toBeVisible();
    await expect(b.getByText('Resting while a gentler ask stands.')).toBeVisible();
    await shot('settings');
    await a.getByRole('radio', { name: 'Deep Coals' }).click();
    await expect(a.getByText('Right now the Kettle asks at: Embers.')).toBeVisible();
    await b.getByRole('radio', { name: 'Deep Coals' }).click();
    for (const page of both) await expect(page.getByText('Right now the Kettle asks at: Deep Coals.')).toBeVisible();
    await b.getByRole('radio', { name: 'Sparks' }).click();
    await expect(a.getByText('Right now the Kettle asks at: Sparks.')).toBeVisible();
    await setting(b, 'Harbor news').click();
    await reload(b);
    await expect(setting(b, 'Harbor news')).not.toBeChecked();
    for (const page of both) await open(page, '/');
  });

  await step('sworn in through the real rpg-story, once for the pair', async () => {
    await Promise.all(both.map((page) => go(page).click()));
    for (const page of both) await expect(page).toHaveURL(/\/f\/rpg-story\/r\/[\w-]+/);
    expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
    await open(b, '/');
    await expect(go(b)).not.toHaveAccessibleName(/Get sworn in properly/);
    await shot('swearing-in');
    await open(a, '/dev/walk');
    await expect(id(a, 'walk-settings')).toHaveText('gentler, sealed table');
    await walk(a, 'sworn');
    await expect(go(b)).toHaveAccessibleName(/^Set out: /);
  });

  await step('one leg for two: setting out opens the real rpg-expedition and moves the card on the other phone', async () => {
    await open(a, '/');
    await go(a).click();
    await expect(a).toHaveURL(/\/f\/rpg-expedition\/e\/[\w-]+/);
    await expect(b.getByText('Leg 1 of 1 · stop 1 of 5')).toBeVisible();
    await expect(button(b, /^Chapter 0, .+ Open the trail\./)).toBeVisible();
    await expect(go(b)).toHaveAccessibleName(/Free while you are both here/);
    await shot('on-the-way');
  });

  await step('with nobody else around, up to the moment that is kept for two', async () => {
    await open(a, '/dev/walk');
    // side by side first: those stops are free, and a fork wants two picks
    await open(b, '/dev/walk');
    for (let n = 0; n < 3; n++) {
      const [ahead] = await Promise.all([id(a, 'walk-next').innerText(), expect(id(b, 'walk-here')).toHaveText('both here')]);
      await walk(a, 'open');
      if (ahead.includes(' ')) await walk(b, 'open');
      await expect(id(a, 'walk-next')).toHaveText('run open');
      await walk(a, 'finish');
      await expect(id(a, 'walk-next')).not.toHaveText('run open');
    }
    await goto(b, '/'); // the app's home: the partner is around, only not in the Adventure
    await expect(id(a, 'walk-here')).toHaveText('on my own', { timeout: 60_000 }); // twenty seconds of grace
    if (!/snarl/.test(await id(a, 'walk-next').innerText())) {
      await walk(a, 'open');
      await walk(a, 'finish');
    }
    await expect(id(a, 'walk-next')).toContainText('snarl');
    await walk(a, 'open');
    await button(a, 'To the hub').click();
    await levelSeen(a);
    await expect(id(a, 'hub-for-two')).toContainText(/for two/i);
    await expect(id(a, 'hub-for-two')).toContainText('Invitation');
    await expect(go(a)).toHaveAccessibleName(/is saved for two\. Meanwhile:/);
    await id(a, 'hub-for-two').scrollIntoViewIfNeeded();
    await shot('for-two');
  });

  await step('news of the other end: the Yarn so far, read once', async () => {
    await open(b, '/');
    await levelSeen(b);
    const slip = id(b, 'hub-recap');
    await expect(slip).toBeVisible();
    await expect(slip).toContainText('Best roll: a flourish on Wits, 14 on the dice.');
    await expect(slip).not.toContainText(/ago|yesterday|hours|days/);
    await expect(id(a, 'hub-recap')).toHaveCount(0);
    await expect(go(b)).toHaveAccessibleName(/^Together now:/);
    await expect(go(a)).toHaveAccessibleName(/^Together now:/);
    await slip.scrollIntoViewIfNeeded();
    await shot('recap');
    await slip.getByRole('button', { name: 'Lovely' }).click();
    await expect(slip).toHaveCount(0);
    await reload(b);
    await expect(go(b)).toBeVisible();
    await expect(id(b, 'hub-recap')).toHaveCount(0);
  });

  await step('the line is tied: it lights on each phone once, and the level is for the pair', async () => {
    await open(a, '/dev/walk');
    await walk(a, 'finish');
    await expect(go(b)).toHaveAccessibleName(/Pebble Harbor/);
    await levelSeen(b);
    await shot('tie-up');
    await walk(a, 'tie');
    await expect(id(b, 'hub-map')).toHaveAttribute('data-open', 'true');
    await shot('line-lighting');
    await expect(ceremony(b).getByRole('heading')).toHaveText('Pebble Harbor is tied.', { timeout: 15000 });
    await shot('ceremony-tied');
    await close(b, 'Pebble Harbor is tied.', 'Onward');
    await walk(a, 'star');
    await walk(a, 'grow');
    await expect(ceremony(b).getByRole('heading')).toHaveText(/^Level \d+$/);
    await shot('ceremony-level');
    await ceremony(b).getByRole('button', { name: 'Lovely' }).click();
    await button(a, 'To the hub').click();
    await close(a, 'Pebble Harbor is tied.', 'Onward');
    await expect(ceremony(a).getByRole('heading')).toHaveText(/^Level \d+$/);
    await ceremony(a).getByRole('button', { name: 'Lovely' }).click();
    await reload(b);
    for (const page of both) {
      await expect(page.getByText(/Chapter 1/)).toBeVisible();
      await expect(ceremony(page)).toHaveCount(0);
    }
    await button(b, /Pebble Harbor/).first().click();
    await expect(id(b, 'hub-island')).toContainText('Your star here: Biscuit.');
    await shot('home-later');
    await open(b, '/');
  });

  await step('the only ask is withdrawn, and keys that both hold count', async () => {
    for (const page of both) await button(page, 'Adventure settings').click();
    await setting(a, /Gentler untanglings/).click();
    await expect(b.getByText('On for the pair right now.')).toHaveCount(0);
    for (const page of both) await setting(page, /Open table/).click();
    await open(b, '/dev/walk');
    await expect(id(b, 'walk-settings')).toHaveText('standard, open table');
    await open(b, '/');
    await a.goBack();
    await expect(go(a)).toBeVisible();
  });

  await step('offline: the hub opens from the cache and says what has to wait', async () => {
    await a.context().setOffline(true);
    await button(a, 'Adventure settings').click();
    await expect(a.getByText(/These need a connection/)).toBeVisible();
    await expect(setting(a, /Gentler untanglings/)).toBeDisabled();
    await a.getByRole('radio', { name: 'Sparks' }).click(); // the hub's own notes are kept and sent later
    await expect(a.getByText('Right now the Kettle asks at: Sparks.')).toBeVisible();
    await a.goBack();
    await go(a).click();
    await expect(a.getByText('The lines need a connection for this one.', { exact: false }).first()).toBeVisible();
    await expect(go(a)).toBeEnabled();
    await shot('offline');
    await a.context().setOffline(false);
    await button(b, 'Adventure settings').click();
    await b.getByRole('radio', { name: 'Embers' }).click();
    await expect(b.getByRole('radio', { name: 'Embers' })).toBeChecked();
    await expect(b.getByText('Right now the Kettle asks at: Sparks.')).toBeVisible();
  });

  await step("the card and the today line of the app's home", async () => {
    await open(b, '/');
    await expect(go(b)).toBeVisible();
    await b.waitForTimeout(2500); // the hint for today is written a second after things settle
    await open(b, '/dev/home'); // the app's home picks a few cards by itself, so the card is looked at on the bench
    await expect(id(b, 'home-card')).toContainText('Chapter 1');
    await expect(id(b, 'home-card').getByRole('button')).toHaveText(/Set out: /);
    await expect(id(b, 'home-today')).toHaveText(/Lines tended today \(done\)|Steps? ready \(open\)/);
    await shot('home-card', { only: 'b' });
    await id(b, 'home-card').getByRole('button').click();
    await expect(go(b)).toBeVisible();
  });
}
