// Shared by the scenarios of this game. The dice are random, so everything branches on what the table shows.
export const button = (p, name) => p.getByRole('button', { name, exact: true });
export const status = (p) => p.locator('[data-status]');
export const caption = (p) => p.locator('[data-caption]');
export const headline = (p) => p.locator('[data-headline]');
export const line = (p) => p.locator('[data-line]');
export const tray = (p) => p.locator('[data-tray]');
export const rollButton = (p) => p.locator('[data-roll] button');
export const drawer = (p, box) => p.locator(`[data-box="${box}"]`);
export const matchId = (p) => new URL(p.url()).searchParams.get('m');
/** Five values in slot order, 0 for a blank slot. */
export const dice = (p) => p.locator('[data-tray] [data-slot]').evaluateAll((all) => all.map((el) => el.getAttribute('data-value')).join(''));
export const held = (p) => p.locator('[data-tray] [data-slot] button').evaluateAll((all) => all.map((el) => (el.getAttribute('aria-pressed') === 'true' ? 1 : 0)).join(''));
/** Everything about the table as this phone draws it. */
export const table = (p) => p.locator('[data-yacht]').evaluate((el) => {
  const drawers = [...el.querySelectorAll('[data-box]')];
  const read = (key) => Object.fromEntries(drawers.filter((d) => d.dataset[key] !== undefined).map((d) => [d.dataset.box, Number(d.dataset[key])]));
  const tray = el.querySelector('[data-tray]');
  return {
    done: Number(el.dataset.yacht), theirs: Number(el.dataset.theirs), go: el.dataset.go === 'true',
    tray: tray?.dataset.tray ?? null, rolls: tray ? Number(tray.dataset.rolls) : null,
    scores: read('score'), partner: read('partner'), preview: read('preview'), chosen: drawers.find((d) => d.getAttribute('aria-pressed') === 'true')?.dataset.box ?? null,
    total: Number(el.querySelector('[data-total]').dataset.total), bonus: el.querySelector('[data-bonus]')?.dataset.bonus, upper: Number(el.querySelector('[data-upper]')?.dataset.upper),
  };
});
/** How far the page scrolls sideways, how far the table has to scroll to be seen whole, and what sticks out of its box. */
export const overflow = (p) => p.locator('[data-yacht]').evaluate((el) => ({
  sideways: Math.max(0, document.documentElement.scrollWidth - window.innerWidth), down: Math.max(0, el.scrollHeight - el.clientHeight),
  cut: [...el.querySelectorAll('[data-box], [data-total], [data-bonus]')].filter((d) => d.scrollHeight > d.clientHeight + 1 || d.scrollWidth > d.clientWidth + 1).map((d) => d.textContent),
}));
export const docsOf = (page, token, coll) => page.evaluate(async ([t, c]) => {
  const res = await fetch(`/api/docs?coll=${encodeURIComponent(c)}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
  if (!res.ok) throw new Error(`${c}: ${res.status}`);
  return (await res.json()).docs.filter((d) => d.data);
}, [token, coll]);

export function moves({ expect }) {
  const root = (p) => p.locator('[data-yacht]');
  const myGo = (p) => expect(root(p)).toHaveAttribute('data-go', 'true', { timeout: 30_000 });
  /** Throws and waits until the dice lie still. */
  const roll = async (p) => {
    await myGo(p);
    const { rolls } = await table(p);
    await rollButton(p).click();
    await expect(tray(p)).toHaveAttribute('data-rolls', String(rolls + 1), { timeout: 30_000 });
    await myGo(p);
    return dice(p);
  };
  /** The open drawer that pays most, the lowest of equals. */
  const best = async (p) => {
    const { preview } = await table(p);
    return Object.entries(preview).reduce((top, [box, n]) => (n > top.points ? { box, points: n } : top), { box: '', points: -1 });
  };
  const choose = async (p, box) => {
    await drawer(p, box).click();
    await expect(drawer(p, box)).toHaveAttribute('aria-pressed', 'true');
  };
  /** Chooses, scores, and checks that the drawer got exactly what it promised. */
  const score = async (p, box) => {
    const { done } = await table(p);
    const promised = await drawer(p, box).getAttribute('data-preview');
    await choose(p, box);
    await button(p, 'Score it').click();
    await expect(root(p)).toHaveAttribute('data-yacht', String(done + 1), { timeout: 30_000 });
    await expect(drawer(p, box)).toHaveAttribute('data-score', promised);
    return Number(promised);
  };
  const turn = async (p) => {
    await roll(p);
    const { box } = await best(p);
    return { box, points: await score(p, box) };
  };
  return { root, myGo, roll, best, choose, score, turn };
}
