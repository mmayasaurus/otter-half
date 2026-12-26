# UI kit (`@/core/ui`)

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

**Must know:** every screen renders one `<Screen>`. Overlays render beside the app, not inside your screen. With reduced
motion `transitionend` never fires. Tailwind's stock colours do not exist here.

The design system: tokens, components, overlays, otters and small formatters. Everything below is exported from
`@/core/ui`; never import a file inside `src/core/ui`. The live gallery is at
`http://127.0.0.1:5173/src/core/ui/dev/gallery.html` (`?theme=dark`, `#inputs`, `#overlays` …).

Contents: 1 Rules · 2 Tokens · 3 Layout · 4 Actions and choices · 5 Inputs · 6 Overlays · 7 People and otters ·
8 Feedback · 9 Helpers · 10 Which component for which job · 11 Screen recipes

## 1. Rules

- **Tokens only.** Tailwind's stock palette is removed, so `bg-blue-500` produces nothing. Use the utilities in
  section 2. The only raw colours allowed are in SVG or canvas art, and in a member's own `color`.
- **Every screen is a `Screen`.** It owns the header, back button, scrolling, safe areas and keyboard. Never add
  `h-screen`, `overflow-auto` or `position: fixed` of your own around it.
- **All inputs are controlled**: `value` + `onChange(value)` (the value, not the event), and take a `label`.
- `className` is passed through everywhere and Tailwind utilities win over the kit's own styles. Use it for layout
  (margin, width, grid), not to restyle a component.
- Touch targets are already at least 44 px. Keep 8 px between separate targets.
- An `icon` prop (`IconLike`) takes a Lucide component (`icon={Plus}`), an element (`icon={<Plus />}`) or an emoji
  (`icon="🌊"`).
- `tone` is one of `primary accent good warn bad shell pearl cove together play adventure neutral`. A `Screen` sets
  the tone of everything inside it from the feature's category, so you rarely pass it.
- Copy: sentence case, plain verbs, no blame. A button says what it does ("Delete list"), and a toast repeats the
  verb ("List deleted").

## 2. Tokens

| Token | Utilities | Meaning |
| --- | --- | --- |
| `bg` | `bg-bg` | the app background (sand / night water) |
| `surface`, `surface-2` | `bg-surface` `bg-surface-2` | paper (cards, sheets) · wells and tracks |
| `ink`, `ink-2`, `ink-3` | `text-ink` … | primary · secondary · muted text. All pass AA on every surface |
| `line`, `line-strong` | `border-line` `border-line-strong` | quiet dividers · control outlines (3:1) |
| `primary` | `bg-primary text-primary-ink` · `bg-primary-soft` · `text-primary` | main actions |
| `accent` | same pattern | hearts, highlights, "new" |
| `good` `warn` `bad` | same pattern | status |
| `shell` `pearl` | same pattern | the two currencies |
| `cove` `together` `play` `adventure` | same pattern | category accents |
| `tone` | `bg-tone text-tone-ink` · `bg-tone-soft` · `text-tone` · `border-tone` | the accent of the surrounding `Screen` / toned component; **prefer this in features** |
| `scrim` | `bg-scrim` | dim layer behind overlays |

For each colour `x`: put `text-x-ink` on `bg-x`; put `text-ink`, `text-ink-2` or `text-x` on `bg-x-soft`. Those
pairs, and `text-x` on `bg`, `surface` and `surface-2`, are checked for WCAG AA in both themes. `text-ink-3` on a
soft tint is not.

In canvas code read tokens as CSS variables: `getComputedStyle(document.documentElement).getPropertyValue('--oh-primary')`
(names: `--oh-` + token). `dark:` variants work and follow the app theme.

| Other utilities | |
| --- | --- |
| Type | `font-display` (Fraunces: titles, scores), `font-body` (Nunito, the default), `nums` (tabular numerals) |
| Shape | `rounded-card` 22 px, `rounded-control` 16 px, `rounded-pill` |
| Depth | `shadow-card`, `shadow-pop` |
| Safe area | `pt-safe pb-safe pl-safe pr-safe px-safe py-safe mt-safe mb-safe`, plus spacing: `pb-safe-4` |
| Keyboard | `pb-kb`, `mb-kb` (height of the on-screen keyboard, 0 when closed) |
| Texture | `bg-speckle` over a background colour |
| Motion | `ease-squish` (overshoot, for presses and pops), `ease-glide` (for things that travel) |
| Scroll | `scrollbar-none` |

`h1`–`h3` use the display face by themselves; set the size with `text-xl` and so on. Themes: `html[data-theme]` is
`light`, `dark`, or `system`/absent to follow the phone. The shell sets it.

A dark patch in a light app: put the class `oh-night` on the element. Every token and `dark:` variant inside it is the
night one. For a whole screen use `<Screen night>`.

**Large text** (up to 200%): sizes are in rem, so everything grows with the phone's setting. In little room the kit rearranges
by itself: a `Screen` title takes two lines, a `ListRow`'s `trailing` and a `Section`'s `action` move under the text, a
`SegmentedControl` stacks (two options with long words sooner than two short ones), header buttons stop at 48 px. For rows of your own use `flex-wrap` with a minimum width in rem on the text, never a fixed width.

**Reduced motion** (the phone's setting or ours) switches every CSS transition off, so **`transitionend` never fires**:
do not wait for it without a timer. CSS animations jump to their last frame and still fire `animationend`.

## 3. Layout

### `Screen`

| Prop | Type | Default | |
| --- | --- | --- | --- |
| `title` | `ReactNode` | | one line, truncated |
| `subtitle` | `ReactNode` | | one quiet line |
| `back` | `boolean \| () => void` | `true` | `true` = `useNav().back()`; a function = your own; `false` = none (hubs) |
| `backLabel` | `string` | `'Back'` | |
| `actions` | `ReactNode` | | header right: at most 2–3 `IconButton`s, a `Menu`, or a `Currency pill` |
| `headerExtra` | `ReactNode` | | stays put under the title: `Tabs`, a search `TextField` |
| `footer` | `ReactNode` | | sticky, in the thumb zone, rises with the keyboard |
| `scroll` | `boolean` | `true` | `false`: fixed column layout (boards, canvases); children may use `flex-1 min-h-0` |
| `padded` | `boolean` | `true` | `false`: edge to edge |
| `tone` | `Tone` | from the feature id | |
| `night` | `boolean` | `false` | a dark screen in either theme (bedtime, stargazing); sheets, dialogs and menus opened from it are dark too |
| `hideHeader` | `boolean` | `false` | immersive screens; the body then starts below the status bar |
| `bodyRef`, `onBodyScroll` | | | the scrolling element |
| `className`, `bodyClassName` | | | |

```tsx
<Screen title="Lists" subtitle="3 open" actions={<IconButton label="Search" icon={Search} onClick={search} />}
        footer={<Button block onClick={add}>Add list</Button>}>…</Screen>
```

### `Section`, `Card`, `ListRow`, `Divider`, `Stack`, `Row`

- `Section { title?, description?, action?, …section attributes }`: heading + content; consecutive sections space
  themselves. `<Section title="This week" action={<Button size="sm" variant="ghost">See all</Button>}>`
- `Card { variant?: 'raised' | 'flat' | 'inset' | 'outline'; tone?; padded?: boolean | 'sm' | 'md' | 'lg'; onClick?;
  disabled?; as? }`: with `onClick` the whole card is a button (then put no other buttons inside).
  `<Card tone="together" onClick={open}>…</Card>`
- `ListRow { title; subtitle?; leading?; trailing?; onClick?; chevron?; selected?; disabled?; clamp?; tone? }`: a
  string `leading` (an emoji) gets a tinted tile. `clamp={false}` lets text wrap. Put rows in a
  `<Card padded={false}>`; they draw their own dividers.
  `<ListRow leading="🛒" title="Groceries" subtitle="4 left" onClick={open} />`. A row with `onClick` is a button:
  do not put a Switch or a button in its `trailing`. For a row with its own control, omit `onClick`.
- `Divider { label?, wavy?, inset? }`: `<Divider label="Yesterday" />`; `wavy` is for special moments.
- `Stack { gap = 3, align?, justify?, as? }` column, `Row { gap = 2, align?, justify?, wrap?, as? }` line. `gap`
  counts 4 px steps. `<Stack gap={4}>`, `<Row justify="between">`
- `toneOfFeature(featureId): Tone`: the category accent of a feature.

## 4. Actions and choices

- `Button { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'; size?: 'sm' | 'md' | 'lg'; block?;
  loading?; icon?; iconRight?; …button attributes }`. One `primary` per screen. `loading` keeps the width and ignores
  taps. `<Button icon={Plus} loading={busy} onClick={save}>Add item</Button>`
- `IconButton { label (required); icon | children; variant?: 'plain' | 'soft' | 'tone' | 'solid'; size?; badge?:
  number | true }`. `<IconButton label="Inbox" icon={Bell} badge={3} onClick={open} />` (announced "Inbox, 3 new")
- `Fab { label; icon; onClick; extended?; variant?: 'accent' | 'primary'; position?: 'right' | 'left' | 'center';
  disabled? }`. Render it anywhere inside a `Screen`; it floats over the body, above the footer, and the body gets
  extra room at the end. `<Fab label="New note" icon={Plus} onClick={add} />`
- `Chip { children; icon?; selected?; onClick?; onRemove?; removeLabel?; size?: 'sm' | 'md'; tone?; disabled? }`.
  Without handlers it is a plain tag. `<Chip selected={mine} onClick={toggle}>Mine</Chip>`
- `SegmentedControl { label; options; value; onChange; size?; block? = true }` for 2–4 short options. `options` are
  strings or `{ value, label, icon?, disabled?, ariaLabel? }`. When they do not fit side by side (large text, a narrow
  box) it changes to two columns by itself.
  `<SegmentedControl label="Mode" options={['Easy', 'Hard']} value={mode} onChange={setMode} />`
- `ChipGroup { label; options; value; onChange; multiple?; …field props }`: labelled, wrapping chips; one choice, or
  with `multiple` an array. `<ChipGroup label="Mood" multiple options={moods} value={picked} onChange={setPicked} />`
- `Tabs { label; tabs; value; onChange; fit?; idPrefix? }` + `TabPanel { idPrefix; value; children }`. `tabs` are
  options with an optional `badge` count. Goes in `Screen.headerExtra`.
  `<Tabs label="Lists" tabs={[{ value: 'open', label: 'Open', badge: 2 }, { value: 'done', label: 'Done' }]} value={tab} onChange={setTab} />`

Type note: with inline string options TypeScript widens to `string`. For a union, type the state
(`useState<'a' | 'b'>('a')`) and the options array (`as const`).

## 5. Inputs

All fields take `label` (required), `hideLabel?`, `hint?`, `error?`, `optional?`, `disabled?`, `className?`. `error`
replaces the hint and marks the field invalid; say how to fix it. Fields with the control beside the label (`Switch`,
`Stepper`) show the hint under the label, and wrap when there is no room.

- `TextField { value: string; onChange; onSubmit?(value) (Enter); leading?; trailing?; clearable?; showCount?;
  …input attributes (type, placeholder, maxLength, inputMode, autoComplete, autoFocus …) }`
  `<TextField label="List name" value={name} onChange={setName} maxLength={40} onSubmit={save} />`
- `TextArea { value; onChange; minRows? = 3; maxRows? = 10; showCount?; onSubmit?; submitOnEnter?; …textarea
  attributes }` grows with its text. `<TextArea label="Note" value={text} onChange={setText} maxLength={500} showCount />`
- `Select { options: (string | { value, label, disabled? })[]; value; onChange; placeholder?; leading? }` opens the
  phone's own picker. `<Select label="Repeat" options={[{ value: 'week', label: 'Every week' }]} value={repeat} onChange={setRepeat} />`
- `Switch { label; value: boolean; onChange; description?; leading?; hideLabel?; disabled? }`: a setting that applies
  at once; the whole row is the target. `<Switch label="Sounds" value={on} onChange={setOn} />`
- `Checkbox { label: ReactNode; value: boolean; onChange; description?; indeterminate?; strike?; hideLabel?; disabled? }`
  `<Checkbox label="Oat milk" value={done} onChange={setDone} strike />`
- `Slider { value; onChange; onCommit?; min? = 0; max? = 100; step? = 1; showValue? = true; formatValue?; ends?; tone? }`.
  Save in `onCommit` (finger lifted), not on every `onChange`.
  `<Slider label="Energy" min={1} max={10} value={n} onChange={setN} onCommit={save} ends={['Sleepy', 'Zoomy']} />`
- `Stepper { value; onChange; min? = 0; max? = 99; step? = 1; formatValue?; inline? = true }`: hold to run.
  `<Stepper label="Rounds" min={1} max={9} value={rounds} onChange={setRounds} />` (its buttons are named "More Rounds" / "Less Rounds")
- `EmojiPicker { label; value; onChange; options? }`: about 330 emoji in groups plus recents; `options` limits it to
  your own short set. Put the full picker in a `Sheet`. Data: `EMOJI_CATEGORIES`.

## 6. Overlays

All of them trap focus and return it, close on Escape, on a tap outside and on the **phone's back gesture**, and
respect the keyboard and safe areas. They render into `document.body`.

- `Sheet { open; onClose; title?; description?; label?; footer?; size?: 'auto' | 'half' | 'full'; dismissible? = true;
  padded? = true; tone?; initialFocus?; bodyRef? }`: drag the top down to close. Give it a `title` (or a `label`).
  Its content unmounts when closed, so keep a draft in the parent if it must survive.
- `Dialog { open; onClose; title; body?; actions?; icon?; tone?; dismissible? = true; role?; initialFocus?; children? }`
- `confirmDialog(opts | 'Question?'): Promise<boolean>` with `{ title; body?; confirmLabel? = 'OK'; cancelLabel? =
  'Cancel'; danger?; icon?; tone? }`
- `promptDialog(opts | 'Question?'): Promise<string | null>` with `{ title; body?; label?; placeholder?;
  initialValue?; confirmLabel? = 'Save'; cancelLabel?; maxLength?; multiline?; required? = true; validate?;
  inputMode?; icon?; tone? }`. Resolves trimmed text, `null` when cancelled.
- `toast(message, { tone?; icon?; duration?; action?: { label, onClick }; key? }): () => void`: at the top of the
  screen, three at a time, the rest wait. The same `key` (or the same text) replaces instead of stacking. Returns a
  function that closes it. Swipe up dismisses.
- `Menu { label; items; icon?; trigger?; disabled? }` with items `{ label; onSelect; icon?; danger?; disabled?; hint?;
  checked? }`, `'divider'`, or a falsy value (skipped).
- `useOverlayLayer({ active; onClose; dismissible?; closeOnBack?; panel; initialFocus? })`: for a full-screen layer you
  draw yourself (a book, "pass the phone"). It joins the one overlay stack, so focus, Escape and the back gesture behave
  like a `Sheet`. `panel` is a ref to the layer's element. Prefer `Sheet` whenever it will do. Type: `OverlayLayerOptions`.
- `UiRoot`: hosts toasts and the promise dialogs. **The shell renders it once**; only a standalone demo page
  renders its own.

```tsx
const leave = async () => {
  if (await confirmDialog({ title: 'Leave this game?', body: 'Your board is saved for later.', confirmLabel: 'Leave' })) nav.back();
};
<Menu label="List options" items={[
  { label: 'Rename', icon: Pencil, onSelect: rename },
  isMine && { label: 'Delete list', icon: Trash2, danger: true, onSelect: remove },
]} />
<Menu label="Sort" items={sorts} trigger={(p) => <Button {...p} size="sm" variant="secondary">Sort</Button>} />
```

Navigating right after an overlay closes is safe: the promise dialogs and menu items run your code once the overlay's
history entry is gone, and `setOpen(false); nav.back()` or `nav.go(…)` in a sheet's button works too. A sheet that is a
route of its own may pass `onClose={nav.back}`: one gesture steps back once.

## 7. People and otters

- `Avatar { member: Member | null; size? = 40; presence?: boolean | 'online' | 'offline'; mood?; ring? = true;
  decorative? }`: the member's otter in their colour. `presence` looks it up live. `null` draws a dashed "?" ring.
  Set `decorative` when the name is written beside it.
- `AvatarPair { members?; size?; presence?; moods? }`: both of you by default.
- `WaitingForPartner { title?; body?; onNudge?; nudgeLabel?; nudged?; action?; compact?; partner?; mood? }`: `onNudge`
  should call `notify.partner(…)`; the button then rests as "Nudge sent". `compact` is one row for lists; its button says "Nudge". Always offer an `action` if there is
  something to do alone. `body={null}` hides the text.
- `PartnerGate { children | (partner) => node; fallback?; title?; body?; compact?; onInvite?; partner? }`: shows its
  children once the second partner has joined, an invite card until then.
- `OtterAvatar { look: OtterLook; size? = 64; mood?: 'calm' | 'happy' | 'excited' | 'sleepy' | 'love' | 'worried';
  animated? = true; title? }`: head and shoulders, crisp from 24 to 240 px. Decorative unless it has a `title`. Hats
  may reach slightly above its box: leave a few px of headroom.
- `otterLookFrom(seed): OtterLook`: a stable random otter (AI opponents, demos). `DEFAULT_OTTER_LOOK`.

Data for pickers: `OTTER_FURS` (`{ id, name, fur, belly }[]`), `OTTER_EYES`, `OTTER_MOODS`, `OTTER_COSMETICS`
(`{ hat, accessory, held, pattern }`, each `{ id, name }[]`), `MEMBER_COLORS` (`{ id, name, color }[]`).

| Slot of `OtterLook` | Cosmetic ids (anything else is ignored) |
| --- | --- |
| `eyes` | `round` `sleepy` `sparkle` `wink` |
| `hat` | `beanie` `straw` `captain` `shell-crown` `party` `flower` `kelp` |
| `accessory` | `scarf` `glasses` `shades` `bowtie` `pearls` `bandana` |
| `held` (drawn from 34 px up) | `shell` `heart` `starfish` `pebble` `daisy` `mug` |
| `pattern` | `freckles` `blaze` `mask` `tuft` (hidden under a hat) `rosy` |

Fur ids: `river chestnut honey cocoa driftwood storm snow ink lagoon coral plum moss`. Member colours: `coral teal gold
lilac rose sky moss tangerine`. A `hat-` / `accessory-` style prefix on an id is accepted.

## 8. Feedback

- `Badge { children | count; max? = 99; dot?; icon?; tone?; variant?: 'soft' | 'solid' | 'outline'; label? }`:
  `<Badge tone="good">Done</Badge>`, `<Badge count={unread} variant="solid" tone="accent" label={`${unread} unread`} />` (nothing at 0)
- `ProgressBar { value; max? = 1; label; showValue?: boolean | string; size?; tone? }`:
  `<ProgressBar label="Packing" value={3} max={10} showValue="3 of 10" />`
- `ProgressRing { value; max? = 1; label; size? = 56; stroke?; tone?; children? }`: children sit in the middle.
- `EmptyState { icon?; title; body?; action?; compact?; tone? }`
- `Spinner { size? = 24; label? = 'Loading'; inherit? }`: only for waits the person started.
- `Skeleton { variant?: 'block' | 'text' | 'circle' | 'card'; width?; height?; lines?; className? }`: only while
  `loading` from `useCollection` is true.
- `Countdown { to (epoch ms); onEnd?; format?: 'clock' | 'short' | 'long'; urgentUnder?; doneLabel? }`: runs on the
  shared server clock. `<Countdown to={now() + 60_000} urgentUnder={10_000} onEnd={finish} />`
- `TimeAgo { ts }`: refreshes itself.
- `Currency { kind: 'shells' | 'pearls'; amount; size?; pill?; showLabel?; signed? }`: `<Currency kind="shells" amount={5} signed />`.
  `CurrencyIcon { kind; size? }` is just the art.

## 9. Helpers

| | |
| --- | --- |
| `cx(...classes)` | join class names, skipping falsy ones |
| `useKeyboardInset(): number` | px of on-screen keyboard; `Screen` and `Sheet` already handle it |
| `formatRelative(ts, now?)` | 'just now', '5 min ago', 'yesterday', 'in 3 days', 'Mar 4' |
| `formatDay(tsOrDayKey, now?)` | 'Today', 'Yesterday', 'Monday', 'Mon, Mar 4', 'Mar 4, 2025' |
| `formatDate(tsOrDayKey, now?)` | 'Mar 4' / 'Mar 4, 2025' |
| `formatTime(ts)` | '3:45 PM' in the phone's own style |
| `formatDuration(ms, 'clock' \| 'short' \| 'long', 'floor' \| 'ceil')` | '4:05', '4m 5s', '4 minutes' |
| `formatClock(n)` | an epoch time → time of day; a duration in ms → '4:05' |
| `formatCount(n)` | '1,234', '12.3k' |
| `calendarDayDiff(a, b)` | whole local days from `b` to `a` |
| `renderIcon(icon)` | draw an `IconLike` in your own component |

`now` defaults to the phone clock; pass `now()` from `@/core/sdk` where both phones must agree. Day keys are the
`'YYYY-MM-DD'` strings of `day.today()`.

## 10. Which component for which job

| Job | Use | Not |
| --- | --- | --- |
| The main thing to do here | `Button block` in `Screen.footer` | a button at the end of a long scroll |
| Add to a long list | `Fab`, or a footer button | both at once |
| 2–4 short options, applies now | `SegmentedControl` | `Tabs` (those switch views) |
| Options that need more room, or several at once | `ChipGroup` | a column of `Checkbox`es for 3 words |
| A long list of options | `Select` | 12 chips |
| On/off that applies now | `Switch` | `Checkbox` |
| Ticking things off | `Checkbox` | `Switch` |
| A small whole number | `Stepper` | `TextField type="number"` |
| A feeling on a scale | `Slider` with `ends` | `Stepper` |
| A form with 1 field | `promptDialog` | a new screen |
| A form with 2–5 fields | `Sheet` with the button in `footer` | `Dialog` |
| Yes or no, or a destructive step | `confirmDialog` (`danger`) | a `Sheet` |
| It worked, or undo | `toast` | `Dialog` |
| Something went wrong with a field | the field's `error` | `toast` |
| Rarely used actions | `Menu` in `actions` | a row of five icons |
| Waiting on the partner | `WaitingForPartner` | `Spinner` |
| Nothing here yet | `EmptyState` with one action | blank space |

Keep cards for things that are objects (a memory, a match, a pet). Plain text, headings and forms sit directly on the
background; do not wrap every section in a `Card`, and never put a raised card inside a raised card (use `inset`).

## 11. Screen recipes

**List**

```tsx
<Screen title="Lists">
  {docs.length === 0 && !loading ? (
    <EmptyState icon="🧺" title="Nothing on the list" body="Add the first thing and it shows up on both phones."
                action={<Button onClick={add}>Add a list</Button>} />
  ) : (
    <Card padded={false}>
      {docs.map((d) => <ListRow key={d.id} leading={d.data.icon} title={d.data.name} onClick={() => nav.go(`/list/${d.id}`)} />)}
    </Card>
  )}
  <Fab label="New list" icon={Plus} onClick={add} />
</Screen>
```

**Detail**

```tsx
<Screen title={trip.name} subtitle={formatDay(trip.date)} actions={<Menu label="Trip options" items={items} />}>
  <Section title="Packing"><Card padded={false}>…</Card></Section>
  <Section title="Notes"><p className="text-ink-2">{trip.notes}</p></Section>
</Screen>
```

**Form in a sheet**

```tsx
<Sheet open={open} onClose={close} title="New plan" footer={<Button block disabled={!name.trim()} onClick={save}>Save plan</Button>}>
  <Stack gap={4}>
    <TextField label="What" value={name} onChange={setName} />
    <TextArea label="Notes" optional value={notes} onChange={setNotes} />
  </Stack>
</Sheet>
```

**Game**

```tsx
<Screen title="Tidepool" scroll={false} padded={false}
        actions={<IconButton label="How to play" icon={CircleHelp} onClick={help} />}
        footer={<Row><Button variant="secondary" onClick={undo}>Undo</Button><Button className="flex-1" onClick={play}>Play word</Button></Row>}>
  <div className="min-h-0 flex-1">{/* board or GameCanvas */}</div>
</Screen>
```

**Waiting for the partner**

```tsx
<WaitingForPartner
  body="They have until tonight, and so do you."
  onNudge={() => notify.partner({ feature: 'us-questions', title: 'Your turn to answer', link: link('us-questions') })}
  action={<Button variant="ghost" onClick={practice}>Practise alone</Button>}
/>
```

**Two-player parts before pairing**: wrap them in `<PartnerGate>{(partner) => <Versus opponent={partner} />}</PartnerGate>`.

**Tests**: overlays need `<UiRoot />` in the tree for `confirmDialog`, `promptDialog` and `toast`. In Playwright select by
role and name: `getByRole('button', { name: 'Add item' })`, `getByLabel('List name')`, `getByRole('switch', { name: 'Sounds' })`,
`getByRole('dialog', { name: 'New plan' })`.
