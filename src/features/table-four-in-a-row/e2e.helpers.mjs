// Shared by the scenarios of this game.
export const button = (p, name) => p.getByRole('button', { name, exact: true });
/** The aim button above column `col` (0 to 6). */
export const aim = (p, col) => p.getByRole('button', { name: new RegExp(`^Column ${col + 1}, (\\d of 6 filled|full)`) });
export const status = (p) => p.locator('[data-status]');
export const caption = (p) => p.locator('[data-caption]');
export const headline = (p) => p.locator('[data-headline]');
export const disc = (p, id) => p.locator(`[data-testid="rack"] [data-disc="${id}"]`);
export const discs = (p) => p.locator('[data-testid="rack"] [data-disc]');
export const wins = (p) => p.locator('[data-testid="rack"] [data-tb-mark="win"]');
export const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** The discs this phone draws, as "0.0:1 0.1:0 …" in a fixed order. */
export const rack = (p) => discs(p).evaluateAll((all) => all.map((el) => `${el.getAttribute('data-disc')}:${el.getAttribute('data-side')}`).sort().join(' '));
/** Documents of one collection as the server gives them to this partner. */
export const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

export function moves({ a, b, expect }) {
  /** The bar already says so while the other side's disc is still falling; the aim row opens when it has landed. */
  const myGo = async (p) => {
    await expect(status(p)).toContainText('Your go');
    await expect(p.getByRole('group', { name: 'Pick a column' })).toBeVisible();
  };
  /** Drops a disc, however this phone wants it confirmed. */
  const tapIn = async (p, col) => {
    await myGo(p);
    await aim(p, col).click();
    if (await button(p, 'Play').isVisible()) await button(p, 'Play').click();
  };
  /** Drops a disc and waits until both phones show the same rack. */
  const drop = async (p, col, n) => {
    await tapIn(p, col);
    for (const phone of [a, b]) await expect(discs(phone)).toHaveCount(n);
    await expect.poll(async () => (await rack(a)) === (await rack(b))).toBe(true);
  };
  return { myGo, tapIn, drop };
}
