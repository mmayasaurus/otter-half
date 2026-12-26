// One whole recorded game under the normal rules, for development builds: `/new/<mode>/late` starts near its end, because
// thirty turns are too many to click through. Level 2 played both seats with the real dictionary up to `cut`; from there
// on it is the best play each turn, which is what the end-to-end script plays too.
export const LATE_GAME = {
  seed: 1053,
  /** Even, so seat 0 is to move. */
  cut: 30,
  log: (
    'p0rg12r1da1om p1bq1cU1ek1fe p0te14r1qc21t p0jo0uh p0pj0qi p20a2bm2mi2xd p2nt2yo39p p3ae3bt ' +
    'p2ed2pa30r p2lw p24s2fo p0kr0lb p0we17a1ir p1ru1sp p1mu1xe28s2jt p2gl2hi2is p18c1jH1ui25l2ry p1wg1yl ' +
    'p2so33n p27a p2qn p1ke p34i35b scxz sdfu p0fh p09o snvc sleu sino p01z02e03t04a p0cu0nr0yf ' +
    'p06v07i08n p0oe0za p0bx p1gs22e p2vd2wo p37n p16n -'
  ).split(' '),
};

export const lateStart = (): { seed: number; log: string[] } => ({
  seed: LATE_GAME.seed,
  log: LATE_GAME.log.slice(0, LATE_GAME.cut),
});
