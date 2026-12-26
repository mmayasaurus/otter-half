// node scripts/play.mjs meta-demo-match --file src/features/meta-demo-match/toss.play.mjs
// Simultaneous turns on two phones: locking in, the lobby while waiting, both halves put together from anywhere.
export const timeout = 180;

const banner = (page) => page.getByTestId('match-banner');
const score = (page) => page.getByTestId('toss-score');
const row = (page) => page.locator('li[data-match]');
const pick = (page, name) => page.getByRole('group', { name: 'Your pick' }).getByRole('button', { name: new RegExp(`^${name}`) });

export default async function ({ a, b, open, shot, step, expect }) {
  const toLobby = async (page) => {
    await page.getByRole('button', { name: 'Game menu' }).tap();
    await page.getByRole('button', { name: 'All games' }).tap();
    await expect(row(page)).toHaveCount(1);
  };

  await step('A starts a game and locks in; B sees that, not what', async () => {
    await open(a, '/toss');
    await open(b, '/toss');
    await a.getByRole('button', { name: 'New game' }).tap();
    await a.getByRole('button', { name: 'Start', exact: true }).tap();
    await expect(row(b)).toHaveAttribute('data-my-turn', 'true');
    await row(b).getByRole('button').tap();
    await expect(banner(b)).toHaveAttribute('data-banner', 'you');
    await pick(a, 'Shell').tap();
    await expect(banner(a)).toContainText('Locked in');
    await expect(pick(a, 'Shell')).toHaveAttribute('aria-pressed', 'true');
    await expect(banner(b)).toContainText('has already chosen');
    await expect(b.locator('[aria-pressed="true"]')).toHaveCount(0);
    await shot('toss-locked-in');
  });

  await step('a locked-in game is not my turn in the lobby', async () => {
    await toLobby(a);
    await expect(row(a)).toHaveAttribute('data-my-turn', 'false');
    await toLobby(b);
    await expect(row(b)).toHaveAttribute('data-my-turn', 'true');
    await shot('toss-lobbies');
  });

  await step('B answers while A is in the lobby: one point, seen on both phones', async () => {
    await row(b).getByRole('button').tap();
    await pick(b, 'Kelp').tap();
    await expect(score(b)).toHaveText('0 – 1');
    await expect(row(a)).toHaveAttribute('data-my-turn', 'true');
    await row(a).getByRole('button').tap();
    await expect(score(a)).toHaveText('1 – 0');
  });

  await step('both choose at the same moment: a tie counts once and nobody scores', async () => {
    await Promise.all([pick(a, 'Wave').tap(), pick(b, 'Wave').tap()]);
    for (const page of [a, b]) {
      await expect(page.getByTestId('toss-last')).toContainText('Nobody scores');
      await expect(page.getByText('Move 3')).toBeVisible();
    }
  });

  await step('A wins the last round, both see it', async () => {
    await Promise.all([pick(a, 'Kelp').tap(), pick(b, 'Wave').tap()]);
    await expect(banner(a)).toHaveAttribute('data-banner', 'good');
    await expect(banner(b)).toHaveAttribute('data-banner', 'bad');
    await expect(score(a)).toHaveText('2 – 0');
    await expect(score(b)).toHaveText('0 – 2');
    await shot('toss-result');
  });

  await step('against the otter a round is over at once', async () => {
    await a.getByRole('button', { name: 'All games' }).tap();
    await a.getByRole('button', { name: 'New game' }).tap();
    await a.getByRole('radio', { name: /Always up for it/ }).tap();
    await a.getByRole('button', { name: 'Start', exact: true }).tap();
    await pick(a, 'Shell').tap();
    await expect(a.getByText('Move 2')).toBeVisible();
    await expect(a.getByTestId('toss-last')).toContainText('You: Shell');
  });
}
