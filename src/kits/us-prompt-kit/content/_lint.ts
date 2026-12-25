// The content linter (spec section 6.8). content.test.ts runs it over every pack; a finding fails the tests.
import { GUESSABLE_FORMS } from '../answers';
import { TOKENS, tokensIn } from '../text';
import { TOPIC_DEFAULT, isTopicTag, topicHits } from '../topics';
import type { Pack, Prompt, TopicTag } from '../types';
import type { PackDef } from './_author';
import { PACKS, PREFIX, prefixOf } from './packs';

export interface Finding { id: string; rule: string; detail: string }

const BANNED: [RegExp, string][] = [
  [/\b(husband|wife|hubby|wifey|spouse|boyfriend|girlfriend|fianc[ée]e?|wedding|honeymoon|married|marriage)s?\b/i, 'assumes a relationship shape'],
  [/\b(wine|beer|cocktail|drunk|tipsy|hangover|pub)s?\b/i, 'assumes drinking'],
  [/\byour ex\b|\bexes\b|\bcheat\w*|\bbetray\w*|\bbreak(?:ing)? up\b|\bbroke up\b|\bdivorce\w*|\bleave me\b/i, 'past partners, betrayal or break-up'],
  [/\bannoy\w*|\birritat\w*|\bbad habits?\b|\bworst thing about\b|\bpet peeves?\b|\bshould (?:stop|change)\b/i, 'fishes for criticism'],
  [/\brank(?:s|ed|ing)?\b|\brate (?:me|us|your partner)\b|\bout of (?:10|ten)\b|\bbetter than\b|\bcompared to\b/i, 'ranking, rating or comparison'],
  [/\bat least \w+ (?:words|sentences)\b/i, 'minimum length demand'],
];
const ABSOLUTES = /\b(always|never)\b/gi;

const OPTION_COUNT: Record<string, [number, number] | null> = {
  'pick-one': [3, 5], 'pick-many': [4, 8], 'this-or-that': [2, 2], emoji: [6, 12],
};

function allText(p: Prompt): string[] {
  return [p.text, ...(p.options ?? []), p.why ?? '', p.slider?.left ?? '', p.slider?.right ?? '', ...p.askMore].filter(Boolean);
}

/** Lint one pack file against its line in the pack index. */
export function lintPack(def: PackDef, index: readonly Pack[] = PACKS): Finding[] {
  const out: Finding[] = [];
  const add = (id: string, rule: string, detail: string) => out.push({ id, rule, detail });
  const meta = index.find((p) => p.id === def.pack.id);
  if (!meta) { add(def.pack.id, 'pack', 'not in the pack index'); return out; }
  const prefix = prefixOf(meta.id) ?? '??';
  const idRe = new RegExp(`^${prefix}-\\d{3}$`);
  const seen = new Set<string>();
  const [lo, hi] = meta.depths;

  for (const p of def.prompts) {
    const note = def.notes[p.id] ?? { handAsk: false, lintOk: [], extraKeys: [] };
    const ok = (word: string) => note.lintOk.includes(word.toLowerCase());
    if (seen.has(p.id)) add(p.id, 'id', 'duplicate id');
    seen.add(p.id);
    if (!idRe.test(p.id)) add(p.id, 'id', `must match ${prefix}-NNN`);
    if (p.pack !== meta.id || PREFIX[p.id.slice(0, 2)] !== meta.id) add(p.id, 'pack', 'listed under the wrong pack');

    // text
    if (p.text.length < 12 || p.text.length > 160) add(p.id, 'text', `length ${p.text.length} outside 12-160`);
    if (p.form === 'finish') { if (!p.text.endsWith('…')) add(p.id, 'text', 'a finish prompt must end in "…"'); }
    else if (!/[?.…]$/.test(p.text)) add(p.id, 'text', 'must end in "?", "." or "…"');
    for (const t of tokensIn(p.text)) {
      if (!(TOKENS as readonly string[]).includes(t)) add(p.id, 'token', `unknown token {${t}}`);
    }
    for (const extra of [...(p.options ?? []), p.why ?? '', ...p.askMore]) {
      if (/\{\w+\}/.test(extra) && !/^\{partner\}|\{partner\}/.test(extra)) add(p.id, 'token', 'only {partner} may appear outside the text');
    }
    const usesMemory = p.text.includes('{memory}');
    if (usesMemory && meta.id !== 'memory-my-side') add(p.id, 'token', '{memory} outside memory-my-side');
    if (!usesMemory && meta.id === 'memory-my-side') add(p.id, 'token', 'memory-my-side text must use {memory}');

    // depth and topics
    if (![1, 2, 3, 4].includes(p.depth) || p.depth < lo || p.depth > hi) add(p.id, 'depth', `depth ${p.depth} outside ${lo}-${hi}`);
    if (p.depth === 4 && meta.kind !== 'deck') add(p.id, 'depth', 'Dive outside a deck');
    if (p.topics.length > 2) add(p.id, 'topics', 'more than 2 tags');
    for (const t of p.topics) if (!isTopicTag(t)) add(p.id, 'topics', `invalid tag ${String(t)}`);
    if (new Set(p.topics).size !== p.topics.length) add(p.id, 'topics', 'repeated tag');
    if (meta.needs && !p.topics.includes(meta.needs)) add(p.id, 'needs', `missing the pack's tag ${meta.needs}`);

    // form shape
    const range = OPTION_COUNT[p.form];
    const n = p.options?.length ?? 0;
    if (p.form === 'photo') add(p.id, 'form', 'photo prompts are not in v1');
    if (!['text', 'finish', 'pick-one', 'pick-many', 'this-or-that', 'slider', 'emoji', 'photo'].includes(p.form)) add(p.id, 'form', `unknown form ${p.form}`);
    if (p.form === 'text' || p.form === 'finish' || p.form === 'slider') { if (p.options) add(p.id, 'form', `options on ${p.form}`); }
    else if (p.form === 'emoji') { if (p.options && range && (n < range[0] || n > range[1])) add(p.id, 'form', `emoji palette of ${n}`); }
    else if (range && (n < range[0] || n > range[1])) add(p.id, 'form', `${p.form} needs ${range[0]}-${range[1]} options, has ${n}`);
    if (p.options && new Set(p.options).size !== n) add(p.id, 'form', 'repeated option');
    for (const o of p.options ?? []) if (o.length < 1 || o.length > 60) add(p.id, 'form', `option length ${o.length}`);
    if (p.form === 'slider') {
      if (!p.slider || !p.slider.left || !p.slider.right) add(p.id, 'form', 'slider without labels');
      else if (p.slider.left.length > 24 || p.slider.right.length > 24) add(p.id, 'form', 'slider label over 24 characters');
    } else if (p.slider) add(p.id, 'form', 'slider labels on a non-slider');
    if (note.extraKeys.length > 0) add(p.id, 'form', `unknown key ${note.extraKeys.join(', ')}`);
    if ('spicy' in (p as unknown as Record<string, unknown>)) add(p.id, 'form', 'spicy is not built in v1');

    // chips and time
    if (p.askMore.length < 2 || p.askMore.length > 3) add(p.id, 'ask', `${p.askMore.length} chips (need 2-3)`);
    for (const chip of p.askMore) if (chip.length > 40 || chip.length < 3) add(p.id, 'ask', `chip length ${chip.length}`);
    if (p.secs < 10 || p.secs > 300) add(p.id, 'secs', `secs ${p.secs} outside 10-300`);

    // flags
    if (p.echoable && p.depth >= 3) add(p.id, 'flags', 'echoable at depth 3 or deeper');
    if (p.guessable && !GUESSABLE_FORMS.includes(p.form)) add(p.id, 'flags', `guessable on ${p.form}`);
    if (p.closer && (p.depth > 2 || p.secs > 60)) add(p.id, 'flags', 'a closer must be depth <= 2 and at most 60 seconds');
    if (p.depth >= 3 && !p.why) add(p.id, 'why', 'depth 3 or deeper needs a why line');
    if (p.depth >= 3 && !note.handAsk) add(p.id, 'ask', 'depth 3 or deeper needs hand-written chips');
    if (p.why && (p.why.length < 12 || p.why.length > 140)) add(p.id, 'why', `why length ${p.why.length}`);

    // topic leaks
    const leakText = [p.text, ...(p.options ?? []), p.why ?? ''].join(' \n ');
    for (const hit of topicHits(leakText)) {
      if (!p.topics.includes(hit.tag) && !ok(hit.word)) add(p.id, 'topic-leak', `"${hit.word}" suggests ${hit.tag}`);
    }

    // banned words
    for (const piece of allText(p)) {
      for (const [re, why] of BANNED) {
        const m = re.exec(piece);
        if (m) add(p.id, 'banned', `"${m[0]}": ${why}`);
      }
      if (p.depth >= 2) {
        for (const m of piece.matchAll(ABSOLUTES)) if (!ok(m[0])) add(p.id, 'banned', `"${m[0]}" at depth ${p.depth}`);
      }
    }
  }

  // pack-level rules
  if (def.prompts.length !== meta.count) add(meta.id, 'volume', `${def.prompts.length} prompts, the index says ${meta.count}`);
  if (def.pack.depths[0] !== lo || def.pack.depths[1] !== hi) add(meta.id, 'depth', `range ${def.pack.depths.join('-')}, the index says ${lo}-${hi}`);
  if (meta.kind === 'deck') {
    const closers = def.prompts.filter((p) => p.closer).length;
    if (closers < 6) add(meta.id, 'mix', `${closers} closers (need 6)`);
    for (let d = lo; d <= hi; d++) {
      const c = def.prompts.filter((p) => p.depth === d).length;
      if (c < 6) add(meta.id, 'mix', `${c} cards at depth ${d} (need 6)`);
    }
  }
  if (meta.id === 'checkin-close' && def.prompts.some((p) => !p.closer)) add(meta.id, 'mix', 'every closing prompt must be a closer');
  if (meta.id === 'checkin-ask' && def.prompts.filter((p) => p.depth === 2).length < 4) add(meta.id, 'mix', 'needs at least 4 prompts of depth 2');
  if (meta.id === 'deck-across-the-water') {
    if (def.prompts.some((p) => !p.apartOk)) add(meta.id, 'mix', 'every card must be apartOk');
    if (def.prompts.filter((p) => !p.sameRoomOk).length * 2 <= def.prompts.length) add(meta.id, 'mix', 'most cards should not be sameRoomOk');
  }
  if (meta.id === 'daily-swim' && def.prompts.some((p) => !p.why)) add(meta.id, 'mix', 'every daily Swim prompt needs a why');
  return out;
}

const SENSITIVE: TopicTag[] = ['kids', 'faith', 'health', 'intimacy'];

/** Cross-pack rules: the exact volumes and every "required mix" line of spec section 6.1. */
export function lintAll(defs: readonly PackDef[], index: readonly Pack[] = PACKS): Finding[] {
  const out: Finding[] = [];
  const add = (rule: string, detail: string) => out.push({ id: '*', rule, detail });
  const ids = new Set<string>();
  for (const def of defs) for (const p of def.prompts) {
    if (ids.has(p.id)) add('id', `duplicate id ${p.id} across packs`);
    ids.add(p.id);
  }
  for (const meta of index) if (!defs.some((d) => d.pack.id === meta.id)) add('volume', `pack ${meta.id} is missing`);

  const ofKind = (kind: string) => defs.filter((d) => index.find((m) => m.id === d.pack.id)?.kind === kind).flatMap((d) => d.prompts);
  const byId = (id: string) => defs.find((d) => d.pack.id === id)?.prompts ?? [];
  const daily = ofKind('daily');
  const want: [string, number][] = [['daily', 420], ['deck', 484], ['check-in', 40], ['memory', 80]];
  for (const [kind, n] of want) if (ofKind(kind).length !== n) add('volume', `${ofKind(kind).length} ${kind} prompts (need ${n})`);
  const total = defs.reduce((sum, d) => sum + d.prompts.length, 0);
  if (total !== 1024) add('volume', `${total} prompts in total (need 1024)`);
  const decks = index.filter((m) => m.kind === 'deck');
  if (decks.length !== 12) add('volume', `${decks.length} decks (need 12)`);
  for (const d of decks) if (d.count < 36 || d.count > 48) add('volume', `${d.id} has ${d.count} cards (36-48)`);

  const share = (list: Prompt[], test: (p: Prompt) => boolean) => (list.length === 0 ? 0 : list.filter(test).length / list.length);
  if (share(byId('daily-splash'), (p) => p.form === 'text') > 0.5) add('mix', 'daily-splash is more than 50% text');
  if (share(byId('daily-wade'), (p) => p.form === 'text') > 0.7) add('mix', 'daily-wade is more than 70% text');
  if (daily.filter((p) => p.guessable).length < 60) add('mix', `${daily.filter((p) => p.guessable).length} guessable daily prompts (need 60)`);
  if (daily.filter((p) => p.echoable).length < 150) add('mix', `${daily.filter((p) => p.echoable).length} echoable daily prompts (need 150)`);
  if (share(daily, (p) => p.apartOk) < 0.9) add('mix', 'fewer than 90% of daily prompts are apartOk');
  const open = daily.filter((p) => p.topics.every((t) => TOPIC_DEFAULT[t])).length;
  if (open < 300) add('mix', `${open} daily prompts without a default-off tag (need 300)`);

  const all = defs.flatMap((d) => d.prompts);
  for (const tag of SENSITIVE) {
    const n = all.filter((p) => p.topics.includes(tag)).length;
    if (n < 8 || n > 12) add('mix', `${n} prompts tagged ${tag} (roughly 8-12)`);
  }
  const light = defs.flatMap((d) => d.prompts.filter((p) => p.depth <= 2).map((p) => d.notes[p.id]?.handAsk === true));
  const hand = light.filter(Boolean).length;
  if (hand * 3 < light.length) add('mix', `${hand} of ${light.length} light prompts have hand-written chips (need a third)`);
  return out;
}
