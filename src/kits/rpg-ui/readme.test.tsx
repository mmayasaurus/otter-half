// @vitest-environment happy-dom
// The calls of README.md, compiled and drawn against the real engine.
import { expect, it, vi } from 'vitest';
import { checkOdds, rollCheck } from '@/kits/rpg-engine';
import {
  DiceTray, fmt, FrayBanner, lintTemplate, OddsHint, RewardSummary, RpgScreen, RpgUiProvider, SceneFrame, SealedPairPanel, sealStateOf, TangleBar, TogetherCard,
} from './index';
import * as S from './gallery/samples';
import { stage } from './testkit';

it('writes the sentence of the README', () => {
  expect(fmt("{hero} cashed {partner's} {mark} for {n|# point|# points} of untangling.", { hero: 'Mo', partner: 'Juniper', mark: 'Soaked', n: 24 }))
    .toBe("Mo cashed Juniper's Soaked for 24 points of untangling.");
  expect(['{hero} waves at {partner}.'].flatMap((t) => lintTemplate(t, ['hero', 'partner']))).toEqual([]);
});

it('draws the battle screen, the scene, the finds and the invitation', async () => {
  const s = stage();
  const go = vi.fn();
  const roll = rollCheck({ seed: 'readme', key: 'n1', trait: 2, difficulty: 1, pawLent: true, gritSpent: 0 });
  const pair = { mine: { locked: true }, theirsLocked: true, bothLocked: true };
  await s.show(
    <RpgScreen title="Odd Socks, Two of Them" back="/f/rpg-hub/map" regionId="shallows" party={S.PARTY} names={S.NAMES} steps={{ banked: 2, freeNow: true }}
      banner={<FrayBanner heroName="Juniper" />}>
      <TangleBar value={30} max={40} label="Odd Sock" preview={{ min: 8, max: 14 }} />
      <SealedPairPanel state={sealStateOf(pair)} what="plan" partnerName="Juniper" revealKey="round-3" revealed mine="Guard" theirs="Step In" />
    </RpgScreen>,
  );
  expect(s.text()).toContain('Odd Socks, Two of Them');
  expect(s.text()).toContain('Step In');
  await s.show(
    <RpgUiProvider party={S.PARTY} names={S.NAMES}>
      <SceneFrame regionId="shallows" speaker={{ name: 'Marigold Bilge' }} text="Ahoy.">
        <DiceTray dice={roll.dice} kept={roll.kept} modifier={roll.modifier} band={roll.band} rollKey="n1" instant onSettled={go} />
        <OddsHint odds={checkOdds(2, false)} withPaw={checkOdds(2, true)} />
      </SceneFrame>
      <RewardSummary bundle={S.RECEIPT} item={(uid) => S.ITEMS[uid]} instant onDone={go} />
      <TogetherCard what="The Harbor Knot" waitUntil={7_200_000} nowMs={0} partnerName="Juniper" onInvite={go} onContinueWithFray={go} onElsewhere={go} />
    </RpgUiProvider>,
  );
  expect(go).toHaveBeenCalledTimes(1);
  expect(s.text()).toContain(`${roll.total}`);
  expect(s.text()).toContain('The Harbor Knot');
  await s.close();
});
