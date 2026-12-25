// Topic tags: labels, default switches, and the keyword map behind suggestTopics and the content linter
// (spec sections 4.3 and 6.7). Pure.
import type { TopicTag } from './types';

export const TOPICS: Record<TopicTag, { label: string; emoji: string; blurb: string; sensitive: boolean }> = {
  family: { label: 'Family', emoji: '🌳', blurb: 'Family of origin, growing up, relatives', sensitive: false },
  money: { label: 'Money', emoji: '🪙', blurb: 'Spending, saving, what money means', sensitive: false },
  kids: { label: 'Kids, or not', emoji: '🧸', blurb: 'Children or no children, parenting', sensitive: true },
  faith: { label: 'Faith & meaning', emoji: '🕯️', blurb: 'Belief, spirituality, meaning', sensitive: true },
  health: { label: 'Health & body', emoji: '🩺', blurb: 'Physical and mental health, the body', sensitive: true },
  intimacy: { label: 'Closeness', emoji: '💞', blurb: 'Affection, romance, touch', sensitive: true },
  work: { label: 'Work & days', emoji: '🧰', blurb: 'Jobs, study, ambition, how days are spent', sensitive: false },
  future: { label: 'The future', emoji: '🧭', blurb: 'Plans, dreams, where life is heading', sensitive: false },
  home: { label: 'Home', emoji: '🏡', blurb: 'Home life, routines, sharing space', sensitive: false },
};

/** A switch nobody has touched counts as this (spec section 4.3). */
export const TOPIC_DEFAULT: Record<TopicTag, boolean> = {
  family: false, money: false, kids: false, faith: false, health: false, intimacy: false,
  work: true, future: true, home: true,
};

export const TOPIC_ORDER: TopicTag[] = ['work', 'future', 'home', 'family', 'money', 'kids', 'faith', 'health', 'intimacy'];

// Keyword patterns. A trailing * means "any word starting with this"; otherwise the word (or phrase) itself,
// optionally followed by s, es or 's. Matching is case-insensitive and starts at a word boundary.
const KEYWORDS: Record<TopicTag, string[]> = {
  family: ['mom', 'mum', 'dad', 'mother', 'father', 'parent', 'sibling', 'brother', 'sister', 'in-law', 'grandparent*',
    'grandma', 'grandpa', 'grew up', 'growing up', 'childhood', 'relatives', 'cousin', 'aunt', 'uncle'],
  money: ['money', 'salary', 'wages', 'debt', 'rent', 'mortgage', 'afford*', 'savings', 'budget*', 'income', 'loan',
    'paycheck', 'bank account'],
  kids: ['kids', 'children', 'baby', 'babies', 'pregnan*', 'parenthood', 'raise a family', 'parenting'],
  faith: ['faith', 'pray*', 'god', 'church', 'temple', 'mosque', 'synagogue', 'spiritual*', 'religio*', 'afterlife'],
  health: ['diagnos*', 'illness', 'therapy', 'therapist', 'medication', 'weight', 'diet', 'mental health', 'doctor',
    'chronic'],
  intimacy: ['kiss*', 'cuddl*', 'touch*', 'romance', 'romantic', 'desire', 'bedroom', 'sex', 'sexy'],
  work: ['job', 'boss', 'career', 'office', 'cowork*', 'colleague', 'promotion', 'workplace', 'coworker'],
  home: ['chores', 'housework', 'landlord', 'our place', 'move in', 'tidy', 'tidying', 'roommate', 'housemate'],
  future: ['retire', 'retirement', 'five years', 'ten years', 'someday', 'move abroad'],
};

function compile(kw: string): RegExp {
  const stem = kw.endsWith('*');
  const body = (stem ? kw.slice(0, -1) : kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  return new RegExp(stem ? `\\b${body}\\w*` : `\\b${body}(?:s|es|'s|’s)?(?![\\w-])`, 'gi');
}

const COMPILED: [TopicTag, RegExp[]][] = (Object.keys(KEYWORDS) as TopicTag[]).map((tag) => [tag, KEYWORDS[tag].map(compile)]);

/** Every keyword hit in a text: which tag and the exact words matched (lower-cased). Used by the linter. */
export function topicHits(text: string): { tag: TopicTag; word: string }[] {
  const out: { tag: TopicTag; word: string }[] = [];
  for (const [tag, patterns] of COMPILED) {
    for (const re of patterns) {
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) out.push({ tag, word: m[0].toLowerCase() });
    }
  }
  return out;
}

/** Keyword hints for the composer and the linter: the tags a text seems to touch, in TOPIC_ORDER, at most 2. */
export function suggestTopics(text: string): TopicTag[] {
  const counts = new Map<TopicTag, number>();
  for (const hit of topicHits(text)) counts.set(hit.tag, (counts.get(hit.tag) ?? 0) + 1);
  return TOPIC_ORDER.filter((t) => counts.has(t))
    .sort((a, b) => (counts.get(b)! - counts.get(a)!) || TOPIC_ORDER.indexOf(a) - TOPIC_ORDER.indexOf(b))
    .slice(0, 2);
}

export function isTopicTag(value: unknown): value is TopicTag {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(TOPICS, value);
}
