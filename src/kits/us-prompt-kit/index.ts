// us-prompt-kit — the deck of cards behind every question Otter Half asks a couple.
// This file is the kit's ONLY public entry (spec section 3). Re-exports only; see README.md.

export type {
  MemberId, LocalDay, PromptWho, Depth, DialDepth, AnswerForm, TopicTag, PackKind, Setting, Prompt, Pack,
  AnswerValue, DealOptions, SessionOptions, EchoSource, DealRef, DealtCard, Deal, CustomPrompt,
} from './types';

// 3.1 constants
export { DEPTHS, FORMS_V1, renderText } from './text';
export { TOPICS, suggestTopics } from './topics';

// 3.2 content
export { listPacks, listPrompts, packAvailability } from './local';
export { prepare, getPrompt, loadPrompt } from './store';
export { useReady } from './hooks';
export { isHeavy } from './consent';

// 3.3 consent
export { useDepthDial, useTopicSwitches, useDivePact } from './hooks';
export { allowedForMe } from './local';

// 3.4 dealing
export { slotOf } from './deals';
export { useDeal } from './use-deal';
export { dealOne, dealSession, swap, markSeen, retire, unretire } from './local';
export { useRetired } from './hooks';

// 3.5 couple-written prompts and echoes
export { useCustomPrompts } from './hooks';
export { pickEcho } from './local';

// 3.6 answers
export { emptyAnswer, isComplete, summarize, compareGuess } from './answers';

// 3.7 components
export { PromptCard } from './ui/PromptCard';
export { AnswerInput } from './ui/AnswerInput';
export { AnswerView, AnswerPairView } from './ui/AnswerView';
export { DepthBadge } from './ui/DepthBadge';
export { DepthDial } from './ui/DepthDial';
export { TopicSwitches } from './ui/TopicSwitches';
export { DivePact } from './ui/DivePact';
export { PromptComposer } from './ui/PromptComposer';
export { PromptSettings } from './ui/PromptSettings';
export { DealNotice } from './ui/DealNotice';
