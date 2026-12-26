// The camp book: what two jobs turn into. Names up to 32 characters, lines up to 90.
export interface ComboCopy { name: string; lines: readonly [string, string] }

export const COMBOS: Record<string, ComboCopy> = {
  'cook+cook': { name: 'Two Dinners', lines: ['Nobody checked. Nobody is sorry.', 'First dinner was very good. Second dinner had notes.'] },
  'cook+mend': { name: 'Stew and a Stitch', lines: ['The tent holds. So does the stew, to the spoon.', 'One of you stirred, one of you sewed, and nothing got mixed up. Much.'] },
  'cook+scout': { name: 'Picnic with a View', lines: ['Lunch went up a hill and is now much better lunch.', 'You can see the whole way from here, and also the pudding.'] },
  'cook+tinker': { name: 'The Improved Ladle', lines: ['It pours from both sides now. This was asked for by nobody.', 'The ladle has a hinge. Supper has a story.'] },
  'cook+tale': { name: 'A Proper Feast', lines: ['The story had three courses and so did dinner.', 'Seconds were served in the pause before the good part.'] },
  'mend+mend': { name: 'Belt and Braces', lines: ['Patched, then patched again by somebody with opinions.', 'There is more thread than tent now. It has never been so sure of itself.'] },
  'mend+scout': { name: 'Socks for the Road', lines: ['The way ahead is known, and your feet are ready to hear about it.', 'One of you found the path. The other found the heel.'] },
  'mend+tinker': { name: 'Good as Slightly New', lines: ['It works, it holds, and it has a small extra pocket.', 'Fixed by one of you, then fixed at by the other.'] },
  'mend+tale': { name: 'Sewing Circle', lines: ['A long seam and a long story, finished within a stitch of each other.', 'Nobody dropped a thread, though the plot wandered off twice.'] },
  'scout+scout': { name: 'Four Good Eyes', lines: ['Two lookouts, two directions, one very thorough report.', 'You both saw the heron. The heron saw both of you.'] },
  'scout+tinker': { name: 'The Folding Telescope', lines: ['It folds. It unfolds. It now also does this other thing.', 'You can see much farther, once somebody finds the right end.'] },
  'scout+tale': { name: 'Tall Tale, Accurate Map', lines: ['Everything on the map is true. Everything about how it was drawn is not.', 'The hill is that high. The goose was not that large.'] },
  'tinker+tinker': { name: 'One Screw Left Over', lines: ['Everything works. The screw is being kept, for its feelings.', 'You took it apart twice and put it together three times. It balances out.'] },
  'tinker+tale': { name: 'Instructions, Performed Aloud', lines: ['Step four got applause.', 'The manual has never had such a good reading, or such a tense middle.'] },
  'tale+tale': { name: 'The Long Version', lines: ['It started before supper and ended with the stars rearranged.', 'You each told half. The halves disagree, beautifully.'] },
};
