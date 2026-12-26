import type { StatusDef } from '@/kits/rpg-engine';
import { fx } from '../define';

const st = (id: string, name: string, tag: StatusDef['tag'], glyph: string, desc: string, rest: Partial<StatusDef>): StatusDef =>
  ({ id, name, desc, tag, maxStacks: 1, icon: `sk-${glyph}`, ...rest });

export const statuses: StatusDef[] = [
  st('braced', 'Braced', 'boon', 'belay', 'Feet apart. Hits rattle 30 percent less.', { mods: { hitTakenPct: -30 } }),
  st('misted', 'Misted', 'boon', 'mist', 'Hard to point at. The next hit is halved.', { charges: 1, special: 'halve-next-hit' }),
  st('sidestep', 'Light on Their Feet', 'boon', 'sidestep', 'The next hit this round goes past.', { charges: 1, special: 'avoid-next-hit' }),
  st('sipping', 'Sipping', 'boon', 'brew', 'Something warm in a mug. Steadies a little each round.', { roundEnd: [fx.steady(30, 'self')] }),
  st('long-simmer', 'Long Simmer', 'boon', 'steam', 'Something very warm in a pot. Steadies a lot each round.', { roundEnd: [fx.steady(70, 'self')] }),
  st('tailwind', 'Tailwind', 'boon', 'gust', 'The next skill lands one step sooner.', { charges: 1, mods: { speedShift: -1 } }),
  st('heartened', 'Heartened', 'boon', 'soothe', 'Somebody left a light on. Power is up 15 percent.', { mods: { powerPct: 15 } }),
  st('helper', 'Tin Helper', 'boon', 'spring', 'A small tin friend tugs at the tangled end each round.', { roundEnd: [fx.hit(40)] }),
  st('becalmed', 'Becalmed', 'bother', 'mist', 'The wind has gone out of it. Its hits rattle 30 percent less.', { mods: { hitDealtPct: -30 } }),
  st('in-a-loop', 'In a Loop', 'bother', 'loop', 'Next round, the same move again. Pick a good one.', { special: 'repeat-last' }),
  st('off-balance', 'On the Back Foot', 'bother', 'sidestep', 'The next skill lands last.', { charges: 1, mods: { speedShift: 2 } }),
  st('second-guessing', 'Second-Guessing', 'bother', 'listen', 'Was that the right knot? Power is down 20 percent.', { mods: { powerPct: -20 } }),
  st('clung', 'Clung To', 'bother', 'hitch', 'It is holding on. Power is down 30 percent, and only your partner can coax it off.', { special: 'cannot-target-source', mods: { powerPct: -30 } }),
  st('drowsy', 'Drowsy', 'bother', 'cloud', 'That yawn was catching. No Focus next round.', { charges: 1, mods: { focusGain: -1 } }),
];
