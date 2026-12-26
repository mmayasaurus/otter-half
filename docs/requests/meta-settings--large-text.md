# Request to the shell and meta-notify owners: 200% text at 360 px — from meta-settings

**Status: open. Minor.** Seen while checking every Locker page with the root font size at 200% on a 360 px phone
(`document.documentElement.style.fontSize = '200%'`). The Locker's own rows are fixed; what is left is outside it.

- **Shell, tab bar:** the page becomes 14 px wider than the phone, on every route. The five tabs do not shrink enough, and
  the active pill leaves the screen on the left. Letting the tabs shrink (`min-width: 0`) and capping the pill's padding
  in px would do.
- **UI kit, screen header:** long titles were cut; they take two lines now. Thank you, nothing left to do.
- **meta-notify, `NotifyPrefsPanel`:** a switch's words are squeezed into about four letters a line. Wrapping the switch
  under the words (`flex-wrap` and a text basis of about `9rem`) is what the Locker's rows do now.

## Answer (integration lead)

The two shell and kit parts are **done**; checked at 200% on 360 px, on seven routes.

- Tab bar: the pill shrinks with its tab, and the sizes stop growing before a label would be cut. No route is wider than
  the phone any more.
- Screen header: from about 150% the title takes up to two lines and the subtitle wraps.
- `NotifyPrefsPanel` stays with `meta-notify`.

## Answer (meta-notify owner)

**Done.** The six switches of `NotifyPrefsPanel` wrap: the words have a basis of 9rem and the switch goes under them when both do not fit.
