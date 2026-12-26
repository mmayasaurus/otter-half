// A bottle from cork to signature (acceptance 14). The deck deals a waiting bottle about once in eight cards, so two runs
// of six lines hold it.
//   node scripts/play.mjs party-same-wave --file src/features/party-same-wave/dev/bottle.play.mjs --keep
export const timeout = 480;

export default async function ({ a, b, pair, shot, step, expect, open }) {
  const LEFT = 'Fits in a teacup';
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const settled = (page) => page.locator('[data-stage="RevealStage"][data-phase="settled"]');
  const at = (page, i, of) => expect(page.getByRole('img', { name: `Step ${i} of ${of}` })).toBeVisible();
  const route = (page) => new URL(page.url()).pathname.replace('/f/party-same-wave', '');
  const signed = new RegExp(`from ${pair.a.name}`, 'i');
  const clues = async (page) => {
    for (let i = 0; i < 3; i++) {
      await at(page, i + 1, 3);
      await expect(page.getByText(signed)).toHaveCount(0);
      await page.getByLabel('Your clue').fill(['fog with manners', 'burnt toast', 'late trains'][i]);
      await button(page, i === 2 ? 'Seal my clues' : 'Next line').click();
      if (await button(page, 'Keep it anyway').count()) await button(page, 'Keep it anyway').click();
    }
  };
  const marks = async (page) => {
    for (let i = 0; i < 3; i++) {
      await at(page, i + 1, 3);
      await expect(page.getByText(signed)).toHaveCount(0);
      await button(page, i === 2 ? 'Lock in and seal' : 'Lock in').click();
    }
  };
  await step('A corks a line; B only learns that there is one', async () => {
    await open(a, '/bottles');
    await a.getByLabel('Left end').fill(LEFT);
    await a.getByLabel('Right end').fill('Needs its own postcode');
    await button(a, 'Cork it').click();
    await expect(a.getByRole('listitem').filter({ hasText: LEFT })).toBeVisible();
    await open(b, '/');
    await expect(b.getByText(`Some from ${pair.a.name} are out there too`, { exact: false })).toBeVisible();
    await expect(b.getByText(LEFT)).toHaveCount(0);
  });
  let run;
  await step('B deals two runs, and one of them holds it', async () => {
    const found = [];
    for (let k = 0; k < 2; k++) {
      await open(b, '/new');
      await button(b, 'Start').click();
      await at(b, 1, 3);
      const id = route(b).slice(3);
      const lines = await b.evaluate(async (s) => {
        const { db } = await import('/src/core/sdk/index.ts');
        return db.get('party-play-kit.sessions', s).data.steps[0].lines.map((l) => l.left);
      }, id);
      if (lines.includes(LEFT)) found.push(id);
      await clues(b);
    }
    expect(found.length).toBe(1);
    run = `/s/${found[0]}`;
  });
  await step('it plays unsigned, and is signed once its buoy is up', async () => {
    await open(a, run);
    await clues(a);
    await marks(a);
    await open(b, run);
    await marks(b);
    let seen = 0;
    for (let i = 0; i < 6; i++) {
      await at(b, i + 1, 6);
      await expect(settled(b)).toBeVisible();
      if (await b.locator('[data-end="left"]').filter({ hasText: LEFT }).count()) {
        seen++;
        await expect(b.getByText(signed).first()).toBeVisible();
        await shot('bottle-signed', { only: 'b', settle: 700 });
      }
      await button(b, i < 5 ? 'Next line' : 'See the summary').click();
    }
    expect(seen).toBe(1);
    await open(a, '/bottles');
    await expect(a.getByText('Sailed')).toBeVisible();
  });
}
