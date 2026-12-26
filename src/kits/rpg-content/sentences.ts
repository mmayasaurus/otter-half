import { describeOrder } from '@/kits/rpg-engine';
import type { Behavior, Cond, ContentIndex, Effect, Id, ItemBaseDef, LooseEndDef, MarkDef, MaterialDef, NpcDef, Order, SkillDef, SnarlDef, To } from '@/kits/rpg-engine';

type Aim = SkillDef['target'] | 'any';
const AIM: Record<Aim, string> = {
  foe: 'one Loose End', allFoes: 'every Loose End', partner: 'your partner', self: 'you', party: 'both of you', any: 'the target',
};
const TO: Record<To, string> = { self: 'you', partner: 'your partner', party: 'both of you' };

const rounds = (n: number): string => (n >= 99 ? 'until it is cleared' : n === 1 ? 'for 1 round' : `for ${n} rounds`);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const nameOf = (c: ContentIndex, kind: 'mark' | 'status' | 'weather', id: Id): string => c.get<{ name: string }>(kind, id)?.name ?? id;
const times = (n: number): string => (n === 2 ? 'twice' : `${n} times`);

function condWords(c: ContentIndex, cond: Cond): string {
  switch (cond.k) {
    case 'always': return 'always';
    case 'selfPoiseBelow': return `when your Poise is under ${cond.pct} percent`;
    case 'partnerPoiseBelow': return `when your partner is under ${cond.pct} percent Poise`;
    case 'partnerFrazzled': return 'when your partner is Frazzled';
    case 'foeHasMark': return `when it is ${nameOf(c, 'mark', cond.mark)}`;
    case 'foeCountAtLeast': return `when there are ${cond.n} or more Loose Ends`;
    case 'focusAtLeast': return `when you have ${cond.n} or more Focus`;
    case 'tetherAtLeast': return `when Tether is ${cond.n} or more`;
    case 'knotsShowing': return 'when Knots are showing';
    case 'partnerSignal': return `when your partner signals ${cond.signal.replaceAll('-', ' ')}`;
  }
}

/** Runs of `cash` ops read as one sentence, because one action cashes one mark. */
function sentences(c: ContentIndex, effects: readonly Effect[], aim: Aim): string[] {
  const out: string[] = [];
  const target = AIM[aim];
  const it = aim === 'allFoes' ? 'them' : 'it';
  const cashes = effects.filter((e) => e.op === 'cash');
  for (const e of effects) {
    const who = 'to' in e && e.to ? TO[e.to] : target;
    switch (e.op) {
      case 'cash': {
        if (e !== cashes[0]) break;
        const marks = cashes.map((x) => nameOf(c, 'mark', x.mark)).join(' or ');
        out.push(`Cashes in ${marks} for ${e.bonusPct} percent more.`);
        for (const line of sentences(c, e.then ?? [], aim)) out.push(`On a cash-in: ${line.charAt(0).toLowerCase()}${line.slice(1)}`);
        break;
      }
      case 'hit':
        out.push(`Loosens ${target} by ${e.power} percent of a basic move${e.hits && e.hits > 1 ? `, ${times(e.hits)}` : ''}.`);
        break;
      case 'steady': out.push(`Steadies ${who} by ${e.power} percent of a basic move.`); break;
      case 'cover': out.push(`Gives ${who} cover worth ${e.power} percent of a basic move ${rounds(e.turns)}.`); break;
      case 'mark': out.push(`Leaves ${it} ${nameOf(c, 'mark', e.mark)} ${rounds(e.turns)}.`); break;
      case 'status': out.push(`Puts ${nameOf(c, 'status', e.id)} on ${who} ${rounds(e.turns)}.`); break;
      case 'cleanse': {
        const what = { bother: 'every bother', boon: 'every boon', marks: 'every mark', weather: 'the weather', all: 'everything' }[e.tag] ?? e.tag;
        out.push(e.tag === 'weather' ? 'Clears the weather.' : `Clears ${what} from ${who}.`);
        break;
      }
      case 'focus': out.push(e.amount < 0 ? `Takes ${-e.amount} Focus from ${who}.` : `Gives ${who} ${e.amount} Focus.`); break;
      case 'tether': out.push(`Adds ${e.amount} Tether.`); break;
      case 'untie': out.push(`Unties ${e.n === 1 ? 'one Knot' : `${e.n} Knots`}.`); break;
      case 'redirect': out.push('Anything aimed at your partner this round comes to you instead.'); break;
      case 'decoy': out.push('Sets out a decoy that draws the next move this round.'); break;
      case 'delay': out.push(`Puts off what ${aim === 'allFoes' ? 'they plan' : `${target} plans`} by 1 round.`); break;
      case 'rally': out.push(`Stands a Frazzled partner up at ${e.pct} percent Poise.`); break;
      case 'weather': out.push(`Brings ${nameOf(c, 'weather', e.id)} ${rounds(e.turns)}.`); break;
      case 'if': {
        const when = condWords(c, e.cond);
        for (const line of sentences(c, e.then, aim)) out.push(when === 'always' ? line : `${cap(when)}: ${line}`);
        for (const line of sentences(c, e.else ?? [], aim)) out.push(`Otherwise: ${line}`);
        break;
      }
    }
  }
  return out;
}

/** The rules of a skill as whole sentences, made from the same data the engine runs. */
export function explainSkill(c: ContentIndex, skillId: Id): string[] {
  const s = c.skill(skillId);
  return sentences(c, s.effects, s.target);
}

/** The same for a bare list of effects, such as a Splice half. The aim is unknown, so it says "the target". */
export function explainEffects(c: ContentIndex, effects: readonly Effect[]): string[] {
  return sentences(c, effects, 'any');
}

const FOE_WHEN = (c: ContentIndex, cond: Cond): string => {
  switch (cond.k) {
    case 'always': return '';
    case 'selfPoiseBelow': return `Once under ${cond.pct} percent Tangle`;
    case 'partnerPoiseBelow': return `When a friend is under ${cond.pct} percent Tangle`;
    case 'foeCountAtLeast': return cond.n > 1 ? 'While both of you are up' : '';
    case 'focusAtLeast': return `When it has saved ${cond.n} or more Focus`;
    default: return cap(condWords(c, cond));
  }
};
/** Read from the Loose End's side, so "most tangled" is the hero with the most Poise left. */
const FOE_AIM: Record<Order['target'], string> = {
  mostTangled: 'whoever is freshest', leastTangled: 'whoever is wearier', threatening: 'whoever loosened it most',
  markedForMe: 'whoever it has its eye on', self: '', partner: 'a friend', sameAsPartner: 'the same one as its friend',
  mostFocus: 'whoever has the most Focus',
};

/** One order as a sentence. For a Loose End this is the rule card when nobody wrote one by hand. */
export function explainOrder(c: ContentIndex, o: Order, side: 'hero' | 'looseEnd'): string {
  if (side === 'hero') return describeOrder(o, c);
  const m = c.has('move', o.use) ? c.move(o.use) : undefined;
  const aim = m?.target === 'heroes' ? 'both of you' : m?.target === 'self' ? '' : FOE_AIM[o.target];
  const act = `${m?.name ?? o.use}${aim ? ` on ${aim}` : ''}`;
  const when = FOE_WHEN(c, o.when);
  return `${when ? `${when}: ` : ''}${act}.`;
}

const SHAPES: Record<string, string> = {
  oar: 'an oar', boathook: 'a boathook', 'barrel-lid': 'a barrel lid with a rope handle', ladle: 'a ladle', 'block-hook': 'a pulley block and hook',
  'heaving-line': 'a coil of rope', windsock: 'a striped windsock', 'lantern-pole': 'a small lantern on a pole', scarf: 'a scarf',
  gansey: 'a knit jumper', slicker: 'a rain jacket', apron: 'an apron', 'cork-vest': 'a cork vest', cloak: 'a short cloak',
  'brim-hat': 'a hat with a wide brim', pendant: 'a drop on a cord', pin: 'a round pin', bell: 'a small bell', compass: 'a pocket compass',
  letter: 'a folded note', pebble: 'a smooth stone with a pale band', ticket: 'a torn ticket stub', jar: 'a corked jar',
  glove: 'a knitted glove', mittens: 'a pair of mittens', slipper: 'a slipper with a bobble', boots: 'a pair of tall boots',
  doorknob: 'a round doorknob on its plate', cup: 'a tin cup', lamp: 'a small signal lamp', umbrella: 'an open umbrella',
  matchbox: 'a matchbox with one match', whistle: 'a whistle', screw: 'a short, thick screw', 'rope-end': 'a short length of rope',
};

/** What the picture of an item shows, from its art id `gear-<shape>-<tint>`; undefined for a shape without words. */
export function itemShape(art: Id): string | undefined {
  const shape = art.replace(/^gear-/, '').replace(/-[a-z]+$/, '');
  return Object.hasOwn(SHAPES, shape) ? SHAPES[shape] : undefined;
}

/** A text description for anything this kit's data can be drawn as. Falls back to the name, never to nothing. */
export function altText(c: ContentIndex, kind: 'looseEnd' | 'item' | 'mark' | 'npc' | 'material', id: Id): string {
  const look = c.line(`look-${id}`);
  if (look) return look;
  switch (kind) {
    case 'mark': {
      const m = c.get<MarkDef>('mark', id);
      return m ? `${m.name}: ${m.shape}` : id;
    }
    case 'item': {
      const i = c.get<ItemBaseDef>('item', id);
      const shape = i && itemShape(i.art);
      return i ? (shape ? `${i.name}: ${shape}` : i.name) : id;
    }
    case 'npc': {
      const n = c.get<NpcDef>('npc', id);
      return n ? `${n.name}, ${n.species ? `a ${n.species}, ` : ''}${n.role}` : id;
    }
    case 'material': {
      const m = c.get<MaterialDef>('material', id);
      return m ? `${m.name}, in a tied sack` : id;
    }
    case 'looseEnd': return (c.get<LooseEndDef>('looseEnd', id) ?? c.get<SnarlDef>('snarl', id))?.name ?? id;
  }
}

const BEHAVIORS: Record<Behavior, { rule: string; answer: string }> = {
  'repeat-lock': {
    rule: 'Ties your moves in a loop: next round you repeat this one.',
    answer: 'Pick something worth repeating, or have your partner clear it.',
  },
  'flees-unless-cornered': {
    rule: 'Wanders off at the end of round 3 unless both of you have reached for it in one round.',
    answer: 'Both of you reach for it in the same round. Then it stays, and loosens a quarter faster.',
  },
  mimic: {
    rule: 'Says your last skill back at you, slightly wrong, at 60 percent.',
    answer: 'Use small setups on it. Save the big moves for the others.',
  },
  weather: {
    rule: 'Changes the weather.',
    answer: 'Play to the upside of the weather. A Weatherhand can clear it.',
  },
  cling: {
    rule: 'Holds on to one of you. Only the other can coax it off.',
    answer: 'The free one reaches for it. The held one works elsewhere.',
  },
  dawdle: {
    rule: 'Pushes one move to the next round.',
    answer: 'Give the setup to whoever it is not eyeing. Swift skills land before it acts.',
  },
  adapts: {
    rule: 'Shrugs off whatever loosened it last, at half effect.',
    answer: 'Change skills and take turns.',
  },
  fuse: {
    rule: 'Counts down three rounds to a loud, harmless commotion.',
    answer: 'Settle it first, or untie its one Knot. Any mark will do.',
  },
};

/** What a Loose End behavior does, and what the two of you can do about it. */
export function behaviorRules(b: Behavior): { rule: string; answer: string } {
  return { ...BEHAVIORS[b] };
}
