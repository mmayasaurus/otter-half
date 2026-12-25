// Two real phones over the real SDK and Worker, on the kit's own bench: starting, moves, undo, catch-up, a race,
// a hidden game, a lost connection, the end with its rewards, a rematch and practice.
const BENCH = '/src/kits/table-core-kit/dev/demo.html';
const at = (q) => `${BENCH}?${new URLSearchParams(q)}`;
export const route = at({ new: 'pebbles', rules: '{"pile":10}' });
export const timeout = 300;

const table = (p) => p.locator('[data-session]');
const lobby = (p) => p.locator('[data-lobby]');
const tap = (p, name) => p.getByRole('button', { name, exact: true }).click();
const view = (p) => table(p).getAttribute('data-view').then(JSON.parse);

export default async function ({ a, b, shot, step, expect, reload, goto, allowErrors }) {
  const has = (p, name, value) => expect(table(p)).toHaveAttribute(`data-${name}`, value);
  const openRow = async (p, label) => {
    await p.getByRole('button', { name: `Open ${label}`, exact: true }).first().click();
    await expect(table(p)).toBeVisible();
  };
  // seat 0 belongs to whoever joined first, so the scenario asks the table instead of assuming it is phone A
  const mover = async () => {
    await expect(table(a)).toHaveAttribute('data-phase', 'active');
    await expect(table(b)).toHaveAttribute('data-phase', 'active');
    return (await table(a).getAttribute('data-my-turn')) === 'true' ? [a, b] : [b, a];
  };
  const seen = async (p) => {
    const button = p.getByRole('button', { name: 'Seen', exact: true });
    if (await button.isVisible()) await button.click();
  };
  const play = async (from, to, move, n) => {
    await has(from, 'my-turn', 'true');
    await seen(from);
    await tap(from, `Play ${move}`);
    await has(from, 'commit', String(n));
    await has(from, 'busy', 'false');
    await has(to, 'commit', String(n));
  };

  await step('A starts a match and it appears on B', async () => {
    await expect(lobby(a)).toHaveAttribute('data-loading', 'false');
    await tap(b, 'Save these rules');
    await expect(lobby(a)).toHaveAttribute('data-ours', '[true,"Tide pool rules",{"pile":10}]');
    await tap(a, 'Start');
    await has(a, 'phase', 'active');
    await openRow(b, 'pebbles');
    await has(b, 'match-id', await table(a).getAttribute('data-match-id'));
    await has(a, 'here', 'true');
    await shot('fresh');
  });
  const [one, two] = await mover();

  await step('a move arrives, and can be taken back inside the live window', async () => {
    await tap(one, 'Play take:2');
    await has(two, 'commit', '1');
    await has(two, 'live', 'true');
    await expect(two.getByText('takes 2.')).toBeVisible();
    await expect(two.getByText('“Good luck”')).toBeVisible();
    await shot('arrived');
    await tap(one, 'Undo');
    await has(two, 'notice', 'retracted');
    await has(two, 'catch-up', '');
    expect((await view(two)).pile).toBe(10);
    await has(one, 'my-turn', 'true');
    await shot('taken-back');
    await tap(two, 'Dismiss');
  });

  await step('the next move has a new number; a move that was seen needs a request', async () => {
    await play(one, two, 'take:1', 2);
    await tap(two, 'Seen');
    await has(two, 'catch-up', '');
    await has(one, 'undo', 'ask');
    await tap(one, 'Undo');
    await has(two, 'asking', 'takeback:theirs');
    await tap(two, 'Play on');
    await has(one, 'notice', 'declined');
    await has(one, 'asking', '');
    await has(one, 'commit', '2');
  });

  await step('a reload resumes without replaying what was watched', async () => {
    await reload(two);
    await openRow(two, 'pebbles');
    await has(two, 'commit', '2');
    await has(two, 'catch-up', '');
    await has(two, 'my-turn', 'true');
  });

  await step('a draw is suggested and declined; the shelf reaches both phones', async () => {
    await tap(two, 'Suggest a draw');
    await has(one, 'asking', 'draw:theirs');
    await tap(one, 'Play on');
    await has(two, 'notice', 'declined');
    await tap(one, 'Shelve');
    await has(two, 'phase', 'shelved');
    await tap(two, 'Bring back');
    await has(one, 'phase', 'active');
  });

  await step('a move without a connection is refused and nothing is lost', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/, /Failed to fetch/);
    await two.context().setOffline(true);
    await has(two, 'online', 'false');
    await tap(two, 'Play take:1');
    await expect(table(two)).toHaveAttribute('data-said', /"reason":"offline"/);
    await has(two, 'commit', '2');
    await two.context().setOffline(false);
    await has(two, 'online', 'true');
  });

  await step('they play to the end and both get the same result', async () => {
    const order = [two, one, two, one, two, one]; // pile 9: six ones, then the last three
    for (const [i, p] of order.entries()) await play(p, p === one ? two : one, 'take:1', 3 + i);
    await seen(two);
    await tap(two, 'Play take:3');
    for (const p of [a, b]) await has(p, 'phase', 'over');
    expect(await table(a).getAttribute('data-outcome')).toBe(await table(b).getAttribute('data-outcome'));
    await tap(a, 'History');
    await expect(table(a)).toHaveAttribute('data-log', /\[2,\{"take":1\}/);
    await tap(b, 'Check the deal');
    await has(b, 'proof', '{"ok":true,"commitsChecked":8}');
    await shot('over');
  });

  await step('Rematch on both phones at once is one match', async () => {
    await Promise.all([tap(a, 'Rematch'), tap(b, 'Rematch')]);
    for (const p of [a, b]) {
      await has(p, 'phase', 'active');
      await expect(table(p)).toHaveAttribute('data-match-id', /-r2$/);
    }
    expect(await table(a).getAttribute('data-match-id')).toBe(await table(b).getAttribute('data-match-id'));
    for (const p of [a, b]) await tap(p, 'Back to the list');
  });

  await step('one record, settled by each phone once, with equal rewards', async () => {
    for (const p of [a, b]) {
      await expect(lobby(p)).toHaveAttribute('data-results', /^\[\["[^"]+","win",2,true\]\]$/);
      await expect(lobby(p)).toHaveAttribute('data-played', '1');
    }
    const shells = await lobby(a).getAttribute('data-shells');
    expect(Number(shells)).toBeGreaterThan(0);
    await reload(a);
    await expect(lobby(a)).toHaveAttribute('data-results', /,2,true\]/);
    await a.waitForTimeout(1500); // a second payout, if there were one, would have landed by now
    await expect(lobby(a)).toHaveAttribute('data-shells', shells);
    await expect(lobby(b)).toHaveAttribute('data-shells', shells);
    await shot('settled');
  });

  await step('both set their number at the same moment and both count', async () => {
    await goto(a, at({ new: 'both', rules: '{}' }));
    await goto(b, at({ new: 'both', rules: '{}' }));
    await tap(a, 'Start');
    await has(a, 'phase', 'active');
    await openRow(b, 'both');
    await has(b, 'my-turn', 'true');
    await Promise.all([tap(a, 'Play v:3'), tap(b, 'Play v:1')]);
    for (const p of [a, b]) {
      await has(p, 'phase', 'over');
      await has(p, 'commit', '2');
    }
    expect([...(await view(a)).set].sort()).toEqual([1, 3]);
  });

  await step('a hidden card stays hidden from the other phone', async () => {
    await goto(a, at({ new: 'draw', rules: '{}' }));
    await goto(b, at({ new: 'draw', rules: '{}' }));
    await tap(a, 'Start');
    await has(a, 'phase', 'active');
    await openRow(b, 'draw');
    const [first, other] = await mover();
    await tap(first, 'Play t:draw');
    await has(other, 'commit', '1');
    const cards = async (p) => (await view(p)).hands.flat().filter((n) => n >= 700);
    expect(await cards(first)).toHaveLength(1);
    expect(await cards(other)).toHaveLength(0);
    await expect(other.getByText('draws a card.')).toBeVisible();
    await expect(table(other)).not.toHaveAttribute('data-view', /70\d|71\d/);
    await has(first, 'undo', 'no');
    await shot('hidden');
  });

  await step('practice goes on without a connection and survives a reload', async () => {
    await goto(a, at({ solo: '1' }));
    await tap(a, 'New practice game');
    await has(a, 'my-turn', 'true');
    await a.context().setOffline(true);
    await tap(a, 'Play take:1');
    await has(a, 'commit', '2');
    await has(a, 'my-turn', 'true');
    const before = await table(a).getAttribute('data-view');
    await a.context().setOffline(false);
    await a.waitForTimeout(2500); // the queued writes go out
    await reload(a);
    await has(a, 'commit', '2');
    await has(a, 'view', before);
    await shot('practice');
  });

  await step('a rules file can use the kit inside a module worker', async () => {
    const said = await a.evaluate(() => new Promise((resolve) => {
      const w = new Worker('/src/kits/table-core-kit/dev/worker.ts', { type: 'module' });
      w.onmessage = (e) => resolve(e.data);
      w.onerror = (e) => resolve(`error: ${e.message}`);
      setTimeout(() => resolve('no answer in 20 s'), 20000);
    }));
    expect(said).toEqual({ pile: 4, dice: [0, 4, 1, 2, 0, 2, 3, 3, 4, 3] });
  });
}
