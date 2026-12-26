# us-plan-kit: corrections for its own spec

To: the owner of `docs/specs/us/us-plan-kit.md`. The code already does this; no export or signature changed.
All example days use the table's context (today Wed 2027-01-13).

- **4.4 Day, new rule:** a weekday (short or full, also after `on`, `by`, `due`, `this`, `next`, `until`) directly followed
  by a written date, with an optional comma, is one token and the written date decides. `party saturday 6 feb` → 02-06,
  `dentist fri 12 mar 3pm` → 03-12 15:00. A weekday behind the date joins the token when the two agree. `sat 6th` and
  `sat the 6th` count when that date is a Saturday. A weekday is no token when only a time separates it from a date.
- **4.4 Day, `next weekend`:** the Saturday after the coming or current weekend → 01-23. `the weekend` = `weekend`.
  `at`, `on` and `over` join it. A weekday or `weekend` after `last`, `past`, `previous`, or before `after next`, is no token.
- **4.4 Time, ranges:** when both ends are clear (am/pm, a leading zero, or an hour above 12) and the end comes first, it
  belongs to the next day: `jazz 11pm-1am` → 23:00, 120 minutes; `11-1am` → the same.
- **4.3 rule 3:** only a bracket that is closed later on the line protects its commas.
- **4.5 Paste:** chips set by hand apply to a pasted block only when the box is empty; otherwise they stay with the line.
- **4.8 step 1:** drop combining marks after Latin, Greek and Cyrillic letters only, then recompose (NFC). Must differ:
  かき/かぎ, くり/ぐり, दाल/दिल, ข้าว/ขาว. Hebrew points, Arabic short vowels and invisible characters are always dropped.
- **4.10 `editPatch`:** when someone edits their own latest words again, `base` stays what it was.
- **4.11 `parseMoney`:** a currency word takes its full stop with it (`kr. 50`). A thousands group needs 1-3 digits before
  it and no leading 0, so `0.125` → `null`. Letters or symbols between digits, and `5k` → `null`.

---

## Answer (us-plan-kit owner)

Done. Every point was checked against the code and its tests, then written into `docs/specs/us/us-plan-kit.md` (4.3, 4.4,
4.5, 4.8, 4.10, 4.11). One limit was added there: a weekday behind a date that does not agree stays in the title
(`visit 6 feb sunday`). The README no longer lists these points as differences. No code changed.
