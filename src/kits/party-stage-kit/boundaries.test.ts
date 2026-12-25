import { describe, expect, it } from 'vitest';
import * as kit from './index';

const sources = import.meta.glob(['./*.ts', './*.tsx', '!./*.test.*', '!./*.test-d.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('the kit stays presentational', () => {
  it('imports nothing that stores, sends or rewards, and no other kit', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(30);
    for (const [file, text] of Object.entries(sources)) {
      for (const [, names = '', from = ''] of text.matchAll(/import\s+(?!type)([^;]*?)from\s+'([^']+)'/g)) {
        expect(names, file).not.toMatch(/\b(db|channel|useChannel|usePresence|rewards|notify|activity|stats)\b/);
        expect(from, file).not.toMatch(/@\/(kits|features)\/|pet-otter-kit|\/party-/);
      }
    }
  });
  it('exports the whole API and none of the fixtures', () => {
    for (const name of ['SessionShell', 'PartnerOtter', 'PromptCard', 'DepthBadge', 'FilterChips', 'ChoiceRow', 'PredictRow',
      'BecauseInput', 'SealButton', 'SealedBubble', 'RevealStage', 'FollowUp', 'StampTray', 'HostLine', 'WaitingPanel',
      'PassThePhone', 'TalkingOverlay', 'SummaryCard', 'ReadAloudBook', 'KeepsakeTile', 'Meter', 'CountdownRing', 'partySfx',
      'bubbleState', 'derivePartnerState', 'popDelay', 'clampNote', 'segmentHighlights', 'revealAnnouncement', 'nodeText',
      'pageAnnouncement', 'countdownAnnouncement', 'DEFAULT_LABELS', 'StageLabelsProvider', 'StageGallery']) {
      expect(kit, name).toHaveProperty(name);
    }
    expect(Object.keys(kit).filter((k) => /PROMPTS|PAIRS|FIXTURE|KEEPSAKES|BOOK/.test(k))).toEqual([]);
  });
});
