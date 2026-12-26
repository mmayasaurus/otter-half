// Scenes on two phones (spec section 10, item 20 a to f, and what a browser can show of 3, 4, 5, 15, 17 and 19).
//   node scripts/play.mjs rpg-story     --theme dark --w 360 | --unpaired | --reduced-motion
export const timeout = 1200;

const KIT = '/src/kits/rpg-save/index.ts';
const SDK = '/src/core/sdk/index.ts';

export default async function ({ a, b, shot, step, expect, open, reload, log }) {
  const phones = b ? [a, b] : [a];
  const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
  const both = (fn) => Promise.all(phones.map(fn));
  const facts = (p) => p.getByTestId('facts');
  const stage = (p) => p.getByTestId('player');
  const next = (p) => btn(p, 'Next');
  const choice = (p, label) => p.locator('.rpgu-choice', { hasText: label });
  const runOf = (p) => new URL(p.url()).pathname.split('/')[4];
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  /** Reads on until `target` is there. */
  const readTo = async (p, target) => {
    for (let i = 0; i < 40; i++) {
      if (await target.first().isVisible()) return;
      if (await next(p).isVisible()) await next(p).click({ timeout: 2000 }).catch(() => undefined);
      await p.waitForTimeout(120);
    }
    await expect(target.first()).toBeVisible();
  };
  const bench = (p) => open(p, '/dev');
  const joinRun = (p, id) => open(p, `/r/${id}`);
  const onward = async (p) => {
    await readTo(p, btn(p, /Onward|On along the line/));
    // the summary counts up first: the button may ask to be pressed twice
    for (let i = 0; i < 4 && (await btn(p, 'On along the line').isVisible()); i++) {
      await btn(p, 'On along the line').click({ timeout: 3000 }).catch(() => undefined);
      await p.waitForTimeout(500);
    }
    await expect(stage(p)).toHaveCount(0);
  };
  const receipts = (p, id) => p.evaluate(async ([kit, sdk, runId]) => {
    const { COLLECTIONS } = await import(kit);
    const { db } = await import(sdk);
    await db.load(COLLECTIONS.receipts);
    return db.list(COLLECTIONS.receipts).filter((d) => d.data.key === `run.${runId}`).length;
  }, [KIT, SDK, id]);
  const campaign = (p) => p.evaluate(async ([kit, sdk]) => {
    const { COLLECTIONS } = await import(kit);
    const { db } = await import(sdk);
    return db.get(COLLECTIONS.campaign, 'main')?.data;
  }, [KIT, SDK]);
  const pullThrough = async (p, last) => {
    for (let i = 0; i < 40; i++) {
      if (await last.first().isVisible()) return;
      const idle = p.locator('[data-testid="pull"][aria-pressed="false"]'); // asked in one go: it may be gone a moment later
      if (await idle.isVisible()) await idle.click({ timeout: 1500 }).catch(() => undefined);
      await p.waitForTimeout(500);
    }
    await expect(last.first()).toBeVisible();
  };

  // the second phone is small and dark, so every picture shows both ends of what has to fit
  if (b) {
    await b.setViewportSize({ width: 360, height: 740 });
    await b.emulateMedia({ colorScheme: 'dark' });
  }
  await step('everybody has a Tender', async () => {
    await bench(a);
    await expect(facts(a)).toContainText('Tender: Wren', { timeout: 60_000 });
    if (!b) return;
    await bench(b);
    await expect(facts(b)).toContainText('Tender: Tansy', { timeout: 60_000 });
    await expect(facts(a)).toContainText('With: Tansy');
  });

  // ----- one Tender and Fray -----------------------------------------------------------------------------------------
  if (!b) {
    await step('a vote with one voter asks once, and Fray can try the rope', async () => {
      await btn(a, 'Open fx0-vote').click();
      await readTo(a, choice(a, 'Take the low rope'));
      await shot('solo-vote');
      await choice(a, 'Take the low rope').click();
      await readTo(a, a.getByRole('heading', { name: 'Who tries this?' }));
      await expect(btn(a, 'Let Fray try')).toBeVisible();
      await btn(a, 'I will try').click();
      await expect(btn(a, /Lend a paw/)).toHaveCount(0);
      await btn(a, 'Roll').click();
      await expect(a.getByTestId('rolled')).toBeVisible();
      await shot('solo-roll', { settle: 2500 });
      await onward(a);
    });
    await step('the tie-up with Fray, the toast and the star', async () => {
      await bench(a);
      await btn(a, 'Open fx0-tie-up').click();
      await readTo(a, a.getByTestId('tieup'));
      await shot('solo-ends');
      await btn(a, 'Take this end: The post end').click();
      await pullThrough(a, a.getByTestId('lit'));
      await expect(a.getByTestId('tied')).toBeVisible({ timeout: 15_000 });
      await shot('solo-lit');
      await readTo(a, a.getByTestId('toast-card'));
      await btn(a, 'Just raise a cup').click();
      await btn(a, 'Hear the toasts').click();
      await expect(a.getByTestId('reading')).toHaveAttribute('data-over', 'true', { timeout: 15_000 });
      await shot('solo-toasts');
      await readTo(a, a.getByTestId('star-card'));
      await btn(a, 'Suggest something').click();
      await a.getByTestId('ideas').getByRole('button').first().click();
      await btn(a, 'Offer it').click();
      await btn(a, 'Let it shine').click();
      await expect(a.getByTestId('star-name')).toBeVisible();
      await shot('solo-star');
      await onward(a);
    });
    return;
  }

  // ----- a. a choice -------------------------------------------------------------------------------------------------
  let forkId;
  await step('a. A leads and picks; B reads along, cannot pick, and sees what was picked', async () => {
    await btn(a, 'Set out on the walk').click();
    await expect(facts(a)).toContainText('Walk: start');
    await btn(a, 'Walk on').click();
    await expect(stage(a)).toBeVisible();
    forkId = runOf(a);
    await joinRun(b, forkId);
    await expect(a.getByTestId('partner-chip')).toContainText('Tansy');
    await readTo(a, choice(a, 'Pay in biscuit'));
    await readTo(b, choice(b, 'Pay in biscuit'));
    await expect(a.getByTestId('lead')).toHaveText('This one is yours.');
    await expect(b.getByTestId('lead')).toHaveText('Wren has this one.');
    await expect(choice(b, 'Pay in biscuit')).toHaveAttribute('aria-disabled', 'true');
    await expect(a.getByTestId('partner-chip')).toContainText('deciding');
    await both(fits);
  });
  await shot('choice');
  await step('a. a reload comes back to the same place, and one pick is one pick', async () => {
    await reload(a);
    await expect(choice(a, 'Pay in biscuit')).toBeVisible({ timeout: 15_000 });
    await choice(b, 'Wait politely').click({ force: true }); // not B's to pick
    await choice(a, 'Pay in biscuit').click();
    await both((p) => expect(p.getByTestId('picked')).toHaveText('Wren picked: Pay in biscuit'));
  });
  await shot('picked');
  await step('a. the Log has what was read, and nothing further', async () => {
    await btn(b, 'Log').click();
    await expect(b.getByTestId('log')).toContainText('Wren picked: Pay in biscuit');
    await expect(b.getByTestId('log')).not.toContainText('nine feet');
    await shot('log', { only: 'b' });
    await b.keyboard.press('Escape');
  });
  await step('a. both finish, once', async () => {
    await readTo(a, a.getByTestId('end'));
    await shot('end', { only: 'a', settle: 1800 });
    await onward(a);
    await onward(b);
    expect(await receipts(a, forkId)).toBe(1);
  });

  // ----- b. a split and the current ----------------------------------------------------------------------------------
  let voteId;
  const vote = async (p, label) => {
    await p.getByRole('radio', { name: label }).click();
    await btn(p, /Seal my vote/).click();
  };
  const walkOn = async (p, q) => {
    await bench(p);
    await btn(p, 'Walk on').click();
    await expect(stage(p)).toBeVisible();
    const id = runOf(p);
    await joinRun(q, id);
    return id;
  };
  await step('b. two sealed votes: nothing shows before both are in', async () => {
    voteId = await walkOn(a, b);
    await both((p) => readTo(p, p.getByRole('radio', { name: 'Take the high rope' })));
    await shot('crossroads');
    await vote(a, 'Take the high rope');
    await expect(b.getByTestId('slot-theirs')).not.toContainText('high rope');
    await shot('one-sealed');
    await vote(b, 'Take the low rope');
    await both((p) => expect(p.getByTestId('split')).toBeVisible({ timeout: 15_000 }));
  });
  await shot('split');
  await step('b. talking it over opens the chat (us-chat) with a line nobody has sent, and opens the vote again', async () => {
    await btn(a, 'Talk it over').click();
    await expect(a).toHaveURL(/us-chat/);
    await expect(a.locator('textarea').first()).toHaveValue("About the Crossroads: I said 'Take the high rope', you said 'Take the low rope'. Convince me.", { timeout: 15_000 });
    await expect(b.getByText('Reopened. Same answer or a new one, both are fine.')).toBeVisible();
    await joinRun(a, voteId);
    await expect(a.getByText('Last time: Wren said "Take the high rope", Tansy said "Take the low rope".')).toBeVisible({ timeout: 15_000 });
    await shot('reopened');
    await vote(a, 'Take the high rope');
    await vote(b, 'Take the low rope');
    await both((p) => expect(p.getByTestId('split')).toBeVisible({ timeout: 15_000 }));
  });
  let overruled;
  await step('b. one nod waits, two nods let the current decide, the same on both phones', async () => {
    await btn(a, 'Let the current decide').click();
    await expect(a.getByText('You nodded. Tansy can nod too.')).toBeVisible();
    await expect(b.getByText('Wren has nodded.')).toBeVisible();
    await btn(b, 'Let the current decide').click();
    await both((p) => expect(p.getByTestId('result')).toHaveAttribute('data-how', 'coin', { timeout: 15_000 }));
    await shot('coin', { settle: 500 });
    await both((p) => expect(p.getByTestId('plays')).toBeVisible({ timeout: 15_000 }));
    const plays = await a.getByTestId('plays').innerText();
    expect(await b.getByTestId('plays').innerText()).toBe(plays);
    overruled = plays.includes('high') ? b : a;
    await expect(overruled.getByTestId('sway-chip')).toHaveText('Sway: you');
    await expect((overruled === a ? b : a).getByTestId('sway-chip')).toContainText(overruled === a ? 'Sway: Wren' : 'Sway: Tansy');
  });
  await shot('coin-landed');
  let dice;
  await step('b. A tries, B lends a paw, both see the same three dice', async () => {
    await both((p) => readTo(p, p.getByRole('heading', { name: 'Who tries this?' })));
    await shot('who-tries');
    await btn(a, 'I will try').click();
    await btn(b, 'Lend a paw (1 Paw)').click();
    await expect(a.getByTestId('paw')).toBeVisible();
    await shot('getting-ready');
    await btn(a, 'Roll').click();
    await both((p) => expect(p.getByTestId('rolled')).toBeVisible({ timeout: 15_000 }));
    dice = await a.getByTestId('rolled').getAttribute('data-dice');
    expect(dice).toMatch(/^[1-6]{3}$/);
    await expect(b.getByTestId('rolled')).toHaveAttribute('data-dice', dice);
    await both((p) => expect(next(p)).toBeVisible({ timeout: 15_000 }));
  });
  await shot('rolled');
  await step('b. a reload shows the same dice; the walk paid one Paw, once', async () => {
    await reload(b);
    await expect(b.getByTestId('rolled')).toHaveAttribute('data-dice', dice, { timeout: 15_000 });
    await both(onward);
    await bench(a);
    await expect(facts(a)).toContainText(/paws 2 /);
    log(await facts(a).innerText());
  });

  // ----- c. the Sway -------------------------------------------------------------------------------------------------
  await step('c. the next split is the Sway\'s, with no buttons, and it changes paws', async () => {
    await walkOn(a, b);
    await both((p) => readTo(p, p.getByRole('radio', { name: 'Take the high rope' })));
    await vote(a, 'Take the high rope');
    await vote(b, 'Take the low rope');
    await both((p) => expect(p.getByTestId('result')).toHaveAttribute('data-how', 'sway', { timeout: 15_000 }));
    await both((p) => expect(p.getByTestId('plays')).toBeVisible({ timeout: 15_000 }));
    const wanted = overruled === a ? 'high' : 'low';
    await both((p) => expect(p.getByTestId('plays')).toContainText(wanted));
    await expect((overruled === a ? b : a).getByTestId('sway-chip')).toHaveText('Sway: you');
    await both((p) => expect(p.getByRole('button', { name: 'Let the current decide' })).toHaveCount(0));
  });
  await shot('sway');
  await step('c. without a signal a decision says so and keeps', async () => {
    await readTo(b, b.getByRole('heading', { name: 'Who tries this?' }));
    await b.context().setOffline(true);
    await btn(b, 'I will try').click();
    await expect(b.getByText('This one needs a signal. The scene will keep.')).toBeVisible({ timeout: 10_000 });
    await b.context().setOffline(false);
    await expect(async () => {
      if (await btn(b, 'I will try').isVisible()) await btn(b, 'I will try').click({ timeout: 1000 });
      await expect(btn(b, 'Roll')).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 40_000 });
    await btn(b, 'Roll').click();
    await both(onward);
  });
  await step('the lead goes to B next time, who may pass it on; holding skips and stops at the question', async () => {
    await walkOn(b, a);
    const bubble = a.locator('[role="group"][data-voice]');
    await expect(bubble).toBeVisible();
    const box = await bubble.boundingBox();
    await a.mouse.move(box.x + 40, box.y + 20);
    const skipping = a.waitForSelector('[data-testid="skipping"]', { timeout: 10_000 }); // gone again in a blink
    await a.mouse.down();
    await skipping;
    await expect(choice(a, 'Pay in biscuit')).toBeVisible({ timeout: 10_000 });
    await a.waitForTimeout(600);
    await a.mouse.up();
    await expect(choice(a, 'Pay in biscuit')).toBeVisible();
    await expect(a.getByTestId('lead')).toHaveText('Tansy has this one.');
    await readTo(b, choice(b, 'Pay in biscuit'));
    await btn(b, 'You pick').click();
    await expect(a.getByTestId('lead')).toHaveText('This one is yours.');
    await a.keyboard.press('2');
    await both((p) => expect(p.getByTestId('picked')).toHaveText('Wren picked: Wait politely'));
    await both(onward);
  });

  // ----- d. the tie-up on two different days -------------------------------------------------------------------------
  let tieId;
  let lateId;
  await step('d. A ties one end alone, and it is held', async () => {
    await bench(b);
    await bench(a);
    await btn(a, 'Open fx0-tie-up').click();
    await expect(stage(a)).toBeVisible();
    tieId = runOf(a);
    await readTo(a, a.getByTestId('tieup'));
    await shot('ends', { only: 'a' });
    await btn(a, 'Take this end: The post end').click();
    await a.getByTestId('pull').click();
    await a.waitForTimeout(700);
    await shot('pulling', { only: 'a', settle: 0 });
    await pullThrough(a, a.getByTestId('held'));
    await expect(btn(a, 'Fray takes the other end')).toHaveCount(0);
    await shot('held', { only: 'a' });
    await btn(a, 'Back to the map').click();
    await expect(facts(a)).toBeVisible();
  });
  await step('d. B does the other end later, and the line lights', async () => {
    await joinRun(b, tieId);
    await readTo(b, b.getByTestId('tieup'));
    await btn(b, 'Take this end: The lantern end').click();
    await pullThrough(b, b.getByTestId('lit'));
    await shot('lighting', { only: 'b', settle: 200 });
    await expect(b.getByTestId('tied')).toBeVisible({ timeout: 15_000 });
    await expect(btn(b, 'To the party')).toBeVisible({ timeout: 20_000 });
    await shot('lit', { only: 'b', settle: 1500 });
    const camp = await campaign(b);
    expect(camp.linesTied).toEqual(['fx0']);
  });
  await step('d. A opens it again and sees it light as well', async () => {
    await joinRun(a, tieId);
    await expect(a.getByTestId('tied')).toBeVisible({ timeout: 25_000 });
    expect(await receipts(a, tieId)).toBe(1);
  });

  // ----- e. the party ------------------------------------------------------------------------------------------------
  const toParty = async (p) => {
    for (let i = 0; i < 4 && (await btn(p, 'To the party').isVisible()); i++) {
      await btn(p, 'To the party').click({ timeout: 3000 }).catch(() => undefined);
      await p.waitForTimeout(500);
    }
    await readTo(p, p.getByTestId('toast-card'));
  };
  await step('e. a toast stays folded until there are two', async () => {
    await expect(btn(a, 'To the party')).toBeVisible({ timeout: 20_000 });
    await both(toParty);
    await a.getByLabel('Your toast').fill('To the one who never lets go first');
    await shot('toast');
    await btn(a, 'Hand it to Oona').click();
    await expect(b.getByTestId('theirs-in')).toBeVisible();
    await expect(b.locator('body')).not.toContainText('never lets go first');
    await b.getByLabel('Your toast').fill('To dry socks, and you');
    await btn(b, 'Hand it to Oona').click();
    await both(async (p) => {
      await btn(p, 'Hear the toasts').click();
      await expect(p.getByTestId('reading')).toHaveAttribute('data-over', 'true', { timeout: 20_000 });
      await expect(p.getByTestId('toast-text')).toHaveText(['To the one who never lets go first', 'To dry socks, and you']);
    });
  });
  await shot('toasts');
  await step('e. a star is offered, countered and settled', async () => {
    await both((p) => readTo(p, p.getByTestId('star-card')));
    await a.getByLabel('A name for it').fill('Lamp');
    await btn(a, 'Offer it').click();
    await expect(b.getByTestId('offer')).toHaveText('Lamp');
    await shot('star-offer');
    await btn(b, 'Counter').click();
    await b.getByLabel('A name for it').fill('Big Lamp');
    await btn(b, 'Offer it').click();
    await expect(a.getByTestId('offer')).toHaveText('Big Lamp');
    await btn(a, 'That is the one').click();
    await both((p) => expect(p.getByTestId('star-name')).toHaveText('It is called Big Lamp.'));
    expect((await campaign(b)).stars.map((s) => s.name)).toEqual(['Big Lamp']);
  });
  await shot('star');
  await step('e. the party ends, and the festival page remembers', async () => {
    await both(onward);
    await open(a, `/r/${tieId}/festival`);
    await expect(a.getByTestId('festival')).toContainText('Every cup is raised and the star has a name.');
    await joinRun(b, tieId);
    await expect(b.getByTestId('page')).toBeVisible();
    await expect(b.getByTestId('page-toasts')).toContainText('To dry socks, and you');
  });
  await shot('festival');
  await shot('tieup-page', { only: 'b', fullPage: true });

  // ----- f. the page -------------------------------------------------------------------------------------------------
  await step('f. the page of the vote shows both picks and the dice', async () => {
    await both((p) => open(p, `/r/${voteId}/again`));
    await both(async (p) => {
      const page = p.getByTestId('page');
      await expect(page).toContainText('Wren said: Take the high rope', { timeout: 15_000 });
      await expect(page).toContainText('Tansy said: Take the low rope');
      await expect(page.locator(`[data-dice="${dice}"]`)).toBeVisible();
      await fits(p);
    });
  });
  await shot('again', { fullPage: true });

  await step('a live pull works with every message lost', async () => {
    await both(bench);
    await both(async (p) => { await p.getByRole('switch', { name: 'Drop channel messages' }).click(); });
    await btn(a, 'Open fx0-tie-up').click();
    await expect(stage(a)).toBeVisible();
    const id = runOf(a);
    // inside the app, so that the switch stays as it is
    await b.locator(`[data-run="${id}"]`).click();
    await both((p) => readTo(p, p.getByTestId('tieup')));
    await btn(a, 'Take this end: The post end').click();
    await btn(b, 'Take this end: The lantern end').click();
    await both((p) => pullThrough(p, p.getByTestId('lit')));
    await both((p) => expect(p.getByTestId('tied')).toBeVisible({ timeout: 15_000 }));
  });

  // ----- a chapter that is on the chart, with something to work out at each end -----------------------------------------
  await step('Fray takes the other end once the wait is over, and the chart lights', async () => {
    await bench(b);
    await bench(a);
    await a.getByLabel('Any scene').fill('ch1-tieup');
    await btn(a, 'Open it').click();
    await expect(stage(a)).toBeVisible({ timeout: 15_000 });
    lateId = runOf(a);
    await readTo(a, a.getByTestId('tieup'));
    await btn(a, 'Take this end: The shears').click();
    await expect(a.getByTestId('ask')).toContainText('Take the tall ones first'); // nobody is there to call it across
    await shot('ask', { only: 'a' });
    await btn(a, /The small pale one/).click();
    await expect(a.getByTestId('ask')).toBeVisible(); // a wrong one costs nothing
    await btn(a, /The tall one touching/).click();
    await pullThrough(a, a.getByTestId('ask'));
    await btn(a, /The wide one shading/).click();
    await pullThrough(a, a.getByTestId('held'));
    await expect(btn(a, 'Fray takes the other end')).toHaveCount(0);
    await btn(b, 'Let the wait pass').click();
    await btn(a, 'Fray takes the other end').click({ timeout: 90_000 });
    await expect(a.getByTestId('lit')).toBeVisible({ timeout: 15_000 });
    await shot('chart-lighting', { only: 'a', settle: 2300 });
    await expect(a.getByTestId('tied')).toBeVisible({ timeout: 15_000 });
    await shot('chart-lit', { only: 'a', settle: 1500 });
    await readTo(a, a.getByTestId('toast-card'));
    await onward(a);
  });
  await step('B adds a late paw to it', async () => {
    await open(b, `/r/${lateId}/again`);
    const late = b.getByTestId('late');
    await expect(late).toBeVisible({ timeout: 15_000 });
    await fits(b);
    await btn(b, 'Add your paw').click();
    await pullThrough(b, b.getByTestId('ask'));
    await shot('late', { only: 'b' });
    await btn(b, /Put the shears down/).click();
    await pullThrough(b, b.getByText('Your paw is on the rope now.'));
    await expect(b.getByTestId('page-pull')).toContainText('Tansy held the notebook');
  });
  await step('a vote for two waits for B, and then goes on with Fray; B holds the Sway afterwards', async () => {
    await bench(a);
    await btn(a, 'Open fx0-vote').click();
    await readTo(a, a.getByRole('radio', { name: 'Take the low rope' }));
    await vote(a, 'Take the low rope');
    const fray = btn(a, /with Fray/);
    await expect(a.getByText(/Tansy/).last()).toBeVisible();
    await a.waitForTimeout(1500);
    await expect(fray).toHaveCount(0);
    await shot('waiting', { only: 'a' });
    await bench(b);
    await btn(b, 'Let the wait pass').click();
    await fray.click({ timeout: 90_000 });
    await expect(a.getByTestId('result')).toHaveAttribute('data-how', 'alone');
    await shot('alone', { only: 'a' });
    await readTo(a, btn(a, 'I will try'));
    await btn(a, 'I will try').click();
    await btn(a, 'Roll').click();
    await onward(a);
    await expect(facts(b)).toContainText('Sway: mine', { timeout: 15_000 });
  });
}
