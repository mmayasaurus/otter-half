// The eight letter papers. A letter is an object: its colours are fixed and the same in both themes.
import type { PaperId } from './model';

export interface Paper {
  id: PaperId;
  name: string;
  /** flat colour under the art; what the ink is measured against */
  base: string;
  /** CSS `background` layers over the base */
  background: string;
  ink: string;
  /** quieter ink for the sign-off, at least 4.5:1 */
  inkSoft: string;
  lineHeight: number;
  font: 'body' | 'display' | 'display-italic';
}

const svg = (w: number, h: number, inner: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${inner}</svg>`)}")`;

const grain = svg(120, 120,
  "<g fill='#8a6a38' fill-opacity='.13'><circle cx='14' cy='20' r='1'/><circle cx='52' cy='8' r='.7'/><circle cx='88' cy='31' r='1.1'/><circle cx='31' cy='58' r='.8'/><circle cx='71' cy='66' r='.9'/><circle cx='108' cy='77' r='.7'/><circle cx='19' cy='97' r='1'/><circle cx='58' cy='106' r='.7'/><circle cx='96' cy='112' r='.9'/></g>");
const rose = svg(84, 84,
  "<g fill='none' stroke='#2f6284' stroke-opacity='.34' stroke-width='1.3'><circle cx='42' cy='42' r='27'/><circle cx='42' cy='42' r='21' stroke-dasharray='1 4'/><path d='M42 9l6 27 27 6-27 6-6 27-6-27-27-6 27-6z' fill='#2f6284' fill-opacity='.12'/></g>");
const stars = svg(280, 110,
  "<g fill='#ffeec4'><circle cx='22' cy='26' r='1.5'/><circle cx='61' cy='14' r='.9'/><circle cx='92' cy='41' r='1.2'/><circle cx='127' cy='19' r='1.7'/><circle cx='163' cy='52' r='.8'/><circle cx='194' cy='24' r='1.2'/><circle cx='231' cy='12' r='.9'/><circle cx='256' cy='44' r='1.5'/><circle cx='43' cy='67' r='.7'/><circle cx='214' cy='74' r='.8'/><circle cx='112' cy='82' r='.6'/></g><path d='M127 11v16M119 19h16' stroke='#ffeec4' stroke-width='.7' stroke-opacity='.8'/>");
const postmark = svg(150, 64,
  "<g fill='none' stroke='#5b6d80' stroke-opacity='.4' stroke-width='1.5'><circle cx='30' cy='32' r='22'/><circle cx='30' cy='32' r='16'/><path d='M56 18q8-5 16 0t16 0 16 0 16 0 16 0M56 27q8-5 16 0t16 0 16 0 16 0 16 0M56 36q8-5 16 0t16 0 16 0 16 0 16 0M56 45q8-5 16 0t16 0 16 0 16 0 16 0'/></g>");
const mug = svg(170, 170,
  "<g fill='none' stroke='#8d6b45'><circle cx='85' cy='85' r='62' stroke-width='5' stroke-opacity='.13' stroke-dasharray='210 26 90 64'/><circle cx='85' cy='85' r='67' stroke-width='1.2' stroke-opacity='.18' stroke-dasharray='150 20'/></g>");
const emboss = 'radial-gradient(circle at 5px 5px, rgb(120 105 90 / .2) 0 1.4px, transparent 1.9px)';

export const PAPERS: readonly Paper[] = [
  { id: 'sand', name: 'Sand', base: '#fbf0d9', background: grain, ink: '#36291a', inkSoft: '#6a5434', lineHeight: 1.65, font: 'body' },
  {
    id: 'kelp-lines', name: 'Kelp Lines', base: '#fbf6e4',
    background: 'linear-gradient(90deg, transparent 30px, rgb(214 98 78 / .5) 30px 31.5px, transparent 31.5px), repeating-linear-gradient(180deg, transparent 0 27px, rgb(78 132 88 / .36) 27px 28px)',
    ink: '#20331f', inkSoft: '#4b6146', lineHeight: 1.75, font: 'body',
  },
  {
    id: 'tide-chart', name: 'Tide Chart', base: '#e6f1f8',
    background: `${rose} right 12px bottom 12px / 84px 84px no-repeat, radial-gradient(circle at 9px 9px, rgb(47 98 132 / .3) 0 1.1px, transparent 1.6px) 0 0 / 18px 18px`,
    ink: '#14303f', inkSoft: '#3d5a6c', lineHeight: 1.65, font: 'body',
  },
  {
    id: 'sea-glass', name: 'Sea Glass', base: '#d9eee2',
    background: 'radial-gradient(120% 90% at 50% 45%, rgb(255 255 255 / 0) 45%, rgb(255 255 255 / .72) 100%), linear-gradient(160deg, rgb(255 255 255 / .5), rgb(255 255 255 / 0) 40%)',
    ink: '#12372c', inkSoft: '#3b5f52', lineHeight: 1.6, font: 'display',
  },
  {
    id: 'sunrise', name: 'Sunrise', base: '#fff0d2',
    background: 'linear-gradient(180deg, #ffd0b5 0, #ffe0b9 34%, rgb(255 240 210 / 0) 78%)',
    ink: '#432314', inkSoft: '#744528', lineHeight: 1.6, font: 'display',
  },
  {
    id: 'night-cove', name: 'Night Cove', base: '#12233f',
    background: `${stars} center top / 280px 110px repeat-x, linear-gradient(180deg, #0c1830, rgb(18 35 63 / 0) 70%)`,
    ink: '#fbedd0', inkSoft: '#c5c9d6', lineHeight: 1.6, font: 'display',
  },
  {
    id: 'postcard', name: 'Postcard', base: '#fcf9f1',
    background: `${postmark} right 74px top 14px / 150px 64px no-repeat`,
    ink: '#2a2f38', inkSoft: '#585f6b', lineHeight: 1.65, font: 'body',
  },
  {
    id: 'napkin', name: 'Napkin', base: '#fffefb',
    background: `${mug} right -46px bottom -40px / 170px 170px no-repeat, ${emboss} 0 0 / 10px 10px repeat-x, ${emboss} 0 100% / 10px 10px repeat-x, ${emboss} 0 0 / 10px 10px repeat-y, ${emboss} 100% 0 / 10px 10px repeat-y`,
    ink: '#3a2b2f', inkSoft: '#68555a', lineHeight: 1.6, font: 'display-italic',
  },
];

export const DEFAULT_PAPER: PaperId = 'sand';
/** Never fails: a letter on a paper this version does not know is shown on Sand. */
export const paperOf = (id: string | undefined): Paper => PAPERS.find((p) => p.id === id) ?? PAPERS[0];
