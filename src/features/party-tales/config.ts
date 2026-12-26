// Names of what this module keeps, and its few numbers.
export const MODULE_ID = 'party-tales';

/** Shared: one for each tale the two of you finished. The id is the session's. */
export const RUNS = 'party-tales.runs';
/** Private: how far I have read in an open tale. The id is `<sessionId>.<memberId>`. */
export const PLACES = 'party-tales.places';
/** Private: the tales I read with Barnacle. */
export const SOLO = 'party-tales.solo';

export const LANTERN_CHANNEL = 'party-tales.lantern';
/** Presence key: which tale is open on this phone. */
export const HERE_KEY = 'party-tales.sid';

export const MY_TEXT_SIZE = 'party-tales.textSize';
export const MY_SEEN = 'party-tales.seenEndings';
export const OUR_READ_ALOUD = 'party-tales.readAloud';

export const PLACE_DAYS = 45;
export const DAY_MS = 86_400_000;
/** After this long a tale that came from Moonpath is an ordinary tale again. */
export const LAUNCH_FRESH_MS = 6 * 3_600_000;

export const placeId = (sessionId: string, me: string): string => `${sessionId}.${me}`;
