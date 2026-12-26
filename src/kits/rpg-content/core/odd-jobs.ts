import type { OddJobDef } from '@/kits/rpg-engine';

type Goal = OddJobDef['goal'];
type Row = [slug: string, title: string, text: string, goal: Goal, n: number, weight: number, minChapter?: number];
const jobs = (pair: boolean, rows: Row[]): OddJobDef[] =>
  rows.map(([slug, title, text, goal, n, weight, minChapter = 0]) => ({ id: `job-${slug}`, title, text, goal, n, pair, weight, minChapter }));

export const oddJobs: OddJobDef[] = [
  ...jobs(false, [
    ['three-of-anything', 'Form 3-A: Settle Three', 'Any three. The form is not fussy.', { k: 'settle' }, 3, 10],
    ['return-one-sock', 'Return One Sock', 'Settle a Left-Behind. Its owner has been informed.', { k: 'settle', family: 'left-behinds' }, 1, 6],
    ['loose-thread', 'Mind That Thread', 'Settle two Ravels before somebody pulls on them.', { k: 'settle', family: 'ravels' }, 2, 6],
    ['hear-it-out', 'Hear It Out', 'Settle two Murmurs. Nod in the right places.', { k: 'settle', family: 'murmurs' }, 2, 6, 2],
    ['cloud-watching', 'Cloud Watching, Advanced', 'Settle a Squall. Bring a hat.', { k: 'settle', family: 'squalls' }, 1, 6, 1],
    ['gently-does-it', 'Gently Does It', 'Settle a Clinger. It will let go when it is ready.', { k: 'settle', family: 'clingers' }, 1, 6, 1],
    ['now-is-fine', 'Now Is Also Fine', 'Settle two Dawdles, at some point today or another day.', { k: 'settle', family: 'dawdles' }, 2, 6, 5],
    ['something-new', 'Something New, For Once', 'Settle two Reruns. Then settle two Reruns. No, just the once.', { k: 'settle', family: 'reruns' }, 2, 6, 6],
    ['off-the-heat', 'Take It Off the Heat', 'Settle a Tin Thing before it whistles.', { k: 'settle', family: 'tin-things' }, 1, 6, 4],
    ['five-of-anything', 'Form 5-A: Settle Five', 'As Form 3-A, with two more boxes.', { k: 'settle' }, 5, 5, 1],
    ['tidy-as-you-go', 'Tidy As You Go', 'Cash two marks your partner left lying about.', { k: 'cash', partners: true }, 2, 9],
    ['wring-things-out', 'Wring Things Out', 'Cash in three marks, anybody\'s.', { k: 'cash' }, 3, 8],
    ['mind-the-knots', 'Mind the Knots', 'Untie two Knots before they land.', { k: 'untie' }, 2, 7],
    ['four-knots', 'A Quantity of Knots', 'Untie four. Keep the string.', { k: 'untie' }, 4, 5, 1],
    ['one-good-splice', 'One Good Splice', 'Land a Splice. The rope will hold a grudge otherwise.', { k: 'splice' }, 1, 8],
    ['biscuit-audit', 'Biscuit Audit', 'Stop at a Kettle and count what is left.', { k: 'kettle' }, 1, 9],
    ['second-cup', 'A Second Cup', 'Sit down at two Kettles. This is official business.', { k: 'kettle' }, 2, 6],
    ['small-kindness', 'Small Kindness, Itemized', 'Give something away, with a note.', { k: 'gift' }, 1, 8],
    ['leave-word', 'Leave Word', 'Pin a Waymark where your partner will find it.', { k: 'waymark' }, 1, 9],
    ['stretch-your-legs', 'Stretch Your Legs', 'Send a Tender on any errand.', { k: 'errand' }, 1, 9],
    ['two-errands', 'There and Back, Twice', 'Two errands, any length. Wear the good boots.', { k: 'errand' }, 2, 6],
    ['sharpen-up', 'Maintenance, Minor', 'Upgrade one thing at the Workbench.', { k: 'upgrade' }, 1, 6],
    ['made-by-paw', 'Made by Paw', 'Craft something. Slightly crooked is a style.', { k: 'craft' }, 1, 4, 1],
    ['read-the-room', 'Read the Room', 'Attempt two checks. Attempting is the job.', { k: 'check' }, 2, 7],
    ['neatly-done', 'Neatly Done', 'One clean check. Try to look as if you meant it.', { k: 'check', band: 'clean' }, 1, 5],
    ['open-the-box', 'See What Is in the Box', 'Open one cache. It is probably not a hat.', { k: 'node', kind: 'cache' }, 1, 7],
    ['window-shopping', 'Window Shopping', 'Visit the trader. Buying is not on the form.', { k: 'node', kind: 'trader' }, 1, 5, 1],
    ['gone-fishing', 'Gone Fishing', 'Two fish. They know what this is about.', { k: 'fish' }, 2, 6],
    ['pot-on', 'Form 7-C: Supper', 'Finish a pot in the Galley. Something Warm counts.', { k: 'cook' }, 1, 7, 3],
    ['seconds-please', 'Seconds, Please', 'Two pots from the Galley. The spoon is out already.', { k: 'cook' }, 2, 5, 3],
  ]),
  ...jobs(true, [
    ['sign-here-and-here', 'Sign Here, and Here', 'Each of you plays a part in one untangling.', { k: 'node', kind: 'untangle' }, 1, 9],
    ['proof-of-splice', 'Proof of Splice', 'One Splice each. The two of you may well do both at once.', { k: 'splice' }, 1, 7],
    ['two-mugs', 'Two Mugs, One Kettle', 'Each of you sits down at a Kettle, together or in turn.', { k: 'kettle' }, 1, 9],
    ['trade-parcels', 'An Exchange of Parcels', 'Each of you gives the other something. Wrapping optional.', { k: 'gift' }, 1, 7],
    ['after-you', 'After You. No, After You', 'Each of you cashes a mark the other one left.', { k: 'cash', partners: true }, 1, 8],
    ['nod-in-time', 'Nod at the Same Time', 'Be In Sync once. Practice in the hallway if you like.', { k: 'insync' }, 1, 6],
    ['two-waymarks', 'Notes in the Margin', 'Each of you leaves one Waymark for the other.', { k: 'waymark' }, 1, 8],
    ['a-knot-each', 'A Knot Each', 'One Knot untied by each of you. Compare afterwards.', { k: 'untie' }, 1, 7],
    ['a-story-each', 'Both Sides of the Story', 'Each of you plays through a scene. Notes may differ.', { k: 'node', kind: 'scene' }, 1, 7],
    ['both-benches', 'Two at the Workbench', 'Each of you upgrades one thing. Share the good hammer.', { k: 'upgrade' }, 1, 4, 1],
    ['two-lines-out', 'Two Lines Out', 'One fish each. Size is a private matter.', { k: 'fish' }, 1, 6],
    ['knotty-paperwork', 'Knotty Paperwork', 'Each of you plays a part in one knotty untangling.', { k: 'node', kind: 'knotty' }, 1, 5, 1],
  ]),
];
