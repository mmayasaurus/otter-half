// The menu's own words and facts. Breath rows take their name, blurb, intents and lengths from the calm kit.
import type { BreathPatternId } from '@/kits/pet-calm-kit';
import type { EntryId, IntentFilter, MenuEntry, PinInfo } from '../types';

export const BREATH_ICON = '🌊';

/** `{length}` is filled with the length label of the session that was just done. */
export const BREATH_PINS: Record<BreathPatternId, PinInfo> = {
  'even-tide': { title: 'Even Tide, {length}', icon: BREATH_ICON, tiny: 'Three slow breaths', launch: 'breath-even' },
  'long-ebb': { title: 'Long Ebb, {length}', icon: BREATH_ICON, tiny: 'Three slow breaths', launch: 'breath-ebb' },
  'four-corners': { title: 'Four Corners', icon: BREATH_ICON, tiny: 'Three slow breaths', launch: 'breath-corners' },
  'lullaby-count': { title: 'Lullaby Count', icon: BREATH_ICON, tiny: 'Three slow breaths', launch: 'breath-lullaby' },
  'double-sip': { title: 'Double Sip', icon: BREATH_ICON, tiny: 'Three slow breaths', launch: 'breath-sip' },
};

export const OTHER_ENTRIES: MenuEntry[] = [
  {
    id: 'sense-sweep',
    tool: 'sweep',
    name: 'Sense Sweep',
    icon: '🐚',
    blurb: 'Fill five little trays with things you notice.',
    intents: ['settle', 'focus'],
    lengthsSec: [120],
    lengthLabel: 'about 2 min',
    kind: 'grounding',
    stage: 1,
    pin: { title: 'Sense Sweep', icon: '🐚', tiny: 'Name three things I can see', launch: 'grounding' },
  },
  {
    id: 'unknot',
    tool: 'unknot',
    name: 'Unknot',
    icon: '🪢',
    blurb: 'Squeeze, let go, feel the difference. Your otter shows you how.',
    intents: ['settle', 'sleep'],
    lengthsSec: [100, 160],
    lengthLabel: '2 or 3 min',
    kind: 'release',
    stage: 1,
    pin: { title: 'Unknot', icon: '🪢', tiny: 'Drop my shoulders once', launch: 'release' },
  },
  {
    id: 'listen',
    tool: 'listen',
    name: 'Listen',
    icon: '🎧',
    blurb: 'Rain on kelp, slow surf. A minute counts.',
    intents: ['focus', 'sleep'],
    lengthsSec: [],
    open: true,
    lengthLabel: 'as long as you like',
    kind: 'sound',
    stage: 1,
    pin: { title: 'A few minutes of {scape}', icon: '🎧', tiny: 'One minute of sound', launch: 'sound' },
  },
  {
    id: 'kind-minute',
    tool: 'pause',
    name: 'Kind Minute',
    icon: '🫶',
    blurb: 'Three small steps toward going easier on yourself.',
    intents: ['settle', 'lift'],
    lengthsSec: [60],
    lengthLabel: '1 min',
    kind: 'kindness',
    stage: 2,
    pin: { title: 'Kind Minute', icon: '🫶', tiny: 'One kind sentence' },
  },
  {
    id: 'paws-up',
    tool: 'pause',
    name: 'Paws Up',
    icon: '🐾',
    blurb: 'Put it all down for sixty seconds.',
    intents: ['focus', 'settle'],
    lengthsSec: [60],
    lengthLabel: '1 min',
    kind: 'rest',
    stage: 2,
    pin: { title: 'Paws Up', icon: '🐾', tiny: 'Hands open, one breath' },
  },
  {
    id: 'savour',
    tool: 'pause',
    name: 'Savour',
    icon: '✨',
    blurb: 'Half a minute with one good moment.',
    intents: ['lift'],
    lengthsSec: [30],
    lengthLabel: '30 sec',
    kind: 'gratitude',
    stage: 2,
    pin: { title: 'Savour', icon: '✨', tiny: 'One good moment' },
  },
];

/** The order of the list, by what the person is after. */
export const ENTRY_ORDER: Record<IntentFilter, EntryId[]> = {
  all: ['even-tide', 'sense-sweep', 'unknot', 'long-ebb', 'double-sip', 'four-corners', 'lullaby-count', 'listen', 'kind-minute', 'paws-up', 'savour'],
  settle: ['even-tide', 'sense-sweep', 'long-ebb', 'unknot', 'double-sip', 'kind-minute', 'paws-up'],
  focus: ['even-tide', 'four-corners', 'sense-sweep', 'paws-up', 'listen'],
  sleep: ['long-ebb', 'unknot', 'lullaby-count', 'listen'],
  lift: ['double-sip', 'savour', 'kind-minute'],
};
