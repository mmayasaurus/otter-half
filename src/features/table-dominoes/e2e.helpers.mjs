// Shared by the scenarios of this game. They never know the deal: they play whatever is raised.
export const button = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' });
export const table = (p) => p.locator('[data-dominoes]');
export const status = (p) => p.locator('[data-status]');
export const caption = (p) => p.locator('[data-caption]');
export const headline = (p) => p.locator('[data-headline]');
export const card = (p) => p.getByTestId('round-card');
export const chain = (p) => p.locator('[data-chain]');
export const raised = (p) => p.locator('[data-tile][data-fits]:not([data-fits=""])');
export const matchId = (p) => new URL(p.url()).searchParams.get('m');

/** What this phone draws right now. */
export const look = (p) => p.evaluate(() => {
  const root = document.querySelector('[data-dominoes]');
  if (!root) return null;
  const other = root.querySelector('[data-opponent]');
  return {
    live: root.dataset.live !== undefined, round: Number(root.dataset.round), phase: root.dataset.phase,
    line: Number(root.querySelector('[data-chain]').dataset.chain), unit: Number(root.querySelector('[data-unit]').dataset.unit),
    theirs: Number(other.dataset.count), bones: Number(other.dataset.bones),
    mine: [...root.querySelectorAll('[data-tile]')].map((el) => Number(el.dataset.tile)),
    card: root.querySelector('[data-testid="round-card"]') !== null, over: document.querySelector('[data-headline]') !== null,
  };
});

/** Documents of one collection as the server gives them to this partner. */
export const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

export function hands({ expect, seen = {} }) {
  const mark = (s) => `${s.round}/${s.phase}/${s.line}/${s.bones}/${s.over}`;
  /** Lays the first raised tile, at the left end when it has the choice, however this phone wants it confirmed. */
  const lay = async (p) => {
    const now = await look(p);
    const before = mark(now);
    await raised(p).first().click();
    const left = button(p, /^Left end · \d/);
    if (await left.count()) await left.click();
    if (now.mine.length === 1) {
      await expect(button(p, /^Play/)).toContainText("Can't be taken back");
      seen.lastTile = (seen.lastTile ?? 0) + 1;
    }
    await expect.poll(async () => {
      // the last tile of a hand says "Can't be taken back" on the same button
      if (await button(p, /^Play/).isVisible()) await button(p, /^Play/).click({ timeout: 1000 }).catch(() => undefined);
      return mark(await look(p));
    }, { timeout: 20_000 }).not.toBe(before);
  };
  const draw = async (p) => {
    const before = await look(p);
    await p.locator('[data-draw]').click();
    await expect.poll(async () => (await look(p)).bones, { timeout: 20_000 }).toBeLessThan(before.bones);
    // the tiles come one by one: wait until no more do
    let last = -1;
    await expect.poll(async () => {
      const { bones } = await look(p);
      const same = bones === last;
      last = bones;
      return same;
    }, { timeout: 20_000, intervals: [600] }).toBe(true);
    return before.bones - last;
  };
  /** The phone that may act, or null when the match is over. */
  const mover = async (a, b) => {
    let who = null;
    await expect.poll(async () => {
      for (const p of [a, b]) {
        const s = await look(p);
        if (s?.over) return true;
        if (s && ((s.live && !s.card) || (s.card && (await button(p, /^Deal round/).isEnabled({ timeout: 200 }).catch(() => false))))) {
          who = p;
          return true;
        }
      }
      return false;
    }, { timeout: 30_000 }).toBe(true);
    return who;
  };
  return { lay, draw, mover };
}
