// A whole match to 61 on two phones, both looking on: the last peg, the same card, one reward each, one line in the results.
//   node scripts/play.mjs table-cribbage --file src/features/table-cribbage/e2e.match.play.mjs
import { button, docsOf, hand, headline, matchId, moves, panel, position, table } from './e2e.helpers.mjs';

export const timeout = 900;

export default async function ({ a, b, pair, shot, step, expect, open, reload, log }) {
  const { until } = moves({ expect });
  let id;
  await step('set the table, both sit down', async () => {
    await button(a, 'New game').click();
    await button(a, 'Set the table').click();
    await expect(hand(a)).toHaveCount(6);
    id = matchId(a);
    await open(b, `/?m=${id}`);
    await expect(table(b)).toBeVisible();
  });

  await step('play to the end', async () => {
    const t = Date.now();
    const did = await until([a, b], async () => (await headline(a).isVisible()) && (await headline(b).isVisible()), {
      after: async (what) => {
        if (what !== 'lay' || await panel(a).isVisible() || await panel(b).isVisible() || await headline(a).isVisible()) return;
        await expect.poll(async () => (await position(a)) === (await position(b)) || await panel(a).isVisible() || await panel(b).isVisible() || headline(a).isVisible(), { timeout: 20_000 }).toBeTruthy();
      },
    });
    log(`${did.length} moves in ${Math.round((Date.now() - t) / 1000)} s`);
    for (const p of [a, b]) await expect(headline(p)).toBeVisible();
    await expect(headline(b)).toHaveText(await headline(a).innerText());
    await a.waitForTimeout(1500);
    await shot('result');
  });

  await step('one record, the same shells for both, once', async () => {
    const results = async () => (await docsOf(a, pair.a.token, 'table-core-kit.results')).filter((d) => d.id === id);
    await expect.poll(async () => (await results()).length).toBe(1);
    const [record] = await results();
    log(JSON.stringify(record.data));
    expect(record.data).toMatchObject({ mode: 'partner', outcome: { kind: 'win' } });
    const ledger = `core.ledger.${new Date(record.data.finishedAt).toISOString().slice(0, 7)}`;
    const shells = async () => {
      const lines = (await docsOf(a, pair.a.token, ledger)).map((d) => d.data).filter((l) => l.feature === 'table-cribbage');
      return record.data.seats.map((who) => lines.filter((l) => l.by === who).reduce((sum, l) => sum + l.shells, 0));
    };
    await expect.poll(shells).toEqual([22, 22]); // 12 for the match and 10 for the first stamp, each
    for (const p of [a, b]) {
      await reload(p);
      await expect(headline(p)).toBeVisible();
    }
    expect(await shells()).toEqual([22, 22]);
  });

  await step('the table behind the card', async () => {
    for (const p of [a, b]) {
      await button(p, 'Look at the board').click();
      await expect(headline(p)).toHaveCount(0);
    }
    await a.waitForTimeout(600);
    await shot('board');
  });
}
