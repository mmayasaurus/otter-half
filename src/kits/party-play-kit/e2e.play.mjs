// The kit on two real phones against the real server, through the development bench (dev/bench.tsx): the reference
// flow of the spec (acceptance 3), sealing offline, taking an answer back, the race at the server, sealing as one
// pack, wrapping up in one go, two devices of one member, a Moonpath stage opened by both at once, and withdrawing.
export const route = '/src/kits/party-play-kit/dev/bench.html';
export const timeout = 900;

const facts = async (scope, name) => JSON.parse(await scope.locator(`[data-facts="${name}"]`).first().innerText());
const card = (page, i) => page.locator(`[data-step="${i}"]`);
const tap = (scope, name) => scope.getByRole('button', { name, exact: true }).click();
const ENTRY = 'party-play-kit.entries';

export default async function ({ a, b, pair, baseUrl, shot, step, expect, reload, goto, log, allowErrors }) {
  const lobby = (p, want) => expect.poll(() => facts(p, 'lobby'), { timeout: 45000 }).toMatchObject(want);
  const round = (p, want) => expect.poll(() => facts(p, 'round'), { timeout: 45000 }).toMatchObject(want);
  const see = (p, i, want) => expect.poll(() => facts(card(p, i), 'step'), { timeout: 45000 }).toMatchObject(want);
  const start = async (p, name) => {
    const before = (await facts(p, 'lobby')).id;
    await tap(p, name);
    await expect.poll(async () => { const l = await facts(p, 'lobby'); return l.said === 'ok' && l.id !== before; }).toBe(true);
    return (await facts(p, 'lobby')).id;
  };
  const cached = (p, id) => p.evaluate(([coll, doc]) => {
    const d = window.bench.db.get(coll, doc);
    return d ? { locked: d.locked, data: d.data, rev: d.rev } : null;
  }, [ENTRY, id]);
  let first;
  let second;
  allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/); // phones are switched off on purpose below

  await step('A seals three while B is away, and banks a second round', async () => {
    await lobby(b, { online: true });
    await b.context().setOffline(true);
    await lobby(b, { online: false });
    first = await start(a, 'New by step');
    for (const i of [0, 1, 2]) { await tap(card(a, i), 'Seal'); await see(a, i, { mine: `a${i}`, delivery: 'sent', canUnseal: true, revealed: false }); }
    await round(a, { cursor: { phase: 'waiting', step: -1 } });
    second = await start(a, 'New by step');
    await tap(card(a, 0), 'Seal');
    await lobby(a, { mineWaiting: [first, second], banked: 2, canBank: true });
    await shot('banked');
  });

  await step('B returns: both rounds are there, and the answers are not', async () => {
    await b.context().setOffline(false);
    await lobby(b, { online: true, forMe: [first, second], waiting: 2, notices: ['Something for you on the Sandbar'] });
    expect(await cached(b, `${first}.0.${(await ids(a)).me}`)).toMatchObject({ locked: true, data: null });
    await tap(b, `Open ${first}`);
    await see(b, 0, { partnerSealed: true, revealed: false, them: 'sealed' });
    expect(await facts(card(b, 0), 'step')).not.toHaveProperty('partner');
  });

  await step('B seals with A offline and sees the reveal at once', async () => {
    await a.context().setOffline(true);
    await lobby(a, { online: false });
    const t = Date.now();
    await tap(card(b, 0), 'Seal');
    await see(b, 0, { mine: 'b0', partner: 'a0', revealed: true, watched: false });
    log(`reveal seen ${Date.now() - t} ms after the tap`);
    await round(b, { cursor: { phase: 'reveal', step: 0 } });
    await tap(card(b, 0), 'Watched');
    for (const i of [1, 2]) { await tap(card(b, i), 'Seal'); await see(b, i, { partner: `a${i}`, revealed: true }); await tap(card(b, i), 'Watched'); }
    await round(b, { state: 'revealed', cursor: { phase: 'done', step: -1 }, partner: ['a0', 'a1', 'a2'] });
    await tap(b, 'Finish');
    await round(b, { state: 'finished', receipt: { shells: 4, bondXp: 2, pearls: 1 } });
    await shot('finished-by-b');
  });

  await step('A returns, watches the same three reveals and is paid once', async () => {
    await a.context().setOffline(false);
    await lobby(a, { online: true, toReveal: [first] });
    await tap(a, `Open ${first}`);
    for (const i of [0, 1, 2]) {
      await round(a, { cursor: { phase: 'reveal', step: i } });
      await see(a, i, { mine: `a${i}`, partner: `b${i}` });
      await tap(card(a, i), 'Watched');
    }
    await round(a, { cursor: { phase: 'done', step: -1 } });
    for (let n = 0; n < 2; n++) { await tap(a, 'Finish'); await round(a, { said: 'ok', receipt: { shells: 4, bondXp: 2, pearls: 1 } }); }
    await lobby(b, { rounds: 1, shelf: 1, shelfCount: 1 }); // both brought the same keepsake
    const paid = await a.evaluate(async () => {
      const { db } = window.bench;
      await db.load('party-play-kit.stats');
      const doc = db.get('party-play-kit.stats', 'party-rather');
      return Object.values(doc.data.n).map((x) => x.rounds);
    });
    expect(paid).toEqual([1, 1]);
    await reload(a);
    await lobby(a, { recent: [first] });
  });

  await step('sealed offline: the bubble closes now and pops by itself on return', async () => {
    await goto(b, `${route}?s=${second}`);
    await see(b, 0, { partnerSealed: true });
    await b.context().setOffline(true);
    await lobby(b, { online: false });
    await tap(card(b, 0), 'Seal');
    await see(b, 0, { mine: 'b0', delivery: 'queued', revealed: false, canUnseal: false });
    await round(b, { cursor: { phase: 'answer', step: 1 } });
    await tap(card(b, 0), 'Take back');
    await see(b, 0, { said: 'too-late' });
    await b.context().setOffline(false);
    await see(b, 0, { delivery: 'sent', revealed: true, partner: 'a0' });
  });

  await step('take it back before the partner seals; not after', async () => {
    await tap(card(b, 1), 'Seal');
    await see(b, 1, { canUnseal: true });
    await goto(a, `${route}?s=${second}`);
    await see(a, 1, { partnerSealed: true });
    await tap(card(b, 1), 'Take back');
    await see(b, 1, { said: 'ok', delivery: 'none' });
    await see(a, 1, { partnerSealed: false });
    await tap(card(b, 1), 'Seal');
    await see(a, 1, { partnerSealed: true });
    await tap(card(a, 1), 'Seal');
    await see(b, 1, { revealed: true, partner: 'a1' });
    await tap(card(b, 1), 'Take back');
    await see(b, 1, { said: 'too-late', mine: 'b1' });
  });

  await step('take back and seal at the same instant: never half a pair', async () => {
    const seen = {};
    const { me } = await ids(a);
    let putBack = 0; // the delete landed after the reveal, and the kit restored the entry (its revision tells)
    for (let n = 0; n < 8; n++) {
      const id = await start(a, 'New by step');
      await tap(card(a, 0), 'Seal');
      await see(a, 0, { canUnseal: true });
      await goto(b, `${route}?s=${id}`);
      await see(b, 0, { partnerSealed: true });
      // Each time A is a little later, so that both orders happen at the server.
      await Promise.all([a.waitForTimeout(n * 8).then(() => tap(card(a, 0), 'Take back')), tap(card(b, 0), 'Seal')]);
      await expect.poll(async () => (await facts(card(a, 0), 'step')).said).not.toBe('working');
      const { said } = await facts(card(a, 0), 'step');
      seen[said] = (seen[said] ?? 0) + 1;
      if (said === 'ok') { await see(a, 0, { delivery: 'none', partnerSealed: true }); await see(b, 0, { revealed: false }); } else {
        expect(said).toBe('too-late');
        for (const p of [a, b]) await see(p, 0, { revealed: true });
        await see(a, 0, { mine: 'a0', partner: 'b0' });
        await see(b, 0, { mine: 'b0', partner: 'a0' });
        if ((await cached(a, `${id}.0.${me}`)).rev > 1) putBack += 1;
      }
      await tap(a, 'Withdraw');
      await round(a, { said: 'too-late' });
    }
    log('outcomes', seen, 'put back after a reveal', putBack);
  });

  await step('sealed as one: B learns nothing until A has answered everything', async () => {
    const id = await start(a, 'New as one');
    await goto(b, `${route}?s=${id}`);
    await tap(card(a, 0), 'Seal');
    await see(a, 0, { mine: 'a0', canUnseal: true });
    await b.waitForTimeout(1500);
    await see(b, 0, { partnerSealed: false, them: 'away' }); // the bench is not the game's own route
    await round(b, { state: 'collecting' });
    await tap(card(a, 1), 'Think');
    await see(b, 1, { them: 'thinking' });
    await tap(card(a, 1), 'Seal');
    await see(b, 0, { partnerSealed: true, revealed: false });
    await tap(card(b, 0), 'Seal');
    await see(b, 0, { mine: 'b0', revealed: false });
    await tap(card(b, 1), 'Seal');
    for (const [p, them] of [[a, 'b'], [b, 'a']]) await round(p, { state: 'revealed', cursor: { phase: 'reveal', step: 0 }, partner: [`${them}0`, `${them}1`] });
    await tap(b, 'Watched all');
    await round(b, { cursor: { phase: 'done' } });
    await shot('as-one');
  });

  await step('"wrap it up here" seals the rest in one go, on both phones', async () => {
    const id = await start(a, 'New by step');
    await tap(card(a, 0), 'Seal');
    await tap(a, 'Wrap up');
    await round(a, { cursor: { phase: 'waiting', step: -1 }, mine: ['a0', null, null] });
    await goto(b, `${route}?s=${id}`);
    for (const i of [0, 1, 2]) await see(b, i, { partnerSealed: true });
    await tap(b, 'Wrap up');
    for (const p of [a, b]) await round(p, { state: 'revealed', cursor: { phase: 'reveal', step: 0 } });
    for (const p of [a, b]) { await tap(p, 'Watched all'); await round(p, { cursor: { phase: 'done', step: -1 } }); }
    const { shelf, shelfCount } = await facts(a, 'lobby');
    await Promise.all([a, b].map((p) => tap(p, 'Finish')));
    for (const p of [a, b]) await round(p, { said: 'ok', state: 'finished' });
    await a.waitForTimeout(1500);
    for (const p of [a, b]) await lobby(p, { shelf: shelf + 1, shelfCount: shelfCount + 1 }); // one keepsake, counted once
    await shot('wrapped-up');
  });

  await step('one member on two devices, one of them offline: every seal counts', async () => {
    const id = await start(a, 'New by step');
    await round(a, { status: 'ready' });
    const context = await a.context().browser().newContext({ viewport: a.viewportSize() });
    try {
      const tablet = await context.newPage();
      await tablet.goto(`${baseUrl}${route}?s=${id}#devtoken=${pair.a.token}`);
      await round(tablet, { status: 'ready' });
      await a.context().setOffline(true);
      await lobby(a, { online: false });
      await tap(card(a, 0), 'Seal');
      await see(a, 0, { delivery: 'queued' });
      await tap(card(tablet, 1), 'Seal');
      await see(tablet, 1, { delivery: 'sent' });
      await a.context().setOffline(false);
      for (const p of [a, tablet]) await round(p, { mine: ['a0', 'a1'], cursor: { phase: 'answer', step: 2 } });
      await tap(card(a, 2), 'Seal');
      await goto(b, `${route}?s=${id}`);
      for (const i of [0, 1, 2]) { await see(b, i, { partnerSealed: true }); await tap(card(b, i), 'Seal'); }
      for (const p of [a, b]) await round(p, { state: 'revealed' });
    } finally {
      await context.close();
    }
  });

  await step('a Moonpath stage opened by both at once is one session', async () => {
    await Promise.all([a, b].map((p) => goto(p, route)));
    await Promise.all([a, b].map((p) => tap(p, 'Stage')));
    for (const p of [a, b]) await lobby(p, { id: 'ho.bench.0', said: 'ok' });
    for (const p of [a, b]) await round(p, { status: 'ready' });
    expect((await facts(a, 'round')).steps).toEqual((await facts(b, 'round')).steps);
    for (const p of [a, b]) await tap(card(p, 0), 'Seal');
    for (const p of [a, b]) await see(p, 0, { revealed: true });
    await tap(a, 'Finish');
    for (const p of [a, b]) await round(p, { handed: 'Benched' });
  });

  await step('a round nobody has answered can be taken back', async () => {
    const id = await start(a, 'New by step');
    await goto(b, `${route}?s=${id}`);
    await tap(b, 'Withdraw');
    await round(b, { said: 'invalid' });
    await tap(a, 'Withdraw');
    await round(b, { state: 'archived' });
    await lobby(a, { banked: 0 });
  });
}

async function ids(page) {
  return page.evaluate(() => {
    const s = window.bench.signedIn.get();
    return { me: s.me.id, partner: s.partner.id };
  });
}
