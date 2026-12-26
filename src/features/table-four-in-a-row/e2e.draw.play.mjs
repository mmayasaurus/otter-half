// The long one: 42 discs and no line, on two phones. Run it with
//   node scripts/play.mjs table-four-in-a-row --file src/features/table-four-in-a-row/e2e.draw.play.mjs
import { aim, button, discs, headline, matchId, moves, status, wins } from './e2e.helpers.mjs';

export const timeout = 600;
const FULL = '232361421345350156264516616522050440304103';

export default async function (kit) {
  const { a, b, shot, step, expect, open } = kit;
  const { myGo, drop, tapIn } = moves(kit);
  let one;
  let two;
  await step('both sit down', async () => {
    await button(a, 'New game').click();
    await button(a, 'Set the table').click();
    await expect(a.getByTestId('rack')).toBeVisible();
    await open(b, `/?m=${matchId(a)}`);
    await expect(b.getByTestId('rack')).toBeVisible();
    await expect(status(a)).not.toHaveText('');
    [one, two] = (await status(a).innerText()).includes('Your go') ? [a, b] : [b, a];
  });
  await step('forty-one discs without a line', async () => {
    for (const [i, col] of [...FULL].slice(0, 40).entries()) await drop(i % 2 ? two : one, Number(col), i + 1);
    await shot('nearly');
    await tapIn(one, Number(FULL[40]));
  });
  await step('the last one is forced: a draw, a proper one, on both phones', async () => {
    for (const p of [a, b]) {
      await expect(discs(p)).toHaveCount(42);
      await expect(headline(p)).toBeVisible();
      await expect(wins(p)).toHaveCount(0);
      await expect(p.locator('[data-win-stroke]')).toHaveCount(0);
      await expect(p.locator('[data-feats]')).toContainText('Full rack: all 42 spots and no line');
    }
    await a.waitForTimeout(1200);
    await shot('draw');
  });
  await step('after a draw the other one drops first', async () => {
    await button(one, 'Rematch').click();
    await expect(aim(one, 0).or(status(one))).not.toHaveCount(0);
    await two.getByRole('button', { name: /Rematch|Join the rematch/ }).click();
    await expect.poll(() => matchId(a) === matchId(b)).toBe(true);
    await expect(discs(two)).toHaveCount(0);
    await myGo(two);
  });
}
