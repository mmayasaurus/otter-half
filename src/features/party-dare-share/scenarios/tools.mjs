// Shared by the scenarios of this module: they run in Node, driven by scripts/play.mjs.
export const MOD = 'party-dare-share';

export function tools({ expect }) {
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const card = (p) => p.locator('[data-card]').last();
  const cardId = async (p) => { await expect(p.locator('[data-card]')).toHaveCount(1); return card(p).getAttribute('data-card'); };
  const chip = (p, name) => p.getByRole('radio', { name, exact: true });
  /** The lines of the couple's feed that this module wrote, this month and last. */
  const feed = (p) => p.evaluate(async (mod) => {
    const { db } = await import('/src/core/sdk/index.ts');
    const now = new Date();
    const months = [0, 1].map((back) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1)).toISOString().slice(0, 7));
    const lines = [];
    for (const m of months) { await db.load(`core.activity.${m}`); lines.push(...db.list(`core.activity.${m}`)); }
    return lines.filter((d) => JSON.stringify(d.data).includes(mod)).map((d) => d.data.text);
  }, MOD);
  const path = (p) => new URL(p.url()).pathname;
  const gameId = (p) => /\/m\/([^/]+)/.exec(path(p))?.[1];
  /** Put a chosen card in the hand of a phone, the way the deal does it: as its private draft. */
  const hold = (p, game, draft) => p.evaluate(async ({ key, coll, draft: d }) => {
    const { db, session } = await import('/src/core/sdk/index.ts');
    await db.set(coll, `${key}.${session.get().me.id}`, { v: 1, bottle: false, ...d }, { private: true });
  }, { key: game, coll: `${MOD}.drafts`, draft });
  const docs = (p, coll) => p.evaluate(async (c) => {
    const { db } = await import('/src/core/sdk/index.ts');
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data, locked: d.locked ?? false }));
  }, coll);
  const wallet = (p) => p.evaluate(async () => {
    const { rewards } = await import('/src/core/services/index.ts');
    return JSON.stringify(rewards.wallet());
  });
  const fits = async (p, where) => {
    const over = await p.evaluate(() => Math.max(document.documentElement.scrollWidth - window.innerWidth,
      ...[...document.querySelectorAll('.oh-screen__body')].map((el) => el.scrollWidth - el.clientWidth)));
    expect(over, `${where} scrolls sideways`).toBeLessThanOrEqual(1);
  };
  const waiting = (p) => p.getByText('Card played. Nothing more to do here.');
  /** Say it on a call: the quickest way through a turn of any kind. */
  const quickTurn = async (p, kind) => {
    await p.getByRole('radio', { name: new RegExp(`^${kind}`) }).click();
    await cardId(p);
    if (kind === 'Share') await btn(p, 'Said it on a call').click();
    else {
      const own = btn(p, 'Did it my own way');
      const noPhoto = btn(p, 'Did it, no photo');
      const did = btn(p, 'Did it');
      await expect(own.or(noPhoto).or(did).first()).toBeVisible();
      if (await own.count()) await own.click(); else if (await noPhoto.count()) await noPhoto.click();
      if (await did.count()) await did.click();
    }
    await expect(waiting(p)).toBeVisible();
  };
  return { btn, chip, feed, card, cardId, path, gameId, hold, docs, wallet, fits, waiting, quickTurn };
}
