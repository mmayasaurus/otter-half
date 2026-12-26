// Word lists for the clue hints (spec 6.3). All lower case.
const set = (s: string): ReadonlySet<string> => new Set(s.split('|').map((w) => w.trim()));

export const NUMBER_WORDS = set('zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|'
  + 'seventy|eighty|ninety|hundred|thousand|half|quarter|third|percent|double|triple');

/** Single words and two-word phrases. */
export const INTENSITY_WORDS = set('very|slightly|extremely|somewhat|super|really|totally|completely|mostly|almost|barely|quite|fairly|'
  + 'rather|kinda|sorta|mildly|hugely|utterly|nearly|deeply|incredibly|partly|entirely|absolutely|moderately|insanely|terribly|'
  + 'a bit|a little|a lot|kind of|sort of|not very|way too|so much|too much|more than|less than|not really');

export const POSITION_WORDS = set('middle|halfway|centre|center|between|left|right|leftish|rightish|edge|toward|towards|nearer|closer|far');

/** Harmless overlaps with an end of the line that are not worth a hint. */
export const STOP_WORDS = set('with|from|that|this|then|than|when|what|where|which|while|have|does|have|into|onto|over|under|after|'
  + "before|about|around|every|some|just|only|also|even|been|being|were|will|would|could|can't|isn't|don't|it's|we'd|they|them|their|"
  + 'there|here|your|ours|somebody|everybody|nobody|without|because|better|worth|thing|things');
