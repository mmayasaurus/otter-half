import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { defaultOrders, loadCore } from '@/kits/rpg-content';
import { balanceGate, baselinePlans, gateParty } from '@/kits/rpg-content/testing';
import { buildIndex, echoAction, legalActions, resolveRound, startBattle, type Action, type CallingId, type ChapterPack } from '@/kits/rpg-engine';
import packs from './index';
type Try = { enc: string; foes?: string[]; scale?: { tanglePct: number; hitPct: number }; power?: Record<string, number>; every?: number[]; rounds?: number[]; quick?: 1 };
const C: CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
const PAIRS = C.flatMap((a, i) => C.slice(i).map((b) => [a, b] as const));
it('t', async () => {
  const core = await loadCore(); const out: string[] = [];
  for (const t of JSON.parse(readFileSync('.tmp/rpg-pack-shallows/try.json', 'utf8')) as Try[]) {
    const p = (structuredClone(packs) as ChapterPack[]).filter((x) => t.enc.startsWith(x.id));
    const e = p[0]!.encounters.find((x) => x.id === t.enc)!;
    if (t.foes) e.foes = t.foes.map((f) => `le-${f}`);
    const sn = p[0]!.snarls![0]!;
    if (t.scale) sn.scale = t.scale;
    sn.phases.forEach((ph, i) => { if (t.every) ph.knots!.every = t.every[i]!; if (t.rounds) ph.knots!.rounds = t.rounds[i] as 2; });
    for (const [id, n] of Object.entries(t.power ?? {})) { const m = p[0]!.moves!.find((x) => x.id === id)!; m.effects = m.effects.map((x) => (x.op === 'hit' ? { ...x, power: n } : x)); }
    const index = buildIndex(core, p);
    const [r] = balanceGate({ index, seeds: 210, encounterIds: [t.enc] });
    const fray: number[] = []; const rates: string[] = [];
    if (e.snarl && !t.quick) for (const away of ['a', 'b', ''] as const) {
      let won = 0, n = 0; const payload = sn.phases[0]!.knots!.effectId;
      for (const [a, b] of PAIRS) { let un = 0, la = 0; for (let i = 0; i < (away ? 5 : 10); i++) {
        const seed = `z|${a}|${b}|${i}`; let s = startBattle(e, gateParty(index, e.level, a, b), index, seed);
        for (let k = 0; k < 40 && !s.outcome; k++) {
          const plans = baselinePlans(s, index, seed);
          if (away) { const here = away === 'a' ? 'b' : 'a'; const mine = plans[here]!;
            const open = mine.use === 'splice' ? legalActions(s, here, index).find((o) => o.splice === 'open' && !o.disabled) : undefined;
            const plan: Action = open ? { use: 'splice', splice: 'open', targets: open.targetChoices[0]! } : mine;
            plans[here] = plan; plans[away] = echoAction(s, away, defaultOrders(index, away === 'a' ? a : b, e.level), index, seed, { partnerAction: plan }).action; }
          const nx = resolveRound(s, plans, index, seed);
          if (s.windUp) { if (nx.events.some((x) => x.t === 'stagger')) un++; else if (nx.events.some((x) => x.t === 'act' && x.use === payload)) la++; }
          s = nx.state;
        }
        n++; if (s.outcome === 'settled') won++;
      } if (!away && un * 100 < (un + la) * 70) rates.push(`${a}+${b} ${un}/${un + la}`); }
      if (away) fray.push(Math.round((won * 100) / n));
    }
    out.push(`${r!.ok ? 'ok ' : 'OFF'} ${t.enc} ${JSON.stringify({ ...t, enc: undefined })} settled ${r!.settledPct} rounds ${r!.p10Rounds}/${r!.medianRounds}/${r!.p90Rounds} frazzle ${r!.frazzlePct} worst ${r!.worstPairSettledPct} fray ${fray.join('/')} low ${rates.join(', ')}`);
    writeFileSync('.tmp/rpg-pack-shallows/try.txt', out.join('\n') + '\n');
  }
}, 600_000);
