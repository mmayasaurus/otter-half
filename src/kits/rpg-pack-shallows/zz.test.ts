import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { defaultOrders, loadCore } from '@/kits/rpg-content';
import { balanceGate, baselinePlans, gateParty } from '@/kits/rpg-content/testing';
import { buildIndex, echoAction, foeIntents, legalActions, resolveRound, startBattle, type Action, type CallingId, type ChapterPack } from '@/kits/rpg-engine';
import packs from './index';
type Try = { enc: string; scale: [number, number]; power?: Record<string, number> };
const C: CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
const PAIRS = C.flatMap((a, i) => C.slice(i).map((b) => [a, b] as const));
it('t', async () => {
  const core = await loadCore(); writeFileSync('.tmp/rpg-pack-shallows/try.txt', '');
  for (const t of JSON.parse(readFileSync('.tmp/rpg-pack-shallows/try.json', 'utf8')) as Try[]) {
    const p = (structuredClone(packs) as ChapterPack[]).filter((x) => t.enc.startsWith(x.id));
    const e = p[0]!.encounters.find((x) => x.id === t.enc)!, sn = p[0]!.snarls![0]!;
    sn.scale = { tanglePct: t.scale[0], hitPct: t.scale[1] };
    for (const [id, n] of Object.entries(t.power ?? {})) { const m = p[0]!.moves!.find((x) => x.id === id)!; m.effects = m.effects.map((x) => (x.op === 'hit' ? { ...x, power: n } : x)); }
    const index = buildIndex(core, p);
    const [r] = balanceGate({ index, seeds: 210, encounterIds: [t.enc] });
    const fray: number[] = []; let low = 100, top = 0, wind = 0; const payload = sn.phases[0]!.knots!.effectId;
    for (const away of ['a', 'b', '', 'x'] as const) { let won = 0, n = 0;
      for (const [a, b] of PAIRS) { let un = 0, la = 0; for (let i = 0; i < (away === 'x' ? 1 : away ? 4 : 10); i++) {
        const seed = `z|${a}|${b}|${i}`; let s = startBattle(e, gateParty(index, e.level, a, b), index, seed);
        for (let k = 0; k < 30 && !s.outcome; k++) {
          const plans: Record<string, Action> = away === 'x' ? { a: { use: 'guard', targets: ['a'] }, b: { use: 'guard', targets: ['b'] } } : baselinePlans(s, index, seed);
          if (away === 'a' || away === 'b') { const here = away === 'a' ? 'b' : 'a'; const mine = plans[here]!;
            const open = mine.use === 'splice' ? legalActions(s, here, index).find((o) => o.splice === 'open' && !o.disabled) : undefined;
            const plan: Action = open ? { use: 'splice', splice: 'open', targets: open.targetChoices[0]! } : mine;
            plans[here] = plan; plans[away] = echoAction(s, away, defaultOrders(index, away === 'a' ? a : b, e.level), index, seed, { partnerAction: plan }).action; }
          else { const sum: Record<string, number> = {}; for (const f of foeIntents(s, index, 'worst', 1)[0] ?? []) if (f.amount) for (const u of f.targets) { const v = (f.amount[1] * 100) / s.units.find((h) => h.uid === u)!.maxHp; sum[u] = (sum[u] ?? 0) + v; if (f.tell === 'windup' && s.windUp?.lands === s.round) wind = Math.max(wind, v); } top = Math.max(top, ...Object.values(sum)); }
          const nx = resolveRound(s, plans, index, seed);
          if (s.windUp) { if (nx.events.some((x) => x.t === 'stagger')) un++; else if (nx.events.some((x) => x.t === 'act' && x.use === payload)) la++; }
          s = nx.state;
        }
        n++; if (s.outcome === 'settled') won++;
      } if (!away && un + la) low = Math.min(low, Math.round((un * 100) / (un + la))); }
      if (away === 'a' || away === 'b') fray.push(Math.round((won * 100) / n));
    }
    appendFileSync('.tmp/rpg-pack-shallows/try.txt', `${r!.ok ? 'ok ' : 'OFF'} ${t.enc} ${t.scale} ${JSON.stringify(t.power ?? '')} settled ${r!.settledPct} rounds ${r!.p10Rounds}/${r!.medianRounds}/${r!.p90Rounds} frazzle ${r!.frazzlePct} worst ${r!.worstPairSettledPct} fray ${fray} untie ${low} round ${top.toFixed(0)} wind ${wind.toFixed(0)}\n`);
  }
}, 600_000);
