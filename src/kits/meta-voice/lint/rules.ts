// The copy rules as data (spec 4.15). Patterns run with the `u` flag on lower-cased, normalised text.
// `{p}` stands for a person, `{o}` for an otter. No lookbehind and no named groups: older iOS lacks them.
import type { CopyRule, ShapeRule } from '../types';

const P = '\\{p\\}';
/** What a partner may be the subject of in a notification: a finished, generous act. */
export const GIFT = 'left|sent|made|wrote|added|played|finished|started|picked|saved|drew|shared|answered|opened|' +
  'chose|tucked|gave|wrapped|found|pinned|planned|took|moved|sealed|replied|invited|waved|chirped|cooed|' +
  'chuckled|whistled|ticked|built|planted|cleared|joined|set|named|dressed|decorated|rolled|dealt|solved|' +
  'hid|guessed|cheered|reacted|sketched|packed|returned|completed|placed|scored|landed|launched|squeezed|' +
  'held|updated|booked|logged|voted|suggested';

/** Obligation: "you must", "you should". Skipped for game rules (a `rules` or `howto` segment). */
export const OBLIGATION = `\\byou (really )?(should|need to|must|have to|ought to)\\b|\\byou're supposed to\\b`;

/** Every rule but `shouting`, which looks at the text before it is lower-cased (lintCopy.ts). */
export const RULES: Record<Exclude<CopyRule, 'shouting'>, string[]> = {
  guilt: [
    `\\byou (still )?(haven't|have not|havent|didn't|did not|didnt|never|forgot|missed|skipped|ignored|neglected|abandoned)\\b`,
    `\\b(don't|do not|dont) (forget|miss)\\b`,
    OBLIGATION,
    `(\\b(we|i|it|they|everyone|otters?|the cove|the raft)|\\{o\\}) (really |already |all )?miss(es|ed)? you\\b|\\bmissing you already\\b`,
    `\\b(is|are|was|were|looks?|feels?|seems?|getting|got) (so |very |really |a bit |a little )?(sad|lonely|hungry|starving|neglected|abandoned|upset|disappointed|heartbroken|worried)\\b`,
    `\\b(sulk\\w*|starv\\w*|neglect\\w*|disappoint\\w*|let(ting)? (them|${P}|us|me|your otter) down)\\b`,
    `\\bwhere (have|did) you (been|go)\\b|\\blong time no see\\b|\\bfinally back\\b|\\bback at last\\b|\\bit's been (a while|too long|ages)\\b|\\bwe thought you\\b`,
    `\\b(shame on|guilty|lazy|slacking|falling behind|behind on|you owe|overdue|failed to)\\b`,
    `\\byou('ll| will| could| might) lose\\b|\\babout to lose\\b|\\bdon't lose\\b|\\byou (lose|lost|failed)\\b|\\bbefore it's too late\\b`,
  ],
  'blame-partner': [
    `${P}('s| is| has)? (still |just )?(hasn't|has not|hasnt|haven't|didn't|did not|didnt|never|forgot|won't|will not|isn't|is not|refused|ignored|missed|skipped|declined|rejected|ghosted)\\b`,
    `${P} (is|are|was) (still |always |already )?(waiting|behind|late|slow|away again|too busy|busy|ignoring|holding)\\b`,
    `\\bwaiting (on|for) ${P}|\\bstill waiting\\b|\\bblocked (by|until)\\b`,
    `\\b(until|once|when|whenever|after|as soon as) ${P} (answers|plays|joins|finishes|responds|replies|moves|does|gets|catches|shows|bothers|wakes)\\b`,
    `\\b(because of|blame|depends on|up to|needs?) ${P}\\b|${P}'s fault\\b`,
    `\\b(more|less|fewer|better|worse|faster|slower|further|ahead) (than|of) ${P}|${P} did (more|less|fewer)\\b`,
    `\\b(beat|crushed|destroyed|defeated|thrashed|schooled) ${P}|${P} (lost|failed|gave up|quit|resigned|forfeited)\\b`,
    `\\b(remind|tell|ask|get|make|push|poke) ${P} to\\b|\\bhurry ${P}`,
  ],
  'streak-shame': [
    `\\b(lose|lost|losing|broke|broken|break|breaking|reset|ended|end|over|gone|at risk|in danger|save|keep|protect|rescue|repair|restore|about to)\\b[^.]{0,30}\\bstreak`,
    `\\bstreak\\b[^.]{0,30}\\b(lost|broken|broke|reset|ended|ends|over|gone|at risk|in danger|expires?|alive|going|dies?|died)\\b`,
    `\\b(back to|start(ing|ed)? (again )?(from|at)) (zero|0|day (one|1)|square one|scratch)\\b|\\bstart(ing)? over\\b|\\bbreak the chain\\b|\\bdon't break\\b`,
    `\\bmissed (a|one|\\d+|several|some) days?\\b|\\bmissed yesterday\\b|\\bdays? missed\\b|\\b\\d+ days? (since|without|away|gone)\\b|\\b(it's|it has|its) been \\d+ days?\\b|\\bhaven't [^.]{0,30} in \\d+ days?\\b`,
    `\\byou (were|had been) on a roll\\b|\\b(perfect )?(week|month|record|run) (lost|ruined|broken)\\b|\\b(only|just) \\d ?(of|out of|/) ?7\\b`,
  ],
  gendered: [
    `\\b(husband|wife|wives|hubby|wifey|boyfriend|girlfriend|bf|gf|fianc[eé]e?|bride|groom|spouse|newlyweds?|mrs?\\.?|sir|madam|ma'am|ladies|lady|gentlem[ae]n|mankind|manpower|man up|his and hers)\\b`,
    `\\b(he|she|him|her|his|hers|himself|herself|he's|she's|he'll|she'll|he'd|she'd)\\b`,
    `\\b(guys|dudes?|bros?)\\b`,
    `[\\u{1F46B}-\\u{1F46D}\\u{1F491}\\u{1F48F}\\u{1F935}\\u{1F470}\\u{1F478}\\u{1F934}]`,
  ],
  clinical: [
    `\\b(diagnos\\w+|disorders?|symptoms?|prescri\\w+|medication|dosage|clinical\\w*|therapy|therapeutic|therapists?|mental illness|relapse|trauma\\w*|narcissis\\w+|codependen\\w+|attachment styles?|love languages?|adhd|ocd|ptsd|bipolar)\\b`,
    `\\b(proven|scientifically|guaranteed?|studies show|research (shows|proves)|science says|experts (say|agree)|doctors? recommends?)\\b`,
    `\\b(will|can) (fix|save|cure|repair|heal) your (relationship|marriage|anxiety|stress|mood|sleep)\\b|\\b(treats?|cures?|reduces?|lowers?|eliminates?|relieves?|boosts?) (your )?(anxiety|stress|depression|insomnia|cortisol|blood pressure|serotonin|dopamine)\\b`,
    `\\b(relationship|compatibility|communication|intimacy|love) (score|grade|rating|health|quiz result)\\b|\\b\\d{1,3} ?% ?(compatible|match|in sync)\\b`,
  ],
  countdown: [
    `\\b\\d{1,2}:\\d{2}(:\\d{2})? ?(left|remaining|to go)\\b|\\b(ends?|expires?|closes?|disappears?|vanishes|resets?) in\\b|\\bin \\d{1,2}:\\d{2}:\\d{2}\\b`,
    `\\b(only |just )?\\d+ ?(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?|days?) (left|remaining|to go)\\b`,
    `\\b(last chance|hurry|act now|limited time|today only|while (it|stocks?|supplies) lasts?|before (it's|it is|they're|they are) gone|running out|ends (soon|today|tonight|tomorrow)|expir\\w+|time is running|miss out|final (hours?|days?))\\b`,
  ],
  confirmshame: [
    `^(no|nah|nope)[,.!]? (thanks?[,.!]? )?(i|i'm|i'd|i'll|we|we'd|we'll)\\b`,
    `^i (don't|do not|dont) (want|care|like|need|love)\\b|^i('d| would) rather (not|be|stay|miss)\\b|^i (hate|give up|prefer (being|to be|to stay))\\b|^(maybe|skip),? (and|i'll) (miss|lose)\\b`,
    `\\bare you sure you (don't|do not) (want|love|care)\\b`,
  ],
  surveillance: [
    `\\blast (seen|active|online)\\b|\\b(active|online|seen|here) \\d+ ?(s|m|min|mins|minutes?|h|hrs?|hours?|days?) ago\\b|\\b(was|were) (online|active|here) (at|until|for)\\b`,
    `\\b(read|seen|opened|viewed) (at|on) \\d|\\b(has |have )?(read|seen|viewed) your\\b|\\bread receipts?\\b|\\bseen by\\b|${P} (has )?(read|saw|viewed|seen) `,
    `\\b(track|monitor|watch|spy on|check up on|keep tabs on|keep an eye on)\\w* (${P}|your partner's|their (activity|location|time|phone))|\\bactivity log\\b|\\bscreen time\\b|\\blocation\\b|\\bwhereabouts\\b|\\bwhere ${P} is\\b`,
    `${P} (spent|was on|has been on|used|played for) (\\w+ )?\\d+ ?(m|min|mins|minutes?|h|hrs?|hours?)\\b|\\bsee (what|when|where|how (long|often|much)) ${P}|${P}'s (activity|history|usage|last)\\b|\\btime spent\\b`,
  ],
};

/** Also flagged as `confirmshame` on buttons (keys with a `btn` segment). */
export const BUTTON_SHAME = `\\b(miss out|lose|sad|boring|lonely|alone|sorry|regret|worse|give up)\\b`;

/** Also flagged as `guilt` in nudge mode: a notification never asks for an account. */
export const ACCOUNTING = `^(did you|have you|haven't you|why (haven't|didn't) you|are you still)\\b`;

/** Reassurance ("Paths never expire. Nothing resets.") is blanked out before guilt, streak and countdown run. */
export const REASSURANCE =
  `\\b(never|nothing|doesn't|won't) (ever )?(expires?|runs? out|resets?|decays?|breaks?|is lost|are lost|gets? lost|goes? away)\\b` +
  `|\\bno (timers?|countdowns?|deadlines?|streaks?)\\b`;

/** Words of four or more capitals that are not shouting. */
export const ACRONYMS: readonly string[] = ['RSVP'];

/** Issues are reported in this order within a key. */
export const RULE_ORDER: readonly CopyRule[] = [
  'guilt', 'blame-partner', 'streak-shame', 'gendered', 'clinical', 'countdown', 'shouting', 'confirmshame', 'surveillance',
];
export const SHAPE_ORDER: readonly ShapeRule[] = [
  'too-long', 'placeholder', 'solo-missing', 'calm-tone', 'stored-pov', 'glossary',
];

/** These can never be waived on a notification or nudge key. */
export const HARD_RULES: readonly (CopyRule | ShapeRule)[] = [
  'guilt', 'blame-partner', 'streak-shame', 'confirmshame', 'surveillance',
];

/** How to fix it, in one line. Shown beside every issue. */
export const RULE_HINT: Readonly<Record<CopyRule | ShapeRule, string>> = Object.freeze({
  guilt: 'Say what arrived, not what was not done.',
  'blame-partner': "A partner's name may only sit beside a finished, generous act. Try 'we' or 'you've both'.",
  'streak-shame': 'Use Together Days. Nothing here can be lost.',
  gendered: "Use the display name, 'your partner' or 'you two', and singular they.",
  clinical: "Hedge it: 'may help', 'many people find'. No conditions, no scores for people.",
  countdown: 'Show a date or a clock time with dateLabel or whenLabel.',
  shouting: "Sentence case, and at most one '!'. Notifications have none.",
  confirmshame: 'Use LABEL.notNow.',
  surveillance: 'Never report when or how long a partner was here.',
  'too-long': 'Cut it to the limit in LIMITS. Placeholders count at their usual length.',
  placeholder: 'Use {name}, {Name} or {n|one|many}. Only {their}, {them} and {theirs} exist as pronouns.',
  'solo-missing': "Add a '.solo' sibling that does not name the partner.",
  'calm-tone': "Plain words here: no '!', no emoji, and no rewards on calm screens.",
  'stored-pov': "Both partners read this later: use a name or 'we', and no 'today'.",
  glossary: 'Write the term exactly as it stands in GLOSSARY.',
});
