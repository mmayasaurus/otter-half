// Prepared moments for the demo page: two pretend phones on one pretend server, brought to a certain point.
import { CRATES } from '../content/crates';
import { PALETTE } from '../content/colors';
import { PRESETS } from '../content/otters';
import { COLL, PREFS, type WelcomeDraft } from '../docs';
import { answerFirst, chooseQuestion, openBasket, saveDraft, tuck } from '../ops/basket';
import { openCrate } from '../ops/journey';
import { confirmYes, joinRaft, launchRaft } from '../ops/pairing';
import { mergeMine } from '../ops/store';
import { offeredQuestions } from '../logic/basket';
import type { MemberSetup } from '../ports';
import { makePhone, type Phone, type PhoneOptions } from '../testing/phone';
import { FakeServer, HOUR } from '../testing/server';

export const WREN: MemberSetup = { name: 'Wren', color: PALETTE[1].color, otter: PRESETS[2].look };
export const JUNO: MemberSetup = { name: 'Juno', color: PALETTE[4].color, otter: PRESETS[1].look };
export const RAFT = 'The Kelp Knot';
const LONG = 'WWWWWWWWWWWWWWWWWWWWWWWW';

export interface Stage { server: FakeServer; wren: Phone; juno: Phone; shown: 'wren' | 'juno' }
interface SceneDef { title: string; group: string; wren?: PhoneOptions; juno?: PhoneOptions; shown?: 'wren' | 'juno'; to: string; prep?(s: Stage): Promise<void> }

const code = (s: Stage): string => s.wren.raft()?.code?.code ?? '';
export const launch = async (s: Stage): Promise<void> => void (await launchRaft(s.wren.env, { raftName: RAFT, me: WREN }));
export const board = async (s: Stage, me: MemberSetup = JUNO): Promise<void> => void (await joinRaft(s.juno.env, { code: code(s), me, attemptId: 'demo' }));
export const pack = async (s: Stage): Promise<void> => {
  const { env } = s.wren;
  await saveDraft(env, 'note', "The spare key is under the blue pot. Also: I made soup, it's in the freezer, it's better than it looks.");
  await saveDraft(env, 'gift', { giftId: 'gift.lantern-jar', tag: 'for the late trains home' });
  await saveDraft(env, 'answer', { questionId: offeredQuestions(s.wren.raft()?.id ?? '')[0].id, text: 'The smell of the bakery downstairs, before anyone else is up.' });
  for (const kind of ['note', 'gift', 'answer'] as const) await tuck(env, kind);
};
const paired = async (s: Stage): Promise<void> => { await launch(s); await board(s); await confirmYes(s.wren.env); };
const later = (s: Stage, days: number): void => s.server.advance(days * 24 * HOUR);
const draft = (p: Phone, d: Partial<WelcomeDraft>): void => { p.prefs.set(PREFS.draft, { id: 'demo-draft', step: 'you', touchedAt: p.env.device.now(), ...d }); };
const seen = (p: Phone): Promise<void> => mergeMine(p.env, p.me() ?? '', { seen: { shells: true, pearls: true, bond: true } });

export const SCENES = {
  'install-ios': { group: 'Install', title: 'iPhone, Safari', wren: { platform: 'ios-safari', standalone: false }, to: '/install' },
  'install-invited': { group: 'Install', title: 'iPhone, invited', juno: { platform: 'ios-safari', standalone: false }, shown: 'juno', to: '/install?c=CODE', prep: launch },
  'install-android': { group: 'Install', title: 'Android, invited', juno: { platform: 'android-chromium', standalone: false, canPrompt: true }, shown: 'juno', to: '/install?c=CODE', prep: launch },
  'install-inapp': { group: 'Install', title: 'Inside another app', juno: { platform: 'ios-inapp', standalone: false }, shown: 'juno', to: '/install?c=CODE', prep: launch },
  'install-washed': { group: 'Install', title: 'A code that washed out', juno: { platform: 'android-other', standalone: false }, shown: 'juno', to: '/install?c=CODE', prep: async (s) => { await launch(s); later(s, 8); } },
  'install-desktop': { group: 'Install', title: 'Computer', wren: { platform: 'desktop', standalone: false }, to: '/install' },
  'install-moved': { group: 'Install', title: 'Moved in, in a tab', wren: { platform: 'ios-safari', standalone: false }, to: '/install', prep: paired },
  'install-moved-code': { group: 'Install', title: 'Moved in, no Raft keys', wren: { platform: 'ios-safari', standalone: false, keyAvailable: false }, to: '/install', prep: paired },

  hello: { group: 'Start', title: 'Hello', to: '/welcome' },
  you: { group: 'Start', title: 'Name and colour', to: '/welcome/you' },
  'you-joining': { group: 'Start', title: 'Colour, one taken', to: '/welcome/you', prep: async (s) => draft(s.wren, { name: 'Juno', joining: { code: 'K7M4QX', peek: { raftName: RAFT, inviter: WREN, expiresAt: 0 } } }) },
  otter: { group: 'Start', title: 'Otter', to: '/welcome/otter', prep: async (s) => draft(s.wren, { name: 'Wren', color: WREN.color, otter: PRESETS[0].look }) },
  raft: { group: 'Start', title: 'Raft name', to: '/welcome/raft', prep: async (s) => draft(s.wren, { name: 'Wren', color: WREN.color, otter: WREN.otter, raftName: RAFT }) },
  invite: { group: 'Start', title: 'Invite', wren: { push: null }, to: '/welcome/invite', prep: launch },
  basket: { group: 'Start', title: 'Basket, empty', to: '/welcome/basket', prep: launch },
  'raft-long': { group: 'Start', title: 'Raft name, very long', to: '/welcome/raft', prep: async (s) => draft(s.wren, { name: 'Wren', color: WREN.color, otter: WREN.otter, raftName: LONG }) },
  'invite-long': { group: 'Start', title: 'Invite, very long name', wren: { push: null }, to: '/welcome/invite', prep: async (s) => void (await launchRaft(s.wren.env, { raftName: LONG, me: WREN })) },
  'basket-packed': { group: 'Start', title: 'Basket, packed', to: '/welcome/basket', prep: async (s) => { await launch(s); await pack(s); } },

  join: { group: 'Join', title: 'Enter the code', shown: 'juno', to: '/join', prep: launch },
  'join-found': { group: 'Join', title: 'Code found', shown: 'juno', to: '/join?c=CODE', prep: launch },
  'join-plain': { group: 'Join', title: 'Code, server cannot look', shown: 'juno', juno: { canPeek: false }, to: '/join?c=CODE', prep: launch },
  'join-lost': { group: 'Join', title: 'The answer got lost', shown: 'juno', to: '/join', prep: async (s) => {
    await launch(s);
    const joining = { code: code(s), peek: null };
    s.juno.loseNextJoinAnswer();
    await joinRaft(s.juno.env, { code: joining.code, me: JUNO });
    draft(s.juno, { step: 'join', name: 'Juno', color: JUNO.color, otter: JUNO.otter, joining, problem: { reason: 'offline', code: joining.code } });
  } },
  'join-pause': { group: 'Join', title: 'Too many tries', shown: 'juno', to: '/join', prep: async (s) => {
    for (let i = 0; i < 12; i++) s.server.peek('CCCCCC');
    draft(s.juno, { step: 'join', problem: { reason: 'slow-down', code: 'CCCCCC' } });
  } },
  'join-unknown': { group: 'Join', title: 'Unknown code', shown: 'juno', to: '/join?c=K7M4QX' },
  aboard: { group: 'Join', title: 'Arrival', shown: 'juno', to: '/welcome/aboard', prep: async (s) => { await launch(s); await pack(s); await board(s); } },
  'aboard-twin': { group: 'Join', title: 'Arrival, same colour', shown: 'juno', to: '/welcome/aboard', prep: async (s) => { await launch(s); await board(s, { ...JUNO, color: WREN.color }); } },
  'first-choose': { group: 'Join', title: 'First question', shown: 'juno', to: '/welcome/first-question', prep: async (s) => { await launch(s); await board(s); } },
  'first-both': { group: 'Join', title: 'Both answers', to: '/welcome/first-question', prep: async (s) => {
    await launch(s); await pack(s); await board(s); await openBasket(s.juno.env); await answerFirst(s.juno.env, 'You singing the wrong words, completely sure of yourself.'); await confirmYes(s.wren.env);
  } },
  confirm: { group: 'Join', title: 'Is this your person?', to: '/', prep: async (s) => { await launch(s); await seen(s.wren); await saveDraft(s.wren.env, 'note', 'Not quite finished'); await board(s); } },
  'confirm-restart': { group: 'Join', title: 'The same, today\'s server', wren: { removal: 'restart' }, to: '/', prep: async (s) => { await launch(s); await board(s); } },
  'basket-kept': { group: 'Join', title: 'Things kept back', to: '/welcome/basket', prep: async (s) => {
    await launch(s);
    await saveDraft(s.wren.env, 'note', 'The good blanket is on your side already.');
    await saveDraft(s.wren.env, 'gift', { giftId: 'gift.star-blanket', tag: 'for cold feet' });
    await board(s);
    await confirmYes(s.wren.env);
  } },
  adrift: { group: 'Join', title: 'Back ashore', shown: 'juno', to: '/', prep: async (s) => { await launch(s); await board(s); s.server.remove(s.wren.raft()?.id ?? '', s.juno.me() ?? ''); } },

  'home-solo': { group: 'First week', title: 'Home, day one', to: '/', prep: async (s) => { await launch(s); await seen(s.wren); } },
  'home-resend': { group: 'First week', title: 'Home, still solo', to: '/', prep: async (s) => { await launch(s); await seen(s.wren); later(s, 4); } },
  'home-crate': { group: 'First week', title: 'Home, a crate ready', to: '/', prep: async (s) => {
    await paired(s); await seen(s.wren); await openCrate(s.juno.env, 'plans'); await openCrate(s.wren.env, 'question'); later(s, 3);
  } },
  'home-key': { group: 'First week', title: 'Home, planks and key', to: '/', prep: async (s) => {
    await paired(s); await seen(s.wren); later(s, 8);
    for (const c of CRATES.slice(0, 5)) await openCrate(s.wren.env, c.id);
    s.wren.raft()?.paw.ever.add(s.wren.me() ?? '');
    await s.juno.env.docs.merge(COLL.planks, s.juno.me() ?? '', { installed: true, firstTouch: true, raftKey: true, charm: true });
  } },
  'home-built': { group: 'First week', title: 'Home, Raft built', to: '/', prep: async (s) => {
    await paired(s); await seen(s.wren); later(s, 8);
    for (const p of [s.wren, s.juno]) await p.env.docs.merge(COLL.planks, p.me() ?? '', { installed: true, otter: true, nudges: true, firstTouch: true, raftKey: true, charm: true });
  } },
  'home-bond': { group: 'First week', title: 'Home, Bond grew', to: '/', prep: async (s) => { await paired(s); await mergeMine(s.wren.env, s.wren.me() ?? '', { seen: { shells: true, pearls: true } }); } },
  crates: { group: 'First week', title: 'All crates', to: '/welcome/crates', prep: async (s) => {
    await paired(s); await seen(s.wren); later(s, 3); await openCrate(s.wren.env, 'question'); await openCrate(s.wren.env, 'voyage'); await openCrate(s.juno.env, 'plans'); await openCrate(s.juno.env, 'question');
  } },
  'crate-open': { group: 'First week', title: 'A crate, opening', to: '/welcome/crates?open=plans', prep: async (s) => { await paired(s); await openCrate(s.juno.env, 'plans'); } },
  'crate-pearls': { group: 'First week', title: 'The Pearls crate', to: '/welcome/crates?open=pearls', prep: paired },
  key: { group: 'First week', title: 'Raft key day', to: '/welcome/raft-key', prep: async (s) => { await paired(s); s.wren.raft()?.keys.add(s.juno.me() ?? ''); } },
} satisfies Record<string, SceneDef>;
export type SceneId = keyof typeof SCENES;
export const isScene = (id: string): id is SceneId => Object.hasOwn(SCENES, id);

export async function stage(id: SceneId): Promise<Stage> {
  const def: SceneDef = SCENES[id];
  const server = new FakeServer();
  const s: Stage = {
    server, shown: def.shown ?? 'wren',
    wren: makePhone(server, { features: ['us-lists', 'us-memories'], ...def.wren }),
    juno: makePhone(server, { features: ['us-lists', 'us-memories'], ...def.juno }),
  };
  await def.prep?.(s);
  s[s.shown].env.nav.go(def.to.replace('CODE', code(s)), { replace: true });
  return s;
}

/** Things the other phone (or time) can do while you look at this one. */
export const DEEDS: { label: string; run(s: Stage): Promise<void> }[] = [
  { label: 'Juno joins', run: (s) => board(s) },
  { label: 'Wren confirms', run: async (s) => void (await confirmYes(s.wren.env)) },
  { label: 'Other holds a paw', run: async (s) => { const other = s.shown === 'wren' ? s.juno : s.wren; s.server.holdPaw(other.raft()?.id ?? '', other.me() ?? ''); } },
  { label: 'Other picks a question', run: async (s) => { const other = s.shown === 'wren' ? s.juno : s.wren; await chooseQuestion(other.env, offeredQuestions(other.raft()?.id ?? '')[2].id); await answerFirst(other.env, 'The kettle, first thing.'); } },
  { label: 'Other opens every crate', run: async (s) => { const other = s.shown === 'wren' ? s.juno : s.wren; for (const c of CRATES) await openCrate(other.env, c.id); } },
  { label: 'A day passes', run: async (s) => later(s, 1) },
  { label: 'Three days pass', run: async (s) => later(s, 3) },
  { label: 'Signal on or off', run: async (s) => s[s.shown].set({ offline: !s[s.shown].offline() }) },
];
