// The two of you apart, then together (spec 10, items 10, 15 and 16): two rounds banked while the other phone is off,
// answered and revealed with one phone offline at a time, then a three-fact round from a planned evening.
export const timeout = 600;

export default async function ({ a, b, shot, step, expect, open, goto, reload }) {
  const slow = { timeout: 20000 };
  const button = (page, name, exact = true) => page.getByRole('button', { name, exact });
  const options = (page) => page.getByRole('radiogroup', { name: 'Which one is true?' }).getByRole('radio');
  const field = (page) => page.getByRole('textbox', { name: 'Your fake' });
  const summary = (page) => page.locator('[data-stage="SummaryCard"]');
  const route = (page) => new URL(page.url()).pathname;
  const read = (page, coll, id) => page.evaluate(async ([c, i]) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return i ? db.get(c, i) ?? null : db.list(c);
  }, [coll, id]);
  const factsOf = async (page) => (await read(page, 'party-play-kit.sessions', route(page).split('/').pop())).data.config.facts;
  const write = async (page, place, words) => {
    await expect(page.getByText(`Fishy fact ${place}`, { exact: true })).toBeVisible();
    await field(page).fill(words);
    await button(page, 'Seal it').click();
  };
  const FAKES = { a: ['purple teapot', 'marmalade spoon', 'quiet trombone', 'velvet ladder', 'spare moustache'], b: ['wooden gravy', 'angry pillow', 'second lighthouse', 'borrowed ankle', 'polite volcano'] };
  const pickTruth = async (page, fact, last) => {
    await expect(page.locator('[data-testid="stem"]')).toContainText(fact.text.split('____')[1].trim().slice(0, 18) || fact.text.slice(0, 18));
    await expect(options(page)).toHaveCount(5);
    await options(page).filter({ hasText: new RegExp(`^\\s*${fact.answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i') }).click();
    await button(page, last ? /^(Reel it in|Seal my pick)$/ : 'Seal my pick').click();
  };

  let first;
  let facts;
  await step('B is away: A banks two rounds', async () => {
    await b.context().setOffline(true);
    await button(a, 'Deal 5').click();
    await button(a, 'Deal').click();
    await expect(field(a)).toBeVisible();
    first = route(a);
    facts = await factsOf(a);
    expect(new Set(facts.map((f) => f.id)).size).toBe(5);
    for (const [i, w] of FAKES.a.entries()) await write(a, i + 1, w);
    await expect(a.getByText('Five fakes sealed and floating.')).toBeVisible();
    await shot('banked', { only: 'a' });
    await open(a, '/');
    await button(a, 'Just one').click();
    await write(a, 1, 'the wrong umbrella');
    await expect(a.getByText('Your fake is sealed and floating.')).toBeVisible();
    await open(a, '/');
    await expect(a.getByText('2 rounds sealed and floating')).toBeVisible();
  });

  await step('B comes back to two rows, writes five, and gets five line-ups at once', async () => {
    await b.context().setOffline(false);
    await expect(b.getByText('5 facts need your fake')).toBeVisible(slow);
    await expect(b.getByText('A fact needs your fake')).toBeVisible(slow);
    const waiting = (await read(b, 'core.inbox')).filter((d) => d.data?.feature === 'party-fishy' && d.data.from !== d.data.to);
    expect(waiting).toHaveLength(1);
    await shot('two-rows', { only: 'b', fullPage: true });
    await b.getByText('5 facts need your fake').click();
    await expect(field(b)).toBeVisible();
    expect((await factsOf(b)).map((f) => f.id)).toEqual(facts.map((f) => f.id));
    for (const [i, w] of FAKES.b.entries()) await write(b, i + 1, w);
    for (const f of facts) await pickTruth(b, f, false);
    await expect(b.getByText("Picks sealed. It pops when you're both in.")).toBeVisible();
  });

  await step('B leaves; A picks all five and sees the first reveal without waiting for anybody', async () => {
    await expect(a.getByText('5 line-ups ready: find the truth')).toBeVisible(slow);
    await b.context().setOffline(true);
    await a.getByText('5 line-ups ready: find the truth').click();
    for (const [i, f] of facts.entries()) await pickTruth(a, f, i === 4);
    await expect(a.getByRole('heading', { name: 'Who wrote what' })).toBeAttached(slow);
    for (let i = 0; i < 4; i += 1) {
      await expect(a.getByText(facts[i].payoff).first()).toBeVisible();
      await button(a, 'Next').click();
    }
    await expect(a.getByText(facts[4].payoff).first()).toBeVisible();
    await button(a, 'See the round').click();
    await expect(summary(a)).toBeVisible();
  });
  await shot('five-together', { only: 'a', fullPage: true, settle: 2500 });

  await step('B opens later: the same reveals, the same summary, counted once', async () => {
    await b.context().setOffline(false);
    await open(b, first.replace('/f/party-fishy', ''));
    await expect(b.getByText(facts[0].payoff).first()).toBeVisible(slow);
    await button(b, 'Skip to the summary').click();
    await expect(summary(b)).toBeVisible();
    await expect.poll(async () => (await read(b, 'party-fishy.views')).filter((d) => d.data.finishedAt).length, slow).toBe(2);
    const id = first.split('/').pop();
    const [x, y] = [await read(a, 'party-play-kit.sessions', id), await read(b, 'party-play-kit.sessions', id)];
    expect(y.data.summary).toEqual(x.data.summary);
    expect(x.data.summary.together).toBe(5);
    const wallet = async () => JSON.stringify((await read(b, 'core.wallet', 'wallet'))?.data);
    const before = await wallet();
    await reload(b);
    await expect(summary(b)).toBeVisible();
    await b.waitForTimeout(1200);
    expect(await wallet()).toBe(before);
    expect((await read(b, 'party-fishy.tallies', 'raft')).data).toMatchObject({ rounds: 1, facts: 5, together: 5, bestTogether: 5 });
  });

  const plan = `plan-${Date.now().toString(36)}`;
  await step('a step of a planned evening puts both phones into the same three facts', async () => {
    const link = await a.evaluate(async (playlistId) => {
      const { partyLink } = await import('/src/kits/party-play-kit/index.ts');
      return partyLink('party-fishy', { playlistId, stepIndex: 0, returnTo: '/f/party-sandbar', mode: 'facts', rounds: 3 });
    }, plan);
    await Promise.all([goto(a, link), goto(b, link)]);
    for (const p of [a, b]) await expect(field(p)).toBeVisible(slow);
    expect(route(a)).toBe(route(b));
    facts = await factsOf(a);
    expect(facts).toHaveLength(3);
  });
  await step('fact by fact; "Keep going" writes ahead and comes back when the fact opens', async () => {
    await write(a, 1, FAKES.a[0]);
    await expect(a.getByText("Sealed. Popping when you're both in.")).toBeVisible();
    await shot('live-waiting', { only: 'a' });
    await button(a, 'Keep going', false).click();
    await write(a, 2, FAKES.a[1]);
    await write(b, 1, FAKES.b[0]);
    await pickTruth(b, facts[0], true);
    await pickTruth(a, facts[0], true);
    for (const p of [a, b]) {
      await expect(p.getByText(facts[0].payoff).first()).toBeVisible(slow);
      await button(p, 'Next').click();
    }
    await write(b, 2, FAKES.b[1]);
    for (const p of [b, a]) await pickTruth(p, facts[1], true);
    for (const p of [a, b]) {
      await expect(p.getByText(facts[1].payoff).first()).toBeVisible(slow);
      await button(p, 'Next').click();
    }
    await write(a, 3, FAKES.a[2]);
    await write(b, 3, FAKES.b[2]);
    for (const p of [b, a]) await pickTruth(p, facts[2], true);
    for (const p of [a, b]) {
      await expect(p.getByText(facts[2].payoff).first()).toBeVisible(slow);
      await button(p, 'See the round').click();
      await expect(button(p, 'Back to Moonpath')).toBeVisible();
    }
  });
  await shot('launched-summary', { fullPage: true, settle: 1500 });
  await step('the result is handed over', async () => {
    const result = await read(a, 'party-play-kit.handoffs');
    expect(JSON.stringify(result)).toContain('truths together in Fishy Facts');
  });
}
