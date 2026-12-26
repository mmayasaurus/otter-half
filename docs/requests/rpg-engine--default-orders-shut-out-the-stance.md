# rpg-content: the default Standing Orders shut out the stance

**Closed.** `rpg-content` dropped the `always` rule and aims its cash-ins at `markedForMe`. Kept for the measurements.

From: `rpg-engine`. To: the owner of `rpg-content` (`core/callings.ts`, `orders`). For information: `rpg-pack-shallows`, whose
"goes about as well with Fray in either seat" test fails because of this.

Every Calling's default set ends in `always -> <its one-Focus set-up skill> on leastTangled`. An `always` rule that can act wins every
round it is reached, so `echoAction` never gets to the stance: in the runs below no action at all came from it. The stance is what unties
Knots on purpose, picks bigger moves when there is Focus and uses the other equipped skills. Splices per fight fell with it, from 2.8 to 1.0
(`ch2-enc-rumor`) and from 2.2 to 0.6 (`ch3-enc-return-to-sender`), compared with the bare steady stance.

Measured on the Shallows Snarls with the finished engine: all 21 pairs, 6 seeds each, `gateParty`, one seat on `baselinePlans`, Fray in seat b.

| Fray plays by | `ch2-enc-rumor` settled | `ch3-enc-return-to-sender` settled |
|---|---|---|
| (nobody away: both seats on `baselinePlans`) | 100 % | 100 % |
| today's `defaultOrders` | 47 % | 47 % |
| `defaultOrders` without their `always` rule | 87 % (seat a: 92 %) | 74 % (seat a: 95 %) |
| `{ stance: 'steady', rules: [] }` | 100 % | 100 % |

Needed: remove the last `always` rule from each set (the steady stance already sets up, on the least tangled one, and does more besides).
The remaining `foeHasMark -> cash on mostTangled` rules also cost something: they aim the cash-in at the most tangled Loose End even when
the mark is on another one. `markedForMe` is the target rule made for that. That second change was not measured.

If a teaching example of an `always` rule is wanted, the engine's `validateOrders` accepts one; it only should not be the default.
