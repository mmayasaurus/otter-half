// A fire for two: one camp together, one with a partner who comes by later, one banked straight away, and one without a signal.
export const route = '/f/rpg-campfire';
export const timeout = 540;

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket|Failed to load resource/);
  const both = [a, b];
  const id = (page, name) => page.getByTestId(name);
  const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const press = (page, name) => button(page, name).click();

  const makeHero = (page, name, calling, main) => page.evaluate(async ([name, calling, main]) => {
    const { rpg } = await import('/src/kits/rpg-save/index.ts');
    const { defaultLoadout, knownSkillsAt, loadIndex } = await import('/src/kits/rpg-content/index.ts');
    const index = await loadIndex(['ch0']);
    const [t1, t2] = index.all('temperament').map((x) => x.id);
    await rpg.createHero({
      name, calling, origin: index.all('origin')[0].id, temperaments: calling === 'whipcord' ? [t2, t1] : [t1, t2],
      look: { kin: 'otter', fur: 'driftwood-gray', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: { main, accent: '#E3E3E6', trim: '#D98A2B' } },
      traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(index, calling, 1), knownSkillIds: knownSkillsAt(index, calling, 1),
    });
  }, [name, calling, main]);
  /** A camp off the path. The one on the path is opened from a real map below. */
  const freeCamp = (page) => page.evaluate(async () => {
    const { rpg } = await import('/src/kits/rpg-save/index.ts');
    return rpg.openRun({ kind: 'camp', defId: 'ch0-camp', origin: { free: true }, returnTo: '/f/rpg-campfire' });
  });
  const expedition = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('rpg-save.expeditions');
    const { tether, paws, buffs, at, openRunId } = db.list('rpg-save.expeditions')[0].data;
    return { tether, paws, buffs, at, openRunId };
  });
  const docs = (page, coll) => page.evaluate(async (coll) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(coll);
    return db.list(coll).map((d) => d.data);
  }, coll);
  const pearls = (page) => page.evaluate(async () => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load('rpg-save.receipts');
    return db.list('rpg-save.receipts').length;
  });
  const camp = (run) => `/f/rpg-campfire/r/${run}`;
  const sit = (page) => press(page, 'Sit down');
  const listen = async (page) => {
    const next = button(page, 'See what the Kettle wants');
    for (let i = 0; i < 9 && !(await next.isVisible()); i++) {
      const skip = button(page, 'Skip the chatter');
      if (await skip.isVisible()) await skip.click();
      else await id(page, 'banter').getByRole('button').last().click();
      await page.waitForTimeout(150);
    }
    await next.click();
    await expect(id(page, 'prompt')).toBeVisible();
  };
  /** Fills in whatever form the question takes. */
  const write = async (page, text) => {
    const stage = id(page, 'stage-kettle');
    const option = stage.locator('label:has(input[name="either-or"])').first();
    if (await option.count()) await option.click();
    const boxes = stage.getByRole('textbox');
    for (let i = 0; i < await boxes.count(); i++) await boxes.nth(i).fill(text);
  };
  const lidOff = async (page) => {
    await expect(page.getByRole('heading', { name: 'Both answers' })).toBeVisible();
    await expect(button(page, 'Keep this evening')).toBeVisible();
  };

  await step('before the first Tender there is a way to the harbor', async () => {
    await expect(a.getByText('No Kettle yet')).toBeVisible();
    await shot('none');
  });

  let first;
  await step('a camp on a real map', async () => {
    await makeHero(a, 'Pebble', 'breakwater', '#777C8E');
    await makeHero(b, 'Moss', 'whipcord', '#8C6A4F');
    first = await a.evaluate(async () => {
      const { rpg } = await import('/src/kits/rpg-save/index.ts');
      const { db } = await import('/src/core/sdk/index.ts');
      const x = await rpg.startExpedition({ chapterId: 'ch0', index: 0, kind: 'story' });
      const { map } = db.get('rpg-save.expeditions', x).data;
      const stop = map.nodes.find((n) => n.kind === 'camp');
      const from = map.nodes.find((n) => n.next.includes(stop.id));
      await db.merge('rpg-save.expeditions', x, { at: from.id, path: [from.id], paws: 1, supplies: { 'sturdy-patch': 1 } });
      const opened = await rpg.openNode(x, stop.id);
      return opened.runId ?? JSON.stringify(opened);
    });
    await Promise.all(both.map((p) => goto(p, camp(first))));
    for (const page of both) await expect(id(page, 'stage-settle')).toBeVisible();
    const [x, y] = await Promise.all(both.map((p) => docs(p, 'rpg-campfire.nights')));
    expect(x).toHaveLength(1);
    await expect.poll(async () => JSON.stringify(await docs(b, 'rpg-campfire.nights'))).toBe(JSON.stringify(x));
    expect(y.length).toBeLessThan(2);
    await shot('settle');
  });

  await step('two sealed jobs open together', async () => {
    await Promise.all(both.map(sit));
    for (const page of both) await expect(id(page, 'job-cook')).toBeVisible();
    await expect(id(a, 'stage-actions').getByText(/Room here for|kettle keeps/)).toBeVisible();
    await shot('actions');
    await id(a, 'job-cook').click();
    await press(a, "That's my job tonight");
    await expect(id(b, 'stage-actions').getByText('Moss has').or(id(b, 'stage-actions').getByText(/Pebble has picked/))).toBeVisible();
    await id(b, 'job-tale').click();
    await shot('one-sealed');
    await press(b, "That's my job tonight");
    for (const page of both) {
      await expect(page.getByRole('heading', { name: 'A Proper Feast' })).toBeVisible();
      await expect(page.getByTestId('gain').filter({ hasText: '+2 Tether' })).toBeVisible();
      await expect(page.getByTestId('gain').filter({ hasText: 'Paws back to 3' })).toBeVisible();
      await expect(page.getByText('New in the camp book')).toBeVisible();
    }
    await shot('outcome');
  });

  await step('the same question for both, and a lid on the first answer', async () => {
    for (const page of both) await listen(page);
    expect(await id(a, 'prompt').textContent()).toBe(await id(b, 'prompt').textContent());
    await shot('kettle');
    await write(a, 'a warm amber word');
    await shot('kettle-written', a);
    await press(a, 'Seal it');
    await expect(a.getByText("It'll keep. The lid lifts when you both have one in.")).toBeVisible();
    await expect(b.getByText(/has left an answer in the kettle|sealed an answer/).first()).toBeVisible();
    expect(await b.content()).not.toContain('a warm amber word');
    await expect(button(b, 'Ask something else')).toHaveCount(0);
    await shot('one-answer');
  });

  await step('taken back out, it is a draft again, and a reload keeps it', async () => {
    await press(a, 'Take it back out');
    await expect(button(a, 'Seal it')).toBeEnabled();
    await expect.poll(async () => (await docs(b, 'rpg-campfire.answers')).length).toBe(0);
    await reload(a);
    for (;;) {
      if (await id(a, 'prompt').isVisible()) break;
      if (await button(a, 'Skip the chatter').or(button(a, 'See what the Kettle wants')).first().isVisible()) { await listen(a); break; }
      await a.waitForTimeout(200);
    }
    await expect(button(a, 'Seal it')).toBeEnabled();
    await press(a, 'Seal it');
  });

  await step('the lid lifts for both, and both keep it', async () => {
    await expect(b.getByText(/has left an answer in the kettle|sealed an answer/).first()).toBeVisible();
    await write(b, 'a cool green word');
    await press(b, 'Seal it');
    for (const page of both) await lidOff(page);
    await shot('both-answers');
    for (const page of both) await press(page, 'Keep this evening');
    for (const page of both) await expect(page.getByText('Kept by both of you. It hangs on the shelf now.')).toBeVisible();
    await shot('kept');
  });

  await step('one of them banks the fire, for both', async () => {
    await press(a, 'Bank the fire');
    await expect(id(a, 'stage-banked')).toBeVisible();
    await expect(b.getByText('Pebble banked the fire. No rush.')).toBeVisible();
    await expect(button(b, 'Back to the map')).toBeVisible();
    for (const page of both) await expect.poll(() => expedition(page)).toMatchObject({ tether: 2, paws: 3, buffs: ['warm-supper'], openRunId: null });
    await a.waitForTimeout(1500);
    await shot('banked');
    expect((await docs(a, 'rpg-save.yarn')).filter((y) => y.kind === 'kettle.answered')).toHaveLength(1);
    expect((await docs(a, 'rpg-save.yarn')).filter((y) => y.kind === 'run.camp')).toHaveLength(1);
  });

  await step('the evening is on both shelves, until one of them tucks it away', async () => {
    await Promise.all(both.map((p) => goto(p, '/f/rpg-campfire')));
    for (const page of both) {
      await expect(page.getByRole('heading', { name: 'Kept evenings' })).toBeVisible();
      await expect(page.getByText('A Proper Feast')).toBeVisible();
    }
    await shot('shelf');
    for (const page of both) await goto(page, `/f/rpg-campfire/night/${first}`);
    for (const page of both) await expect(page.getByText('What you did that night')).toBeVisible();
    await shot('evening');
    await press(b, 'Tuck this away');
    await expect(a.getByText("This one isn't on the shelf.")).toBeVisible();
    await press(b, 'Put it back on the shelf');
    await expect(a.getByText('What you did that night')).toBeVisible();
  });

  let second;
  await step('alone at the fire: nobody waits for anybody', async () => {
    await goto(b, '/');
    second = await freeCamp(a);
    await goto(a, camp(second));
    await sit(a);
    await expect(id(a, 'job-scout')).toBeVisible();
    await shot('actions-alone', a);
    await id(a, 'job-scout').click();
    await press(a, "That's my job tonight");
    await expect(id(a, 'stage-outcome')).toBeVisible();
    await expect(a.getByText("Moss's usual job")).toBeVisible();
    await shot('outcome-alone', a);
    await listen(a);
  });

  await step('the other one looks in and has another idea', async () => {
    await goto(b, camp(second));
    await press(b, "I'd rather do something else");
    await id(b, 'job-mend').click();
    await press(b, "That's my job tonight");
    await expect(b.getByRole('heading', { name: 'Socks for the Road' })).toBeVisible();
    await expect(button(b, "I'd rather do something else")).toHaveCount(0);
    await goto(b, '/');
  });

  await step('something else, twice at most, then a sealed answer and one word to the other', async () => {
    const one = await id(a, 'prompt').textContent();
    await press(a, 'Ask something else');
    await expect(id(a, 'prompt')).not.toHaveText(one);
    const two = await id(a, 'prompt').textContent();
    await press(a, 'Ask something else');
    await expect(id(a, 'prompt')).not.toHaveText(two);
    await expect(button(a, 'Ask something else')).toHaveCount(0);
    await press(a, 'Pass the kettle');
    await expect(id(a, 'kettle-passed')).toBeVisible();
    expect((await docs(b, 'rpg-campfire.answers')).filter((x) => x.runId === second)).toHaveLength(0);
    await press(a, 'The Kettle is still warm');
    await write(a, 'left under the lid');
    await press(a, 'Seal it');
    await expect(button(a, /^Tell .* there's an answer in$/)).toBeEnabled();
    await press(a, /^Tell .* there's an answer in$/);
    await expect(button(a, 'Told')).toBeDisabled();
    await shot('told', a);
    await press(a, 'Bank the fire');
    await expect(id(a, 'stage-banked')).toBeVisible();
    await goto(a, '/f/rpg-campfire');
    await expect(a.getByText('Yours is in')).toBeVisible();
    await shot('under-the-lid', a);
  });

  await step('later, from the link, the other half', async () => {
    await goto(b, camp(second));
    await expect(id(b, 'prompt')).toBeVisible();
    expect(await b.content()).not.toContain('left under the lid');
    await write(b, 'found it, thank you');
    await press(b, 'Seal it');
    await lidOff(b);
    await press(b, 'Let it burn down');
    await b.waitForTimeout(350);
    await shot('burning', b);
    await goto(a, camp(second));
    await lidOff(a);
    await shot('late-reveal', a);
    const before = await pearls(a);
    await reload(a);
    await expect(id(a, 'stage-banked')).toBeVisible();
    expect(await pearls(a)).toBe(before);
    await goto(b, '/f/rpg-campfire');
    await expect.poll(async () => (await docs(a, 'rpg-campfire.answers')).filter((x) => x.runId === second && x.text === '').length).toBe(1);
  });

  await step('banked on the first screen, with nothing to regret', async () => {
    const third = await freeCamp(a);
    await goto(a, camp(third));
    await expect(id(a, 'stage-settle')).toBeVisible();
    await press(a, 'Bank the fire');
    await expect(id(a, 'stage-banked')).toBeVisible();
    await expect(button(a, 'The Kettle is still warm')).toBeVisible();
    await a.waitForTimeout(1500);
    await shot('banked-at-once', a);
  });

  await step('without a signal the answer is safe and the fire waits', async () => {
    const fourth = await freeCamp(a);
    await goto(a, camp(fourth));
    await sit(a);
    await id(a, 'job-tinker').click();
    await press(a, "That's my job tonight");
    await listen(a);
    await a.context().setOffline(true);
    await expect(button(a, "Bank it when we're back in range")).toBeVisible();
    await write(a, 'written in a tunnel');
    await press(a, 'Seal it');
    await expect(a.getByText("It'll keep. The lid lifts when you both have one in.")).toBeVisible();
    await press(a, "Bank it when we're back in range");
    await shot('out-of-range', a);
    await a.context().setOffline(false);
    await expect(id(a, 'stage-banked')).toBeVisible({ timeout: 30_000 });
    await expect.poll(async () => (await docs(b, 'rpg-campfire.answers')).filter((x) => x.runId === fourth && x.text).length, { timeout: 30_000 }).toBe(1);
  });

  await step('a fire that moved, and a way home', async () => {
    await goto(a, camp('nobody-knows'));
    await expect(a.getByText('This fire has been moved.')).toBeVisible();
    await expect(button(a, 'Back to the harbor')).toBeVisible();
    await shot('moved', a);
  });
}
