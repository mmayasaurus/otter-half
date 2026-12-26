// Words word-kit lists as familiar that this kit never asks a player for (BRIEF section 2 and the design laws):
// product and character names, and words that put people down. They are still words: typing one counts as a
// bonus. NO imports: scripts/build-rings.mjs loads this file with plain node.

const NAMES = 'batman coke dumbo frisbee google hobbit jeep ouija pong snoopy taser tesla xerox yahoo zippo';

const UNKIND = `
  badass baldy bonehead bozo buffoon crone dolt dork dorky douche dowdy dumb dumber dummy dumpy dunce dweeb
  fatso fatty flabby freak frigid frump frumpy geezer ghetto gimpy hag harem hick hotty hussy hymen idiocy
  idiot lard lardy loony lout madman maniac midget moll moron nerd nerdy nimrod ninny nutso obese oriental pansy
  perv pervy pleb plebe podgy prole psycho pudgy pygmy runt runty schizo sissy slag slum slummy smutty tarty
  tramp twerp twit virgin wacko weirdo wench wimp wimpy wino wuss yob yobbo yokel`;

/** Grim or intimate: nobody should have to type these to finish a puzzle. */
const GRIM = 'abortion fascism fascist fatwa gonad groped groping gulag herpes noose racism racist sexist';

export const UNASKED: ReadonlySet<string> = new Set(`${NAMES} ${UNKIND} ${GRIM}`.trim().split(/\s+/));
