// A best that has just been set stays between me and my phone while I am still looking at it: the very next tap may
// put the run into a blind duel, and then its score has to stay in the shell (spec 4.3.2). So what a new best tells the
// partner (the best itself, the feed line, the ping, the statistics) waits until I leave the results or send a chase.
//
// The best document carries `until`, a time after which the partner sees it anyway, so a phone that dies on the results
// screen delays a best by a few minutes and never loses it.

/** The longest a best waits for its player to leave the results screen. */
export const QUIET_MAX_MS = 10 * 60_000;
/** How long it waits for a results screen to appear at all; a game may show its own. */
const GRACE_MS = 1500;

export interface QuietRun { gameId: string; variantId: string; seed: number; score: number; }
export interface News {
  run: QuietRun;
  /** Tell the partner everything. */
  tell(): void;
  /** It went into a blind duel: keep only what carries no score. */
  seal(): void;
  /** It went into a blind duel after it was told: take back what can be taken back. */
  undo(): void;
}

let waiting: News | undefined;
let told: News | undefined;
let screens = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

const same = (a: QuietRun, b: QuietRun): boolean =>
  a.gameId === b.gameId && a.variantId === b.variantId && a.seed === b.seed && a.score === b.score;

function clear(): News | undefined {
  if (timer) clearTimeout(timer);
  timer = undefined;
  const news = waiting;
  waiting = undefined;
  return news;
}

/** Tell whatever is waiting. Called when the results are left, before the next run is saved, and when the app is hidden. */
export function tellNews(): void {
  const news = clear();
  if (!news) return;
  told = news;
  news.tell();
}

export function holdNews(news: News): void {
  tellNews();
  waiting = news;
  timer = setTimeout(tellNews, screens > 0 ? QUIET_MAX_MS : GRACE_MS);
  listen();
}

/** This run is part of a blind duel now. */
export function sealNews(run: QuietRun): void {
  if (waiting && same(waiting.run, run)) clear()!.seal();
  else if (told && same(told.run, run)) {
    const news = told;
    told = undefined;
    news.undo();
  }
}

/** The results are on screen and may still turn into a challenge. Returns the function that ends it. */
export function keepQuiet(): () => void {
  screens += 1;
  if (waiting) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(tellNews, QUIET_MAX_MS);
  }
  let open = true;
  return () => {
    if (!open) return;
    open = false;
    screens -= 1;
    if (screens === 0) tellNews();
  };
}

let listening = false;
/** An app that goes to the background may never come back, so nothing is left waiting in it. */
function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') tellNews();
  });
  window.addEventListener('pagehide', tellNews);
}
