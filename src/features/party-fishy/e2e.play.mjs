// Two phones in Something Fishy (spec 11.3): one fact written apart, lined up and revealed; the truth refused as a fake;
// a short set of Tall Tails with a sealed fib; a catch against Barnacle; and a reload of both phones that changes nothing.
export const timeout = 600;

export default async function ({ a, b, shot, step, expect, reload, open }) {
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const options = (page) => page.getByRole('radiogroup', { name: 'Which one is true?' }).getByRole('radio');
  const route = (page) => new URL(page.url()).pathname;
  const summary = (page) => page.locator('[data-stage="SummaryCard"]');
  const field = (page) => page.getByRole('textbox', { name: 'Your fake' });
  const seal = (page) => page.getByRole('button', { name: /^(Seal it|Seal my pick|Reel it in)$/ });
  const wallet = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('core.wallet');
    return JSON.stringify(db.get('core.wallet', 'wallet')?.data ?? null);
  });
  const read = (page, coll, id) => page.evaluate(async ([c, i]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return i ? db.get(c, i) ?? null : db.list(c);
  }, [coll, id]);
  const facts = async (page) => (await read(page, 'party-play-kit.sessions', route(page).split('/').pop())).data.config.facts;
  const noSideways = async (page, where) => {
    const over = await page.evaluate(() => {
      const box = document.querySelector('.oh-screen__body') ?? document.documentElement;
      return Math.max(box.scrollWidth - box.clientWidth, document.documentElement.scrollWidth - window.innerWidth);
    });
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  const lobby = async (page) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { name: 'Fishy Facts' })).toBeVisible();
  };

  await step('the lobby: two ways in, a catch, and nothing in the net', async () => {
    await expect(button(a, 'Deal 5')).toBeVisible();
    await expect(a.getByText('Nothing fishy yet. Deal one?')).toBeVisible();
    await noSideways(a, 'the lobby');
  });
  await shot('lobby-first-visit', { only: 'a', fullPage: true });

  let round;
  let fact;
  await step('one tap puts a fact in front of A; the truth is refused, a fake is sealed', async () => {
    await button(a, 'Just one').click();
    await expect(field(a)).toBeVisible();
    round = route(a);
    [fact] = await facts(a);
    await field(a).fill(` The ${fact.answer.toUpperCase()}`);
    await button(a, 'Seal it').click();
    await expect(a.getByText('Barnacle already has that one in the net. Try another.')).toBeVisible();
    await shot('taken', { only: 'a' });
    await field(a).fill('Purple Teapot');
    await expect(a.locator('[data-blank="typing"]')).toHaveText('Purple Teapot');
    await noSideways(a, 'the write view');
    await shot('write', { only: 'a' });
    await button(a, 'Seal it').click();
    await expect(a.getByText('Your fake is sealed and floating.')).toBeVisible();
  });
  await step('B sees that a fact waits, and nothing of the fake', async () => {
    await expect(b.getByText('A fact needs your fake')).toBeVisible();
    const steps = await read(b, 'party-play-kit.entries');
    expect(steps.length).toBeGreaterThan(0);
    expect(JSON.stringify(steps)).not.toContain('Purple Teapot');
  });
  await shot('waiting-and-lobby-row');

  await step('B writes one too and goes straight to the line-up of five', async () => {
    await b.getByText('A fact needs your fake').click();
    await expect(field(b)).toBeVisible();
    expect(route(b)).toBe(round);
    await field(b).fill('marmalade spoon');
    await button(b, 'Seal it').click();
    await expect(options(b)).toHaveCount(5);
    const text = (await options(b).allInnerTexts()).join('|').toLowerCase();
    expect(text).toContain('purple teapot');
    expect(text).toContain(fact.answer.toLowerCase());
    expect(text).not.toContain('marmalade');
    await options(b).filter({ hasText: /purple teapot/i }).click();
    await noSideways(b, 'the line-up');
    await shot('line-up', { only: 'b', settle: 900 });
    await seal(b).click();
    await expect(b.getByText("Picks sealed. It pops when you're both in.")).toBeVisible();
  });

  await step('A finds the line-up, finds the truth, and the reveal comes at once', async () => {
    await expect(options(a)).toHaveCount(5);
    const before = await options(a).allInnerTexts();
    await reload(a);
    await expect(options(a)).toHaveCount(5);
    expect(await options(a).allInnerTexts()).toEqual(before);
    await options(a).filter({ hasText: new RegExp(`^\\s*${fact.answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).click();
    await seal(a).click();
    await expect(a.getByRole('heading', { name: 'Who wrote what' })).toBeAttached();
    await expect(a.locator('[data-source="M"]')).toContainText('Your fake');
    await expect(a.locator('[data-source="M"]')).toContainText('picked');
    await expect(a.getByText(fact.payoff).first()).toBeVisible();
    await noSideways(a, 'the reveal');
  });
  await shot('reveal', { only: 'a', fullPage: true, settle: 1500 });
  await step('A stamps the fake of B, once', async () => {
    await a.getByTestId('stamp').getByRole('button').first().click();
    await expect(a.getByText('Stamped. One a round.')).toBeVisible();
  });

  await step('B gets the same reveal, and both end on the same count', async () => {
    await expect(b.locator('[data-source="P"]')).toContainText('picked');
    await shot('reveal-hooked', { only: 'b', fullPage: true, settle: 1500 });
    await button(b, 'See the round').click();
    await button(a, 'See the round').click();
    for (const page of [a, b]) {
      await expect(summary(page)).toBeVisible();
      await noSideways(page, 'the summary');
    }
    await expect.poll(async () => (await read(a, 'party-fishy.rounds')).length).toBe(1);
    const [ra] = await read(a, 'party-fishy.rounds');
    await expect.poll(async () => (await read(b, 'party-fishy.rounds')).length).toBe(1);
    const [rb] = await read(b, 'party-fishy.rounds');
    expect(rb.data).toEqual(ra.data);
    expect([...ra.data.summary.pts].sort()).toEqual([0, 3]);
    const raft = await read(a, 'party-fishy.tallies', 'raft');
    expect(raft.data.rounds).toBe(1);
  });
  await shot('summary', { fullPage: true, settle: 1500 });

  let set;
  await step('A opens a short set of Tall Tails; the draft survives a reload', async () => {
    await lobby(a);
    await button(a, 'Start a set').click();
    await expect(a.getByTestId('wheel')).toHaveAttribute('data-turning', 'false', { timeout: 10000 });
    await shot('wheel', { only: 'a' });
    await button(a, 'Spin again (2 left)').click();
    await expect(button(a, 'Spin again (1 left)')).toBeVisible();
    await expect(a.getByTestId('wheel')).toHaveAttribute('data-turning', 'false', { timeout: 10000 });
    await a.getByRole('radio', { name: 'One each' }).click();
    await a.getByLabel('Statement 1').fill('I once won a jar of pickles at a village fair');
    await a.getByLabel('Statement 2').fill('My first job was painting numbers on boats');
    await a.getByLabel('Statement 3').fill('I kept a crab in a biscuit tin for a week');
    await expect(button(a, 'Send the tale')).toBeDisabled();
    await a.getByRole('radio', { name: 'Statement 2' }).click();
    await a.waitForTimeout(1200);
    await reload(a);
    await expect(a.getByLabel('Statement 3')).toHaveValue('I kept a crab in a biscuit tin for a week');
    await expect(a.getByRole('radio', { name: 'Statement 2' })).toBeChecked();
    await noSideways(a, 'the tale editor');
    expect(await read(b, 'party-fishy.drafts')).toEqual([]);
  });
  await shot('tale-editor', { only: 'a', fullPage: true });
  await step('A sends it; where the fib hides stays locked on the phone of B', async () => {
    await button(a, 'Send the tale').click();
    await expect(a.getByText('Your tale is out there.')).toBeVisible();
    set = route(a);
    await lobby(b);
    await b.getByText(/^A tale from .* is waiting$/).click();
    await expect(b.getByRole('radiogroup', { name: 'Which one is the fib?' }).getByRole('radio')).toHaveCount(3);
    expect(route(b)).toBe(set);
    const secrets = await read(b, 'party-fishy.secrets');
    expect(secrets).toHaveLength(1);
    expect(secrets[0].locked).toBe(true);
    expect(secrets[0].data).toBeNull();
  });
  const guess = async (page, words, fins) => {
    await page.getByRole('radio', { name: words }).click();
    await page.getByRole('radio', { name: fins }).click();
  };
  await step('B stakes three fins on the fib and sees at once', async () => {
    await guess(b, /painting numbers/, '3 fins');
    await noSideways(b, 'the guess');
    await shot('tale-guess', { only: 'b', fullPage: true, settle: 900 });
    await button(b, 'Lock it in').click();
    await expect(b.getByTestId('tale-reveal')).toBeVisible();
    await expect(b.getByText('Caught it. +3 fins to you.')).toBeVisible();
    await expect(b.locator('[data-tag="fib"]')).toContainText('painting numbers');
    await button(b, 'Tell me more').first().click();
    await expect(button(b, 'On the list')).toBeVisible();
    await noSideways(b, 'the tale reveal');
  });
  await shot('tale-reveal', { only: 'b', fullPage: true, settle: 2200 });

  await step('B tells one back while A reads how the first one went', async () => {
    await button(b, 'Next').click();
    await b.getByLabel('Statement 1').fill('I have fallen asleep in a cinema twice');
    await b.getByLabel('Statement 2').fill('I can whistle with my mouth closed');
    await b.getByLabel('Statement 3').fill('I was called Captain by a whole school year');
    await b.getByRole('radio', { name: 'Statement 1' }).click();
    await expect(a.getByTestId('tale-result')).toBeVisible();
    await expect(a.getByText(/wants the story behind/)).toBeVisible();
    await shot('tale-result', { only: 'a', fullPage: true, settle: 2200 });
    await button(b, 'Send the tale').click();
    await expect(b.getByText('Your tale is out there.')).toBeVisible();
    await button(a, 'Next').click();
    await guess(a, /whistle/, '2 fins');
    await button(a, 'Lock it in').click();
    await expect(a.getByText(/^Swallowed whole\. 2 fins swim to /)).toBeVisible();
    await button(a, 'Next').click();
    await button(b, 'Next').click();
    for (const page of [a, b]) {
      await expect(page.getByTestId('match-banner')).toContainText('This set goes to');
      await expect(page.getByTestId('match-banner')).toContainText('4 true things learned');
      await expect(page.locator('[data-fins="5"]')).toBeVisible();
    }
    await expect.poll(async () => (await read(a, 'party-fishy.tales')).length).toBe(1);
    await expect.poll(async () => (await read(b, 'party-fishy.tallies', 'raft'))?.data.sets).toBe(1);
    await expect.poll(async () => (await read(a, 'party-fishy.drafts')).length).toBe(0);
  });
  await shot('tails-final', { fullPage: true, settle: 1200 });

  await step('A goes fishing with Barnacle, three facts to the end', async () => {
    await lobby(a);
    await button(a, 'Cast off').click();
    for (let i = 0; i < 3; i += 1) {
      await expect(options(a)).toHaveCount(4);
      await options(a).nth(i).click();
      await button(a, 'Lock it in').click();
      await expect(a.getByText(/^Barnacle went for:/)).toBeVisible();
      if (i === 0) await shot('catch', { only: 'a', fullPage: true, settle: 1500 });
      await button(a, i === 2 ? 'See the catch' : 'Next').click();
    }
    await expect(a.getByRole('heading', { name: /^You \d · Barnacle \d$/ })).toBeVisible();
    await expect.poll(async () => (await read(a, 'party-play-kit.finishes')).length).toBeGreaterThan(0);
  });
  await shot('catch-result', { only: 'a', fullPage: true });

  await step('a reload of both phones changes neither the screen nor the wallet', async () => {
    await a.waitForTimeout(1500);
    const before = await wallet(a);
    const title = await a.getByRole('heading', { name: /^You \d · Barnacle \d$/ }).innerText();
    await reload(a);
    await reload(b);
    await expect(a.getByRole('heading', { name: title })).toBeVisible();
    await expect(b.getByTestId('match-banner')).toContainText('This set goes to');
    await open(b, round.replace('/f/party-fishy', ''));
    await expect(summary(b)).toBeVisible();
    await b.waitForTimeout(1500);
    expect(await wallet(a)).toBe(before);
  });

  await step('everything is in the look-back', async () => {
    await open(b, '/history');
    await expect(b.getByText(/^0 of 1 truths together$/)).toBeVisible();
    await b.getByRole('tab', { name: 'Best bluffs' }).click();
    await expect(b.getByText(/purple teapot/i).first()).toBeVisible();
    await noSideways(b, 'the look-back');
    await b.getByRole('tab', { name: 'Tale book' }).click();
    await b.getByRole('button', { name: /Swallowed whole/ }).click();
    await expect(b.locator('[data-tag="fib"]')).toHaveCount(1);
    await lobby(a);
    await expect(a.getByText(/1 round · 0 truths found together/)).toBeVisible();
  });
  await shot('look-back', { only: 'b', fullPage: true });
  await shot('lobby-later', { only: 'a', fullPage: true });
}
