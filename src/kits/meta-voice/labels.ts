// Fixed words every module shares (spec 4.8, 4.11) and the length limits copy is written to.

/** Neutral button labels. A decline is one or two flat words; never first person, never a loss. */
export const LABEL = Object.freeze({
  notNow: 'Not now',
  done: 'Done',
  undo: 'Undo',
  save: 'Save',
  skip: 'Skip',
  tryAgain: 'Try again',
  gotIt: 'Got it',
  maybe: 'Maybe',
  close: 'Close',
  cancel: 'Cancel',
  keep: 'Keep it',
  del: 'Delete',
  back: 'Back',
  next: 'Next',
  send: 'Send',
  add: 'Add',
  edit: 'Edit',
  open: 'Open',
  share: 'Share',
  playAgain: 'Play again',
  rematch: 'Rematch',
} satisfies Record<string, string>) as Readonly<{
  notNow: string; done: string; undo: string; save: string; skip: string;
  tryAgain: string; gotIt: string; maybe: string; close: string;
  cancel: string; keep: string; del: string; back: string; next: string; send: string;
  add: string; edit: string; open: string; share: string; playAgain: string; rematch: string;
}>;

/** The only two strings a sealed notice shows on a lock screen or in a toast. */
export const SEALED: Readonly<{ title: string; body: string }> = Object.freeze({
  title: 'A bottle washed up',
  body: 'Open it whenever you like.',
});

/** Length limits in code points, counted after placeholders are filled (names at 12). */
export const LIMITS: Readonly<{
  noticeTitle: { partner: 40; turn: 32; app: 36 };
  noticeBody: { partner: 110; turn: 80; app: 100 };
  toastTitle: 28; toastBody: 60; feedLine: 80; button: 18; chip: 22; tab: 10;
  title: 36; emptyBody: 90; tagline: 60; name: 12;
}> = Object.freeze({
  noticeTitle: Object.freeze({ partner: 40, turn: 32, app: 36 } as const),
  noticeBody: Object.freeze({ partner: 110, turn: 80, app: 100 } as const),
  toastTitle: 28,
  toastBody: 60,
  feedLine: 80,
  button: 18,
  chip: 22,
  tab: 10,
  title: 36,
  emptyBody: 90,
  tagline: 60,
  name: 12,
});
