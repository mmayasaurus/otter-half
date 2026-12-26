// @/core/ui: the Otter Half design system. Reference: docs/api/ui.md
export { cx, useKeyboardInset, useOverlayLayer } from './internal';
export type { Tone, OverlayLayerOptions } from './internal';
export { renderIcon } from './icon';
export type { IconLike, IconComponent } from './icon';

export { Screen, Section, Card, ListRow, Divider, Stack, Row, toneOfFeature } from './layout';
export type { ScreenProps, SectionProps, CardProps, ListRowProps, DividerProps, StackProps, RowProps } from './layout';

export { Button, IconButton, Fab, Chip, SegmentedControl, Tabs, TabPanel } from './controls';
export type {
  ButtonProps, ButtonVariant, ControlSize, IconButtonProps, FabProps, ChipProps, Choice, ChoiceOption, SegmentedControlProps,
  TabOption, TabsProps, TabPanelProps,
} from './controls';

export { TextField, TextArea, Select, Switch, Checkbox, Slider, Stepper, ChipGroup } from './fields';
export type {
  FieldBase, TextFieldProps, TextAreaProps, SelectProps, SelectOption, SwitchProps, CheckboxProps, SliderProps, StepperProps,
  ChipGroupProps,
} from './fields';
export { EmojiPicker, EMOJI_CATEGORIES } from './emoji';
export type { EmojiPickerProps, EmojiCategory } from './emoji';

export { Sheet, Dialog, Menu } from './overlays';
export type { SheetProps, DialogProps, MenuProps, MenuItem, MenuTriggerProps } from './overlays';
export { UiRoot, confirmDialog, promptDialog, toast } from './hosts';
export type { ConfirmOptions, PromptOptions, ToastOptions } from './hosts';

export { Avatar, AvatarPair, WaitingForPartner, PartnerGate } from './people';
export type { AvatarProps, AvatarPairProps, WaitingForPartnerProps, PartnerGateProps } from './people';
export {
  OtterAvatar, OTTER_FURS, OTTER_EYES, OTTER_MOODS, OTTER_COSMETICS, MEMBER_COLORS, DEFAULT_OTTER_LOOK, otterLookFrom,
} from './otter';
export type { OtterAvatarProps, OtterMood, OtterEyes, OtterFur, OtterCosmetic, MemberColor } from './otter';

export { Badge, ProgressBar, ProgressRing, EmptyState, Spinner, Skeleton, Countdown, TimeAgo, Currency, CurrencyIcon } from './feedback';
export type {
  BadgeProps, ProgressBarProps, ProgressRingProps, EmptyStateProps, SpinnerProps, SkeletonProps, CountdownProps, TimeAgoProps,
  CurrencyProps, CurrencyKind,
} from './feedback';

export {
  formatRelative, formatDay, formatDate, formatClock, formatTime, formatDuration, formatCount, calendarDayDiff,
} from './format';
export type { DurationStyle, When } from './format';
