// Shared by the scenarios of this game. The deal is random, so everything here reads the position and plays what it finds.
export const APP = '/f/table-crazy-eights';
export const button = (p, name) => p.getByRole('button', { name, exact: true });
export const table = (p) => p.getByTestId('ce-table');
export const status = (p) => p.locator('[data-status]');
export const headline = (p) => p.locator('[data-headline]');
export const badge = (p) => p.getByTestId('ce-badge');
export const matchId = (p) => new URL(p.url()).searchParams.get('m');

const RANKS = 'A23456789TJQK';
const SUITS = 'SHDC';
const SUIT = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
const RANK = ['ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'];
export const cardId = (code) => SUITS.indexOf(code[1]) * 13 + RANKS.indexOf(code[0]);
const nameOf = (id) => `${RANK[id % 13]} of ${Object.values(SUIT)[Math.floor(id / 13)]}`;

/** What the table says about itself on this phone; null while there is none. */
export const look = (p) => p.evaluate(() => {
  const el = document.querySelector('[data-testid="ce-table"]');
  if (!el) return null;
  const d = el.dataset;
  const cards = (zone) => [...el.querySelectorAll(`[data-tc-zone="${zone}"] [data-tc-card]`)].map((c) => c.getAttribute('data-tc-card'));
  return {
    phase: d.phase, hand: Number(d.handNo), legal: d.legal ? d.legal.split(' ') : [], me: Number(d.countMe), them: Number(d.countThem), stock: Number(d.stock),
    suit: el.querySelector('[data-testid="ce-badge"]')?.dataset.suit ?? null, mine: cards('hand').map(Number), over: document.querySelector('[data-headline]') !== null,
  };
});

/** The first ordinary play, else an eight with its first suit, else a draw, else a pass. */
export const choose = (legal) => legal.find((m) => m.startsWith('p:') && !m.includes('>')) ?? legal.find((m) => m.startsWith('p:')) ?? legal.find((m) => m === 'd') ?? legal[0];

/** A card in my own fan. The left edge is the part no neighbour covers. */
export const cardIn = (p, code) => p.locator(`[data-tc-zone="hand"] [data-tc-card="${cardId(code)}"]`);
export const tapCard = (p, code) => cardIn(p, code).click({ position: { x: 9, y: 22 } });

/** Everything on this page that names a card: attributes of cards in rest and in flight, and labels. */
export const named = (p) => p.evaluate(() => ({
  ids: [...document.querySelectorAll('[data-tc-card],[data-tc-clone]')].flatMap((el) => [el.getAttribute('data-tc-card'), el.getAttribute('data-tc-clone')]),
  text: [...document.querySelectorAll('[aria-label],[title],[alt]')].flatMap((el) => ['aria-label', 'title', 'alt'].map((a) => el.getAttribute(a) ?? '')).join('|').toLowerCase(),
}));

export function moves({ expect }) {
  /** Lets this phone's hand be seen by nobody else. `mine`: the ids it holds. */
  const secret = async (mine, other) => {
    const seen = await named(other);
    for (const id of mine) {
      expect(seen.ids, `card ${id} on the other phone`).not.toContain(String(id));
      expect(seen.text).not.toContain(nameOf(id));
    }
  };
  /** Performs one encoded move through the real controls, however this phone wants it confirmed. */
  const perform = async (p, code, onPicker) => {
    if (code === 'd') return p.getByTestId('ce-draw').click();
    if (code === 'x') return p.getByTestId('ce-pass').click();
    if (code === 'n') return p.getByTestId('ce-deal').click();
    const [card, suit] = code.slice(2).split('>');
    await tapCard(p, card);
    if (suit) {
      await expect(p.getByTestId('ce-picker')).toBeVisible();
      await onPicker?.();
      await p.getByTestId('ce-picker').locator(`[data-suit="${SUIT[suit]}"]`).click();
    }
    const gone = async () => (await cardIn(p, card).count()) === 0;
    await p.waitForTimeout(450); // longer than the guard against a double tap
    if (await gone()) return undefined;
    const go = p.getByRole('button', { name: /^Play/ }); // a last card adds "Can't be taken back" to the name
    if (await go.isVisible() && await go.isEnabled()) await go.click();
    else if (!suit) await tapCard(p, card);
    return undefined;
  };
  /** Both phones show the same position, at rest: one of them may move, or the hand is over. */
  const same = async (a, b, was) => {
    let out;
    await expect.poll(async () => {
      const [x, y] = [await look(a), await look(b)];
      if (!x || !y) return 'no table';
      const key = (s) => `${s.phase} ${s.hand} ${s.stock}`;
      if (key(x) !== key(y) || x.me !== y.them || x.them !== y.me) return `${key(x)} ${x.me}:${x.them} / ${key(y)} ${y.me}:${y.them}`;
      if (x.phase !== 'over' && (x.legal.length > 0) === (y.legal.length > 0)) return `both or neither may move: ${x.legal.length} ${y.legal.length}`;
      if (was && JSON.stringify([x, y]) === was) return 'nothing has happened yet';
      out = { a: x, b: y };
      return 'same';
    }, { timeout: 25_000 }).toBe('same');
    return out;
  };
  return { secret, perform, same };
}
