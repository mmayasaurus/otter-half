// node scripts/play.mjs meta-demo-match            (also: --theme dark, --w 360, --unpaired)
// The reference scenario of the match kit: copy its shape for your own turn-based game.
export const timeout = 180;

const cell = (page, n) => page.locator(`[data-cell="${n}"]`);
const banner = (page) => page.getByTestId('match-banner');
const row = (page) => page.locator('li[data-match]');

export default async function ({ a, b, pair, shot, step, expect, reload }) {
  /** Taps a square and waits until the move is stored and drawn. */
  const mark = async (page, n, kind) => {
    await cell(page, n).tap();
    await expect(cell(page, n)).toHaveAttribute('data-mark', kind);
  };

  if (b) {
    await step('A starts a game against B', async () => {
      await expect(a.getByText('The board is all yours')).toBeVisible();
      await shot('lobby-empty');
      await a.getByRole('button', { name: 'New game' }).tap();
      await expect(a.getByRole('radio', { name: new RegExp(pair.b.name) }).first()).toHaveAttribute('aria-checked', 'true');
      await shot('new-game-sheet');
      await a.getByRole('button', { name: 'Start', exact: true }).tap();
      await expect(banner(a)).toHaveAttribute('data-banner', 'you');
      await mark(a, 0, 'shell');
      await expect(banner(a)).toHaveAttribute('data-banner', 'them');
    });

    await step('B sees it in the lobby with a your-turn badge and opens it', async () => {
      await expect(row(b)).toHaveCount(1);
      await expect(row(b)).toHaveAttribute('data-my-turn', 'true');
      await expect(row(b).getByText('Your turn')).toBeVisible();
      await shot('a-waits-b-lobby');
      await a.getByRole('button', { name: `Wave at ${pair.b.name}` }).tap();
      await expect(a.getByText('Wave sent.', { exact: false })).toBeVisible();
      await row(b).getByRole('button').tap();
      await expect(cell(b, 0)).toHaveAttribute('data-mark', 'shell');
      await expect(banner(b)).toHaveAttribute('data-banner', 'you');
    });

    await step('nobody can play out of turn', async () => {
      await expect(cell(a, 8)).toHaveAttribute('aria-disabled', 'true');
      await expect(cell(b, 8)).toHaveAttribute('aria-disabled', 'false');
    });

    await step('they alternate until A has three in a row', async () => {
      await mark(b, 3, 'star');
      await expect(cell(a, 3)).toHaveAttribute('data-mark', 'star');
      await expect(banner(a)).toHaveAttribute('data-banner', 'you');
      await shot('mid-game');
      await mark(a, 1, 'shell');
      await expect(banner(b)).toHaveAttribute('data-banner', 'you');
      await mark(b, 4, 'star');
      await expect(banner(a)).toHaveAttribute('data-banner', 'you');
      await mark(a, 2, 'shell');
    });

    await step('both see the result', async () => {
      await expect(banner(a)).toHaveAttribute('data-banner', 'good');
      await expect(banner(b)).toHaveAttribute('data-banner', 'bad');
      await expect(b.getByRole('button', { name: 'Rematch' })).toBeVisible();
      await expect(banner(a)).toContainText('10'); // finish + win, once it is recorded
      await expect(banner(b)).toContainText('5');
      await shot('result');
    });

    await step('B asks for a rematch and starts it; A joins the same game', async () => {
      await b.getByRole('button', { name: 'Rematch' }).tap();
      await expect(banner(b)).toHaveAttribute('data-banner', 'you');
      await expect(b.getByText('Game 2', { exact: false }).first()).toBeVisible();
      await a.getByRole('button', { name: 'Join the rematch' }).tap();
      await expect(banner(a)).toHaveAttribute('data-banner', 'them');
      expect(new URL(a.url()).pathname).toBe(new URL(b.url()).pathname);
      await mark(b, 4, 'shell');
      await expect(cell(a, 4)).toHaveAttribute('data-mark', 'shell');
    });

    await step('A resigns the rematch from the menu, B wins it', async () => {
      await mark(a, 0, 'star');
      await a.getByRole('button', { name: 'Game menu' }).tap();
      await shot('menu');
      await a.getByRole('button', { name: 'Resign' }).tap();
      await a.getByRole('alertdialog').getByRole('button', { name: 'Resign' }).tap();
      await expect(banner(b)).toHaveAttribute('data-banner', 'good');
      await expect(banner(a)).toHaveAttribute('data-banner', 'bad');
    });

    await step('the head-to-head counted each game once on both phones', async () => {
      for (const page of [a, b]) {
        await page.getByRole('button', { name: 'All games' }).tap();
        await expect(page.getByTestId('head-to-head')).toContainText('1 – 1');
        await expect(row(page)).toHaveCount(2);
      }
      await shot('lobby-record');
      await reload(a);
      await expect(a.getByTestId('head-to-head')).toContainText('1 – 1');
    });
  } else {
    await step('alone on the Raft: the partner is offered as an invite, the otter is ready', async () => {
      await a.getByRole('button', { name: 'New game' }).tap();
      await a.getByRole('radio', { name: /Not aboard yet/ }).tap();
      await expect(a.getByRole('button', { name: 'Start', exact: true })).toBeDisabled();
      await expect(a.getByRole('button', { name: 'Invite your partner' })).toBeVisible();
      await shot('unpaired-invite');
      await a.keyboard.press('Escape');
    });
  }

  await step('A plays the otter, reloading in the middle', async () => {
    await a.getByRole('button', { name: 'New game' }).tap();
    await a.getByRole('radio', { name: /Always up for it/ }).tap();
    await a.getByRole('radio', { name: 'Hard' }).tap();
    await shot('new-game-otter');
    await a.getByRole('button', { name: 'Start', exact: true }).tap();
    await mark(a, 0, 'shell');
    await expect(a.locator('[data-mark="star"]')).toHaveCount(1);
    await reload(a);
    await expect(cell(a, 0)).toHaveAttribute('data-mark', 'shell');
    await expect(a.locator('[data-mark="star"]')).toHaveCount(1);
    await expect(banner(a)).toHaveAttribute('data-banner', 'you');
  });

  await step('the otter answers every move exactly once until the game ends', async () => {
    for (let mine = 1; mine < 5; mine++) {
      const free = a.locator('[data-mark="none"]').first();
      const n = await free.getAttribute('data-cell');
      await mark(a, n, 'shell');
      // The otter's answer, or the end of the game.
      await expect
        .poll(async () => (await banner(a).getAttribute('data-banner')) !== 'them', { timeout: 8000, message: 'the otter never answered' })
        .toBe(true);
      if ((await banner(a).getAttribute('data-banner')) !== 'you') break;
      await expect(a.locator('[data-mark="star"]')).toHaveCount(mine + 1);
    }
    // Hard never loses.
    await expect(banner(a)).toHaveAttribute('data-banner', /^(bad|neutral)$/);
    await shot('otter-result');
  });

  await step('the otter also answers after the player has left the board', async () => {
    await a.getByRole('button', { name: 'Rematch' }).tap();
    // Seats swap, so the otter opens. Leave before it has thought about it.
    await expect(a.getByText('Game 2', { exact: false }).first()).toBeVisible();
    await a.getByRole('button', { name: 'Game menu' }).tap();
    await a.getByRole('button', { name: 'All games' }).tap();
    const running = row(a).filter({ hasText: 'Wise Old Otter' }).first();
    await expect(running).toHaveAttribute('data-my-turn', 'true');
    await expect(running).toContainText('1 of 9 squares taken');
  });
}
