// One chart on two phones: a note further up, two picks in shells, a night alone with Fray, a stall, and the top.
// Stops of the sibling modules (fights, talks, the Kettle) are finished from /dev, so this file tests the road itself.
export const timeout = 900;
const HOME = '/f/rpg-expedition';
const EXP = `${HOME}/e/x-fx0-0`;

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const both = [a, b];
  const long = { timeout: 45_000 };
  const button = (page, name) => page.getByRole('button', { name });
  const dock = (page) => page.getByTestId('dock');
  const node = (page, id) => page.locator(`[data-testid="road"] button[data-node="${id}"]`);
  const marker = (page) => page.getByTestId('marker');
  const facts = (page) => page.getByTestId('facts');
  const bench = async (page, name, ...more) => {
    await goto(page, `${HOME}/dev`);
    for (const n of [name, ...more]) {
      const btn = page.getByRole('button', { name: n, exact: true });
      await expect(btn).toBeEnabled(long);
      await btn.click();
      await expect(page.getByRole('status').first()).toHaveText(/: done$/, long);
    }
  };
  const seal = async (page, id, label) => {
    await node(page, id).click();
    await expect(page.getByTestId('node-card')).toBeVisible();
    await button(page, label).click();
  };
  /** Whoever opens a stop is walked into it once the pair has hopped over. */
  const walkedIn = (page) => page.waitForURL((url) => !url.pathname.startsWith(HOME), long);
  const map = async (page) => {
    await goto(page, EXP);
    await expect(dock(page)).toBeVisible(long);
  };

  await step('sign up, and look at a drawer with no chart unrolled', async () => {
    await goto(a, `${HOME}/dev`);
    await expect(facts(a)).toContainText('Hero: Wren', long);
    await goto(b, `${HOME}/dev`);
    await expect(facts(b)).toContainText('Hero: Tansy', long);
    await goto(a, HOME);
    await expect(a.getByText('No chart unrolled')).toBeVisible(long);
    await shot('no-chart', { only: 'a' });
    await button(a, 'Set out').click();
    await expect(a.getByTestId('briefing')).toBeVisible(long);
    await expect(a.getByText('5 stops, start to finish.')).toBeVisible();
    await shot('prologue-briefing', { only: 'a' });
  });

  await step('a nine-row chart: both briefings, and pockets from two bags', async () => {
    await bench(a, 'Unroll the practice chart');
    for (const page of both) {
      await goto(page, HOME);
      await expect(page.getByText('9 stops, a Kettle stop halfway.')).toBeVisible(long);
    }
    await button(a, 'Pocket 1, empty').click();
    await button(a, /Sturdy Patch/).click();
    await expect(button(a, /Pocket 1: Sturdy Patch/)).toBeVisible();
    await shot('briefing');
    await button(a, 'Set off').click();
    await expect(dock(a)).toHaveAttribute('data-dock', 'go', long);
    await expect(b.getByRole('img', { name: /Pocket 1: Sturdy Patch/ })).toBeVisible(long);
    await button(b, 'Set off').click();
    await expect(dock(b)).toHaveAttribute('data-dock', 'go', long);
    await expect(a.getByTestId('party-strip')).toContainText('Supplies: 1', long);
    await a.waitForTimeout(900);
    await shot('map');
  });

  await step('A pins a Waymark for later; B sees a folded tag and none of its words', async () => {
    await node(a, 'n10').click();
    await button(a, 'Leave a Waymark').click();
    await a.getByLabel('What does it say?').fill('Boots <b>off</b>, this one is ticklish');
    await button(a, 'Biscuit').click();
    await a.getByRole('switch', { name: /Opens when we get there/ }).click();
    await shot('waymark-desk', { only: 'a' });
    await button(a, 'Pin it').click();
    await expect(a.getByTestId('waymark')).toContainText('Boots <b>off</b>');
    await a.keyboard.press('Escape');
    await expect(node(b, 'n10')).toHaveAttribute('aria-label', /Has a Waymark/, long);
    await node(b, 'n10').click();
    await expect(b.getByText('For when we get there.')).toBeVisible();
    await expect(b.getByText('ticklish')).toHaveCount(0);
    await shot('waymark-folded', { only: 'b' });
    await b.keyboard.press('Escape');
  });

  await step('the first stop, then the same way without a word', async () => {
    await button(a, 'Go in').click();
    await expect(dock(b)).toHaveAttribute('data-dock', 'resume', long);
    await expect(button(b, 'Join Wren')).toBeVisible();
    await walkedIn(a);
    await bench(a, 'We both finished it');
    await map(a);
    await expect(dock(a)).toHaveAttribute('data-dock', 'fork', long);
    await expect(dock(b)).toHaveAttribute('data-dock', 'fork', long);
    await seal(a, 'n10', 'Seal this way');
    await expect(dock(a)).toHaveAttribute('data-dock', 'sealed', long);
    await expect(dock(b)).toContainText('Wren has a pick sealed here.', long);
    // which one it is stays in the shell
    await expect(node(b, 'n10')).not.toHaveAttribute('aria-label', /pick/);
    await expect(node(b, 'n12')).not.toHaveAttribute('aria-label', /pick/);
    await shot('sealed');
    await seal(b, 'n10', 'Seal and see');
    await expect(a.getByTestId('fork-reveal')).toHaveAttribute('data-outcome', 'agreed', long);
    await expect(a.getByTestId('reveal-line')).toHaveText('In Sync. Tether +1.', long);
    await shot('reveal-agreed', { only: 'a' });
    await expect(dock(a)).toHaveAttribute('data-dock', 'resume', long);
    await expect(marker(a)).toHaveAttribute('data-at', 'n10');
    await expect(button(a, 'Join Tansy')).toBeVisible();
  });

  await step('the Waymark opens by itself on arrival', async () => {
    // B opened the stop and is about to walk in: the note comes first, and stays until it is put away
    await expect(b.getByTestId('waymark')).toContainText('Boots <b>off</b>, this one is ticklish', long);
    await b.waitForTimeout(2000);
    await expect(b.getByTestId('waymark')).toBeVisible();
    await shot('waymark-open', { only: 'b' });
    await b.keyboard.press('Escape');
    await walkedIn(b);
    await bench(b, 'We both finished it');
    await expect(facts(b)).toContainText('Tether: 1', long);
    await map(b);
  });

  await step('two ideas: the split is told the same way on both phones', async () => {
    await expect(dock(a)).toHaveAttribute('data-dock', 'fork', long);
    await expect(dock(b)).toHaveAttribute('data-dock', 'fork', long);
    await seal(a, 'n20', 'Seal this way');
    await expect(dock(b)).toContainText('Wren has a pick sealed here.', long);
    await seal(b, 'n21', 'Seal and see');
    await expect(a.getByTestId('fork-reveal')).toHaveAttribute('data-outcome', 'split', long);
    const line = a.getByTestId('reveal-line');
    await expect(line).toHaveText(/^The coin says (Wren|Tansy)\. The next split goes to (Wren|Tansy)\.$/, long);
    const told = await line.textContent(); // before the picture: the reveal is over after a breath
    await shot('reveal-split', { only: 'a' });
    await walkedIn(b);
    await map(b);
    await expect(b.getByTestId('fork-line').or(b.getByTestId('reveal-line'))).toHaveText(told, long);
  });

  await step('Tansy puts the phone away: Wren opens a cache alone, for a Step', async () => {
    await bench(b, 'We both finished it');
    await map(b);
    await expect(dock(b)).toHaveAttribute('data-dock', 'go', long);
    await b.goto('about:blank');
    await bench(a, 'Steps 1');
    await map(a);
    await expect(dock(a)).toContainText('Uses 1 of your one Step', { timeout: 150_000 });
    await button(a, 'Go in').click();
    await expect(a.getByTestId('cache')).toHaveAttribute('data-state', 'closed', long);
    await shot('cache-closed', { only: 'a' });
    await a.getByTestId('chest').click();
    await expect(a.getByText(/A crate marked SMALL CRATE/)).toBeVisible();
    await a.locator('[data-basket="1"]').click();
    await expect(a.getByText('You lean this way')).toBeVisible();
    await shot('cache-open', { only: 'a' });
    await button(a, 'Take this one').click();
    await expect(a.getByTestId('cache')).toHaveAttribute('data-state', 'done', long);
    await a.waitForTimeout(5000); // both rows of finds have dropped in
    await shot('cache-finds', { only: 'a' });
    const onward = button(a, 'Onward');
    await expect(onward).toBeVisible(long);
    await onward.click();
    await expect(dock(a)).toBeVisible(long);
  });

  await step('no Steps left: the trail rests, and there is something else to do', async () => {
    await expect(dock(a)).toHaveAttribute('data-dock', 'resting', long);
    await expect(button(a, 'Leave a Waymark')).toBeVisible();
    await shot('resting', { only: 'a' });
  });

  await step('Tansy comes back to a map that moved, and the way is free again', async () => {
    await map(b);
    await expect(b.getByTestId('since')).toContainText('Wren and Fray made it past one stop. Your finds are in the Kitbag.', long);
    await shot('since', { only: 'b' });
    await button(b, 'Got it').click();
    await expect(b.getByTestId('since')).toHaveCount(0);
    await expect(dock(a)).toHaveAttribute('data-dock', 'go', long);
    await expect(dock(a)).toContainText('Free while you are both here', long);
  });

  await step('the Kettle stop has a second half, and it comes first', async () => {
    await button(b, 'Go in').click();
    await expect(dock(a)).toHaveAttribute('data-dock', 'resume', long);
    await walkedIn(b);
    await bench(b, 'We both finished it');
    await map(b);
    for (const page of both) await expect(dock(page)).toContainText('First: The Toll Goose', long);
    await shot('follow-up');
    await button(a, 'Go in').click();
    await expect(dock(b)).toHaveAttribute('data-dock', 'follow-up', long);
    await expect(button(b, 'Back in')).toBeVisible(long);
    await walkedIn(a);
    await bench(a, 'We both finished it');
    await map(a);
    for (const page of both) await expect(dock(page)).toContainText('Next: Barnaby Crank', long);
  });

  await step('Barnaby deals in pairs: Tansy buys, Wren gets one too', async () => {
    await button(a, 'Go in').click();
    await expect(a.getByTestId('stall')).toBeVisible(long);
    await button(b, 'Join Wren').click();
    for (const page of both) await expect(page.locator('[data-good]').first()).toBeVisible(long);
    const goods = (page) => page.locator('[data-good]').evaluateAll((els) => els.map((e) => e.textContent));
    expect(await goods(b)).toEqual(await goods(a));
    expect((await goods(a)).length).toBeGreaterThanOrEqual(4);
    await a.waitForTimeout(600);
    await shot('trader');
    const purse = async (page) => Number(await page.getByTestId('purse').getAttribute('data-shells'));
    const before = await purse(a);
    await b.locator('[data-good="s2"]').click();
    await expect(button(b, /^Buy, /)).toBeVisible();
    await shot('trader-item', { only: 'b' });
    const price = Number(/\d+/.exec(await button(b, /^Buy, /).textContent())[0]);
    await button(b, /^Buy, /).click();
    await expect(a.getByTestId('stall-news')).toContainText('Tansy bought the', long);
    await expect.poll(() => purse(a), long).toBe(before - price);
    await expect(a.locator('[data-good="s2"]')).toContainText('Sold out');
    await button(a, 'Wave goodbye').click();
    await expect(dock(a)).toHaveAttribute('data-dock', 'fork', long);
    await expect(button(b, 'Back to the map')).toBeVisible(long);
    await button(b, 'Back to the map').click();
    await expect(dock(b)).toHaveAttribute('data-dock', 'fork', long);
    await node(b, 'n51').click();
    await expect(button(b, 'Visit the stall')).toBeVisible();
    await b.keyboard.press('Escape');
  });

  await step('a supply is readied, a knotty one goes sideways, and the tide keeps the rest', async () => {
    await a.getByTestId('party-strip').click();
    await button(a, 'Use').first().click();
    await expect(a.getByText('Ready for the next one', { exact: true })).toBeVisible(long);
    await shot('party', { only: 'a' });
    await button(a, 'Put it back').click();
    await expect(button(a, 'Put it back')).toHaveCount(0, long);
    await a.keyboard.press('Escape');
    await seal(a, 'n60', 'Seal this way');
    await expect(dock(b)).toContainText('Wren has a pick sealed here.', long);
    await seal(b, 'n60', 'Seal and see');
    await expect(dock(a)).toHaveAttribute('data-dock', 'resume', long);
    await walkedIn(b);
    await bench(b, 'Back to the Kettle');
    await expect(dock(a)).toHaveAttribute('data-dock', 'regrouped', long);
    await expect(marker(a)).toHaveAttribute('data-at', 'n41', long);
    await map(b);
    await expect(dock(b)).toContainText('The tide borrowed your supplies.', long);
    await expect(a.getByTestId('party-strip')).not.toContainText('Supplies: 1', long);
    await a.waitForTimeout(800);
    await shot('regrouped');
    for (const page of both) await button(page, 'Onward').click();
    await expect(marker(a)).toHaveAttribute('data-at', 'n51', long);
    await node(a, 'n60').click();
    await button(a, 'Take this way').click();
    await expect(dock(b)).toHaveAttribute('data-dock', 'resume', long);
    await walkedIn(a);
    await bench(a, 'We both finished it');
  });

  await step('a stop for two keeps until both are here', async () => {
    await b.goto('about:blank');
    await map(a);
    await expect(dock(a)).toContainText('No Step needed', { timeout: 150_000 });
    await button(a, 'Go in').click();
    await expect(dock(a)).toHaveAttribute('data-dock', 'together', long);
    await expect(button(a, 'Get my half ready')).toBeInViewport();
    await a.waitForTimeout(900);
    await expect(marker(a)).toBeInViewport();
    await shot('together', { only: 'a' });
    await map(b);
    for (const page of both) await expect(button(page, 'Go in together')).toBeVisible(long);
    await bench(b, 'We both finished it');
    await map(b);
  });

  await step('as a list, and without a signal', async () => {
    await button(a, 'More about this chart').click();
    await a.getByRole('menuitem', { name: 'As a list' }).click();
    // from where we stand upward, then what is behind us
    await expect(a.getByRole('listitem').first()).toContainText('Row 8: High Rope, Low Rope');
    await expect(a.getByRole('listitem').nth(1)).toContainText('Row 9: The Muddle');
    await shot('list', { only: 'a' });
    await a.context().setOffline(true);
    await expect(a.getByText('Browsing only until the signal is back.')).toBeVisible(long);
    await expect(button(a, 'Go in')).toBeDisabled();
    await expect(a.getByText('Needs a signal')).toBeVisible();
    await a.locator('li[data-node="n81"] button').click();
    await button(a, 'Leave a Waymark').click();
    await a.getByLabel('What does it say?').fill('Save me some rope');
    await button(a, 'Pin it').click();
    await expect(a.getByTestId('waymark')).toContainText('Save me some rope');
    await a.keyboard.press('Escape');
    await shot('offline', { only: 'a' });
    await a.context().setOffline(false);
    await expect(node(b, 'n81')).toHaveAttribute('aria-label', /Has a Waymark/, { timeout: 90_000 });
    await button(b, 'Waymarks').or(button(b, /^Waymarks, /)).first().click();
    await expect(b.getByText('Save me some rope')).toBeVisible(long);
    await shot('waymarks', { only: 'b' });
    await b.keyboard.press('Escape');
  });

  await step('the top, both ends of the rope, and the same story on both phones', async () => {
    await expect(button(a, 'Go in')).toBeEnabled(long);
    await button(a, 'Go in').click();
    await expect(dock(b)).toHaveAttribute('data-dock', 'resume', long);
    await walkedIn(a);
    await bench(a, 'We both finished it');
    await goto(a, HOME);
    for (const page of both) await expect(dock(page)).toContainText('Tie up The Practice Shoal', long);
    await reload(b);
    await expect(dock(b)).toContainText('Tie up The Practice Shoal', long);
    await shot('tie-up', { only: 'b' });
    await button(b, 'Go in').click();
    await walkedIn(b);
    await bench(b, 'We both finished it');
    for (const page of both) {
      await goto(page, `${EXP}/summary`);
      await expect(page.getByTestId('summary')).toBeVisible(long);
    }
    await expect(a.getByTestId('finds-mine')).toContainText('Wren');
    await expect(a.getByTestId('finds-theirs')).toContainText('Tansy');
    const same = async (id) => { const text = await a.getByTestId(id).textContent(); await expect(b.getByTestId(id)).toHaveText(text, long); };
    await same('route');
    await same('xp');
    await a.waitForTimeout(2500);
    await shot('summary');
    await a.locator('[data-testid="route"] button').nth(3).click();
    await a.getByTestId('route').scrollIntoViewIfNeeded();
    await shot('summary-route', { only: 'a' });
    await reload(a);
    await expect(a.getByTestId('route')).toBeVisible(long);
  });
}
