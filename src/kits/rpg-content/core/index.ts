import { extraLines, type CoreExtras, type FullCorePack } from '../extras';
import * as helpers from '../helpers';
import { provide } from '../late';
import * as sentences from '../sentences';
import { CONTENT_V } from '../version';
import { actions } from './actions';
import { banter } from './banter';
import { basicNames, callings } from './callings';
import { materialLooks, npcLooks, npcs } from './cast';
import { errands } from './errands';
import { families, keeps } from './families';
import { charms } from './items-charm';
import { garb, garbLooks } from './items-garb';
import { mementos } from './items-memento';
import { tools } from './items-tool';
import { knacks } from './knacks';
import { lines } from './lines';
import { looseEndWords, looseEnds } from './loose-ends';
import { lootTables } from './loot';
import { marks } from './marks';
import { buffs, materials } from './materials';
import { moves } from './moves';
import { oddJobs } from './odd-jobs';
import { origins, temperaments } from './origins';
import { recipes } from './recipes';
import { breakwaterSkills } from './skills-breakwater';
import { kelpwrightSkills } from './skills-kelpwright';
import { lightkeeperSkills } from './skills-lightkeeper';
import { riggerSkills } from './skills-rigger';
import { weatherhandSkills } from './skills-weatherhand';
import { whipcordSkills } from './skills-whipcord';
import { spliceHalves } from './splices';
import { stations } from './stations';
import { statuses } from './statuses';
import { traits } from './traits';
import { tuning } from './tuning';
import { twins } from './twins';
import { weathers } from './weathers';

const extras: CoreExtras = {
  cards: looseEndWords.cards,
  looks: { ...looseEndWords.looks, ...npcLooks, ...materialLooks, ...garbLooks },
  settleLines: looseEndWords.settleLines,
  codexLines: looseEndWords.codexLines,
  basicNames,
  markShapes: Object.fromEntries(marks.map((m) => [m.id, m.shape])) as CoreExtras['markShapes'],
};

const core: FullCorePack = {
  contentV: CONTENT_V,
  callings, actions,
  skills: [...breakwaterSkills, ...whipcordSkills, ...weatherhandSkills, ...kelpwrightSkills, ...lightkeeperSkills, ...riggerSkills],
  spliceHalves, marks, statuses, weathers, families, looseEnds, moves, keeps, materials, buffs, stations,
  items: [...tools, ...garb, ...charms, ...mementos],
  traits, twins, recipes, lootTables, knacks, origins, temperaments, errands, oddJobs, npcs, banter,
  lines: { ...extraLines(extras), ...lines },
  tuning, extras,
};
// Whoever has the core has these too: `late.ts` is only their front door.
provide({ ...helpers, ...sentences });

export default core;
