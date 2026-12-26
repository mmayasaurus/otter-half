// Shared by the scenarios of this game. Deals are random, so everything reads the page.
export const button = (p, name) => p.getByRole('button', { name, exact: true });
export const status = (p) => p.locator('[data-status]');
export const caption = (p) => p.locator('[data-caption]');
export const headline = (p) => p.locator('[data-headline]');
export const table = (p) => p.getByTestId('crib-table');
export const hand = (p) => p.locator('[data-tc-zone="hand"] [data-hand-index] button');
export const well = (p) => p.locator('button[data-well]');
export const panel = (p) => p.getByTestId('show-panel');
export const matchId = (p) => new URL(p.url()).searchParams.get('m');
const ids = (loc) => loc.evaluateAll((all) => all.map((el) => Number(el.getAttribute('data-tc-card'))));
export const held = (p) => ids(p.locator('[data-tc-zone="hand"] [data-tc-card]'));
export const drawn = (p) => ids(p.locator('[data-tc-card]'));

/** What the table says, the same on both phones. */
export const position = (p) => p.evaluate(() => {
  const q = (s) => document.querySelector(s);
  return JSON.stringify({
    deal: q('[data-testid="crib-table"]')?.dataset.deal,
    race: q('svg[aria-label^="Race to"]')?.getAttribute('aria-label'),
    count: q('[data-testid="count"]')?.dataset.count,
    cut: q('[data-testid="cut"]')?.getAttribute('aria-label'),
    crib: q('[data-testid="crib"]')?.dataset.count,
    laid: [...document.querySelectorAll('[data-tc-zone="count"] [data-tc-card]')].map((el) => el.dataset.tcCard).join(' '),
    earlier: q('[data-testid="earlier"]')?.textContent,
  });
});

export function moves({ expect }) {
  /** Lifts the first two cards and lays them away with the bar's button. */
  const toss = async (p) => {
    await expect(hand(p)).toHaveCount(6);
    await hand(p).nth(0).click();
    await hand(p).nth(1).click();
    await expect(p.getByRole('button', { name: /^Lay it down/ })).toBeEnabled();
    await p.getByRole('button', { name: /^Lay it down/ }).click();
  };
  /** Lays a card (or says go) on a phone whose go it is. `how`: 'well', 'twice' or 'bar'. */
  const lay = async (p, how = 'well') => {
    const label = () => well(p).getAttribute('aria-label');
    if (/^(Lay the|Say go)/.test((await label()) ?? '')) {
      await well(p).click();
      return;
    }
    const card = p.locator('[data-tc-zone="hand"] [data-hand-index] button:not([aria-label*="not playable"])').first();
    await card.click();
    await expect(well(p)).toHaveAttribute('aria-label', /^Lay the/);
    if (how === 'twice') await card.click();
    else if (how === 'bar') await p.getByRole('button', { name: /^Lay it down/ }).click();
    else await well(p).click();
  };
  /** Does the next thing on any of these phones, whatever it is. Returns what it did. */
  const next = async (phones, o = {}) => {
    for (const p of phones) {
      if (await headline(p).isVisible()) return 'over';
      if (await panel(p).isVisible()) {
        if (o.stopAtShow) continue;
        const on = button(p, 'On to the next deal');
        if (await on.isVisible()) {
          await on.click();
          return 'show';
        }
        continue;
      }
      if (await well(p).isVisible()) {
        const before = await position(p);
        await lay(p, o.how);
        await expect.poll(() => position(p)).not.toBe(before);
        return 'lay';
      }
      if ((await table(p).getAttribute('data-phase')) === 'toss' && (await hand(p).count()) === 6 && (await status(p).innerText()).includes('Your go')) {
        await toss(p);
        await expect(hand(p)).not.toHaveCount(6);
        return 'toss';
      }
    }
    await phones[0].waitForTimeout(250);
    return null;
  };
  /** Plays until `done()`; fails when nothing moves for `patience` looks in a row. */
  const until = async (phones, done, o = {}) => {
    const did = [];
    for (let idle = 0; idle < (o.patience ?? 120); ) {
      if (await done()) return did;
      const what = await next(phones, o);
      if (what === 'over') return did;
      if (what) {
        did.push(what);
        await o.after?.(what);
      }
      idle = what ? 0 : idle + 1;
    }
    throw new Error(`stuck after ${did.length} moves: ${await Promise.all(phones.map(position))}`);
  };
  return { toss, lay, next, until };
}
/** Documents of one collection as the server gives them to this partner. */
export const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);
