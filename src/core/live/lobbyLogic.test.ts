import { describe, expect, it } from 'vitest';
import { inviteKey, lobbyView, type LobbyFacts } from './lobbyLogic';

const facts = (over: Partial<LobbyFacts> = {}): LobbyFacts => ({
  phase: 'lobby',
  partnerName: 'Bo',
  online: true,
  partnerHere: true,
  partnerInApp: true,
  partnerBusy: false,
  partnerReady: false,
  ready: false,
  autoStart: true,
  soloOnly: false,
  ...over,
});

describe('lobbyView', () => {
  it('not paired: neither ready nor nudge makes sense', () => {
    expect(lobbyView(facts({ partnerName: null, partnerHere: false }))).toMatchObject({ scene: 'unpaired', canReady: false, canInvite: false });
  });

  it('a solo-only session talks about neither the partner nor the connection', () => {
    for (const over of [{}, { partnerName: null }, { online: false }]) {
      const view = lobbyView(facts({ soloOnly: true, ...over }));
      expect(view).toMatchObject({ scene: 'solo', canInvite: false, canReady: false, canStart: false });
      expect(`${view.headline} ${view.detail}`).not.toMatch(/partner|Bo|offline/);
    }
  });

  it('offline wins over what we last knew about the partner', () => {
    expect(lobbyView(facts({ online: false }))).toMatchObject({ scene: 'offline', canReady: false, canInvite: false });
  });

  it('while the phones look for each other nothing can be tapped', () => {
    expect(lobbyView(facts({ phase: 'idle' }))).toMatchObject({ scene: 'joining', canReady: false, canStart: false });
  });

  it('partner elsewhere: nudge, and getting ready early is fine', () => {
    expect(lobbyView(facts({ partnerHere: false }))).toMatchObject({ scene: 'nearby', canInvite: true, canReady: true });
    expect(lobbyView(facts({ partnerHere: false, partnerInApp: false }))).toMatchObject({ scene: 'away', canInvite: true, canReady: true });
  });

  it('partner in a solo round: wait, do not nudge', () => {
    expect(lobbyView(facts({ partnerBusy: true }))).toMatchObject({ scene: 'busy', canInvite: false, canReady: false });
  });

  it('walks through the ready states', () => {
    expect(lobbyView(facts()).scene).toBe('gather');
    expect(lobbyView(facts({ ready: true })).scene).toBe('i-wait');
    expect(lobbyView(facts({ partnerReady: true })).scene).toBe('they-wait');
    expect(lobbyView(facts({ ready: true, partnerReady: true }))).toMatchObject({ scene: 'both-ready', canStart: false });
    expect(lobbyView(facts({ ready: true, partnerReady: true, autoStart: false }))).toMatchObject({ scene: 'both-ready', canStart: true });
  });

  it('names the partner in the copy', () => {
    expect(lobbyView(facts({ partnerReady: true })).headline).toBe('Bo is ready');
  });
});

describe('inviteKey', () => {
  it('is one key per game or table', () => {
    expect(inviteKey('arcade-blocks', null)).toBe('live:arcade-blocks');
    expect(inviteKey('arcade-blocks', 't2')).toBe('live:arcade-blocks:t2');
  });
});
