import type * as Helpers from './helpers';
import type * as Sentences from './sentences';

/** Everything that answers questions about an index. */
type Kit = typeof Helpers & Omit<typeof Sentences, 'itemShape'>;
let kit: Kit | undefined;

/** Called by `core/index.ts` as it loads. The code below travels in the core chunk, because without that data it has nothing to say. */
export function provide(k: Kit): void {
  kit = k;
}

/** A synchronous front door for one of those functions. Whoever holds a `ContentIndex` has loaded the core already. */
const late = <K extends keyof Kit>(name: K): Kit[K] =>
  ((...args: unknown[]) => {
    if (!kit) throw new Error(`rpg-content: ${name} needs the core. Call it once useContent is ready.`);
    return (kit[name] as (...a: unknown[]) => unknown)(...args);
  }) as Kit[K];

/** Skills a hero of this Calling knows at this level: the base ones, plus one Path's when `path` is given. */
export const knownSkillsAt = /*#__PURE__*/ late('knownSkillsAt');
/** Up to four known skills, in the Calling's own order of preference. */
export const defaultLoadout = /*#__PURE__*/ late('defaultLoadout');
/** The Standing Orders for a hero whose owner never wrote any. A fresh copy each time. */
export const defaultOrders = /*#__PURE__*/ late('defaultOrders');
/** The three Pair Knacks offered at a tier. The same on both phones, whoever is named first. */
export const offerKnacks = /*#__PURE__*/ late('offerKnacks');
/** "Fairwind Tonic": the opener's fragment, then the finisher's. */
export const spliceName = /*#__PURE__*/ late('spliceName');
/** Twins with one half on each hero. */
export const twinActive = /*#__PURE__*/ late('twinActive');
/** One exchange that suits both heroes' Temperaments. The same on both phones for the same seed and key. */
export const pickBanter = /*#__PURE__*/ late('pickBanter');
/** What a Loose End behavior does, and what the two of you can do about it. */
export const behaviorRules = /*#__PURE__*/ late('behaviorRules');
/** The rules of a skill as whole sentences, made from the same data the engine runs. */
export const explainSkill = /*#__PURE__*/ late('explainSkill');
/** The same for a bare list of effects, such as a Splice half. The aim is unknown, so it says "the target". */
export const explainEffects = /*#__PURE__*/ late('explainEffects');
/** One order as a sentence. For a Loose End this is the rule card when nobody wrote one by hand. */
export const explainOrder = /*#__PURE__*/ late('explainOrder');
/** A text description for anything this kit's data can be drawn as. Falls back to the name, never to nothing. */
export const altText = /*#__PURE__*/ late('altText');
