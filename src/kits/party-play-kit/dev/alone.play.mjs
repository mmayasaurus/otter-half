// Before the partner has joined (acceptance 20), on one real phone:
//   node scripts/play.mjs party-play-kit --keep --file src/kits/party-play-kit/dev/alone.play.mjs
export const route = '/src/kits/party-play-kit/dev/bench.html';
export const timeout = 200;
export const unpaired = true;

const facts = async (scope, name) => JSON.parse(await scope.locator(`[data-facts="${name}"]`).first().innerText());
const tap = (scope, name) => scope.getByRole('button', { name, exact: true }).click();

export default async function ({ a, shot, step, expect }) {
  const poll = (scope, name, want) => expect.poll(() => facts(scope, name), { timeout: 45000 }).toMatchObject(want);
  await step('create, seal, skip and finish alone: Shells, no Pearl, no notice', async () => {
    await poll(a, 'lobby', { online: true, id: null });
    await shot('alone-empty');
    await tap(a, 'New by step');
    await tap(a.locator('[data-step="0"]'), 'Seal');
    await poll(a.locator('[data-step="0"]'), 'step', { mine: 'a0', delivery: 'sent', partnerSealed: false, them: 'away', canUnseal: true });
    await tap(a, 'Wrap up');
    await poll(a, 'round', { cursor: { phase: 'waiting', step: -1 }, mine: ['a0', null, null] });
    await tap(a, 'Finish');
    await poll(a, 'round', { said: 'ok', state: 'finished', receipt: { shells: 4, bondXp: 2, pearls: 0 } });
    await poll(a, 'lobby', { notices: [], shelf: 1 });
    await shot('alone-finished');
  });
}
