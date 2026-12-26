/// <reference types="node" />
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import core from './core';
import fixture from './fixture';
import { itemShape } from './sentences';
import { validateAll, type LintAllow } from './testing';
import { readRecord } from './testing/files';

const has = (kit: string) => existsSync(fileURLToPath(new URL(`../${kit}/ids.ts`, import.meta.url)));
const gear = import.meta.glob<{ GEAR_SHAPES: Record<string, unknown> }>('../rpg-art/gear-index.ts');
const kits = import.meta.glob<Record<string, readonly string[]>>(['../rpg-art/ids.ts', '../rpg-art-world/ids.ts']);

describe('art ids', () => {
  it.runIf(has('rpg-art'))('have words for every shape of gear that can be drawn', async () => {
    const { GEAR_SHAPES } = await gear['../rpg-art/gear-index.ts']!();
    expect(Object.keys(GEAR_SHAPES).filter((s) => !itemShape(`gear-${s}-kelp`))).toEqual([]);
  });
  it('shows the Twins that are a glove or a cup as one', () => {
    const art = (id: string) => core.items.find((i) => i.id === id)?.art;
    expect(['it-left-glove', 'it-right-glove', 'it-cup'].map(art)).toEqual(['gear-glove-kelp', 'gear-glove-coral', 'gear-cup-pewter']);
  });
  it('sees each art kit that is there', () => {
    expect(Object.keys(kits).sort()).toEqual(['rpg-art', 'rpg-art-world'].filter(has).map((k) => `../${k}/ids.ts`).sort());
  });
  it.runIf(has('rpg-art') && has('rpg-art-world'))('are all drawn, or planned by the kit that will draw them', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const people = await kits['../rpg-art/ids.ts']!();
    const world = await kits['../rpg-art-world/ids.ts']!();
    const issues = validateAll({
      core, chapters: [fixture], allow: readRecord<LintAllow>('lint-allow.json')!, artIds: [...people.ART_IDS!, ...world.WORLD_ART_IDS!], plannedArtIds: world.WORLD_ART_PLANNED!,
    });
    warn.mockRestore();
    expect(issues.map((i) => `${i.rule} ${i.path}: ${i.message}`)).toEqual([]);
  });
});
