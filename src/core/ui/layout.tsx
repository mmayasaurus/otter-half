// Layout: Screen (the scaffold every screen uses), Section, Card, ListRow, Divider, Stack and Row.
import {
  createContext,
  createElement,
  useCallback,
  useEffect,
  useState,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
  type UIEvent,
} from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { cx, ensureKeyboardTracking, type Tone } from './internal';

/* ---------------------------------------------------------------------------------------------------------
   Screen
   --------------------------------------------------------------------------------------------------------- */

const PREFIX_TONE: Record<string, Tone> = {
  pet: 'cove',
  us: 'together',
  word: 'play',
  arcade: 'play',
  table: 'play',
  party: 'play',
  rpg: 'adventure',
  meta: 'primary',
};

/**
 * The category accent of a feature id ('us-lists' → 'together'); 'primary' when it has none. Reads the id prefix
 * only: importing the registry here would pull every feature manifest into anything that uses the UI kit.
 */
export function toneOfFeature(featureId: string | null | undefined): Tone {
  if (!featureId) return 'primary';
  return PREFIX_TONE[featureId.split('-')[0]] ?? 'primary';
}

/** Where a Screen lets floating things (the Fab) attach, above the body and clear of the footer. */
export const FloatLayerContext = createContext<HTMLElement | null | undefined>(undefined);

/** The tone of the Screen an overlay was opened from (overlays render outside it, so CSS cannot inherit it). */
export const ScreenToneContext = createContext<Tone | undefined>(undefined);

/** True inside `<Screen night>`: overlays opened from it are at night too. */
export const ScreenNightContext = createContext(false);

export interface ScreenProps {
  /** Shown in the header in the display face. */
  title?: ReactNode;
  /** One quiet line under the title. */
  subtitle?: ReactNode;
  /**
   * The back button. Default `true`: goes back with `useNav().back()`. Pass a function to handle it yourself
   * (leave a game, discard a draft), or `false` for a top-level screen with nowhere to go back to.
   */
  back?: boolean | (() => void);
  /** Header buttons on the right — IconButtons, a Menu, a Currency pill. Keep it to two or three. */
  actions?: ReactNode;
  /** Sticky footer in the thumb zone: the main action(s) of the screen. Rises above the keyboard. */
  footer?: ReactNode;
  /** Default `true`: the body scrolls. `false` for full-bleed, fixed layouts (boards, canvases). */
  scroll?: boolean;
  /** Default `true`: comfortable padding around the body. `false` to run content edge to edge. */
  padded?: boolean;
  /** Category accent for the header wash and for `text-tone` / `bg-tone-soft` inside. Default: the feature's category. */
  tone?: Tone;
  /** Extra header content under the title row that stays put while the body scrolls (Tabs, a search field). */
  headerExtra?: ReactNode;
  /**
   * This screen at night whatever the theme is: the dark tokens apply to its header, body and footer and to the sheets,
   * dialogs and menus opened from it. For screens made for a dark room; everything else follows the theme.
   */
  night?: boolean;
  /** Hide the header entirely (immersive game screens). The body then starts below the status bar. */
  hideHeader?: boolean;
  /** Accessible name for the back button. Default 'Back'. */
  backLabel?: string;
  /** Ref to the scrolling body element (scroll to bottom in a chat, read scroll position). */
  bodyRef?: Ref<HTMLDivElement>;
  /** Called when the body scrolls. */
  onBodyScroll?: (event: UIEvent<HTMLDivElement>) => void;
  className?: string;
  bodyClassName?: string;
  children?: ReactNode;
}

export function Screen({
  title,
  subtitle,
  back = true,
  actions,
  footer,
  scroll = true,
  padded = true,
  tone,
  headerExtra,
  night = false,
  hideHeader = false,
  backLabel = 'Back',
  bodyRef,
  onBodyScroll,
  className,
  bodyClassName,
  children,
}: ScreenProps) {
  const nav = useNav();
  const [scrolled, setScrolled] = useState(false);
  const [floatLayer, setFloatLayer] = useState<HTMLElement | null>(null);
  const resolvedTone = tone ?? toneOfFeature(nav.featureId);
  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  const showBack = back !== false;

  useEffect(() => {
    ensureKeyboardTracking();
  }, []);

  const onScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      const next = event.currentTarget.scrollTop > 4;
      setScrolled((prev) => (prev === next ? prev : next));
      onBodyScroll?.(event);
    },
    [onBodyScroll],
  );

  const goBack = () => {
    if (typeof back === 'function') back();
    else nav.back();
  };

  return (
    <ScreenToneContext.Provider value={resolvedTone}>
      <ScreenNightContext.Provider value={night}>
        <div
          className={cx('oh-screen', night && 'oh-night', className)}
          data-tone={resolvedTone}
          data-scrolled={scrolled ? 'true' : undefined}
          data-footer={hasFooter ? 'true' : undefined}
        >
          {!hideHeader && (
            <header className="oh-screen__header">
              <div className="oh-screen__bar" data-back={showBack ? 'true' : 'false'}>
                {showBack && (
                  <button type="button" className="oh-iconbtn" aria-label={backLabel} onClick={goBack}>
                    <ArrowLeft aria-hidden="true" strokeWidth={2.4} />
                  </button>
                )}
                <div className="oh-screen__titles">
                  {title !== undefined && title !== null && <h1 className="oh-screen__title">{title}</h1>}
                  {subtitle !== undefined && subtitle !== null && subtitle !== false && (
                    <p className="oh-screen__subtitle">{subtitle}</p>
                  )}
                </div>
                {actions !== undefined && actions !== null && <div className="oh-screen__actions">{actions}</div>}
              </div>
              {headerExtra !== undefined && headerExtra !== null && headerExtra !== false && (
                <div className="oh-screen__extra">{headerExtra}</div>
              )}
            </header>
          )}
          <div className="oh-screen__main">
            <FloatLayerContext.Provider value={floatLayer}>
              <main
                ref={bodyRef}
                className={cx('oh-screen__body', bodyClassName)}
                data-scroll={scroll ? 'true' : 'false'}
                data-padded={padded ? 'true' : 'false'}
                data-header={hideHeader ? 'false' : 'true'}
                onScroll={onScroll}
              >
                {children}
              </main>
              <div className="oh-screen__float" ref={setFloatLayer} />
            </FloatLayerContext.Provider>
          </div>
          {hasFooter && <footer className="oh-screen__footer">{footer}</footer>}
        </div>
      </ScreenNightContext.Provider>
    </ScreenToneContext.Provider>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Section
   --------------------------------------------------------------------------------------------------------- */

export interface SectionProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Section heading (an h2 in the display face). */
  title?: ReactNode;
  /** One quiet line under the heading. */
  description?: ReactNode;
  /** Something small on the right of the heading: a ghost Button ("See all"), a Badge, a count. */
  action?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function Section({ title, description, action, className, children, ref, ...rest }: SectionProps) {
  const hasHead = title != null || description != null || action != null;
  return (
    <section ref={ref} className={cx('oh-section', className)} {...rest}>
      {hasHead && (
        <div className="oh-section__head">
          <div className={action == null ? 'min-w-0' : undefined}>
            {title != null && <h2 className="oh-section__title">{title}</h2>}
            {description != null && <p className="oh-section__desc">{description}</p>}
          </div>
          {action != null && <div className="oh-section__action">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Card
   --------------------------------------------------------------------------------------------------------- */

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'onClick'> {
  /** 'raised' (default) paper with a soft shadow · 'flat' no shadow · 'inset' pressed-in well · 'outline' dashed slot. */
  variant?: 'raised' | 'flat' | 'inset' | 'outline';
  /** Tint the card with a tone's soft colour; also sets the tone for `text-tone` / `bg-tone` inside. */
  tone?: Tone;
  /** `true` / 'md' (default) 16 px · 'sm' 12 px · 'lg' 20 px · `false` none (for lists of ListRows; clips to the corners). */
  padded?: boolean | 'sm' | 'md' | 'lg';
  /** Makes the whole card a button with a press effect. */
  onClick?: MouseEventHandler<HTMLElement>;
  /** Only with onClick. */
  disabled?: boolean;
  /** Render as another element ('section', 'article', 'li' …). Ignored when onClick is set (always a button). */
  as?: ElementType;
  ref?: Ref<HTMLElement>;
}

export function Card({
  variant = 'raised',
  tone,
  padded = true,
  onClick,
  disabled,
  as,
  className,
  children,
  ref,
  ...rest
}: CardProps) {
  const pad = padded === false ? 'none' : padded === true ? 'md' : padded;
  const shared = {
    ref,
    className: cx('oh-card', className),
    'data-variant': variant,
    'data-tone': tone,
    'data-pad': pad,
    ...rest,
  };
  if (onClick) {
    return createElement(
      'button',
      { ...shared, type: 'button', onClick, disabled, 'data-interactive': 'true' },
      children,
    );
  }
  return createElement(as ?? 'div', shared, children);
}

/* ---------------------------------------------------------------------------------------------------------
   ListRow
   --------------------------------------------------------------------------------------------------------- */

export interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Left slot. A string (an emoji) is shown in a soft tone tile; any element (Avatar, icon, Checkbox mark) is shown as is. */
  leading?: ReactNode;
  /** Right slot: a value, Badge, Switch mark, time … */
  trailing?: ReactNode;
  /** Show a chevron on the right. Default: `true` when the row has an onClick and no trailing content. */
  chevron?: boolean;
  /** Makes the row a button. */
  onClick?: MouseEventHandler<HTMLElement>;
  disabled?: boolean;
  /** Highlight as the current / chosen row. */
  selected?: boolean;
  /** Default `true`: title and subtitle stay on one line each with an ellipsis. `false` lets them wrap. */
  clamp?: boolean;
  /** Tone of the emoji tile. Default: the surrounding tone. */
  tone?: Tone;
  className?: string;
  ref?: Ref<HTMLElement>;
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  chevron,
  onClick,
  disabled,
  selected,
  clamp = true,
  tone,
  className,
  ref,
}: ListRowProps) {
  const showChevron = chevron ?? (onClick !== undefined && trailing == null);
  const content = (
    <>
      {leading != null && leading !== false && (
        <span className="oh-row__lead">
          {typeof leading === 'string' ? (
            <span className="oh-row__icon" aria-hidden="true">
              {leading}
            </span>
          ) : (
            leading
          )}
        </span>
      )}
      <span className="oh-row__text">
        <span className="oh-row__title block">{title}</span>
        {subtitle != null && subtitle !== false && <span className="oh-row__sub block">{subtitle}</span>}
      </span>
      {trailing != null && trailing !== false && <span className="oh-row__trail">{trailing}</span>}
      {showChevron && <ChevronRight className="oh-row__chev" size={20} strokeWidth={2.4} aria-hidden="true" />}
    </>
  );
  const shared = {
    className: cx('oh-row', className),
    'data-selected': selected ? 'true' : undefined,
    'data-clamp': clamp ? 'true' : 'false',
    'data-tone': tone,
  };
  if (onClick) {
    return (
      <button
        ref={ref as Ref<HTMLButtonElement>}
        type="button"
        {...shared}
        onClick={onClick}
        disabled={disabled}
        aria-current={selected ? 'true' : undefined}
      >
        {content}
      </button>
    );
  }
  return (
    <div ref={ref as Ref<HTMLDivElement>} {...shared} aria-disabled={disabled ? 'true' : undefined}>
      {content}
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Divider
   --------------------------------------------------------------------------------------------------------- */

export interface DividerProps {
  /** Text in the middle of the line ('or', a day name). */
  label?: ReactNode;
  /** A little wave instead of a straight line — for moments, not for every list. */
  wavy?: boolean;
  /** Start the line after a ListRow's leading slot. */
  inset?: boolean;
  className?: string;
}

export function Divider({ label, wavy, inset, className }: DividerProps) {
  const hasLabel = label != null && label !== false;
  return (
    <div
      role="separator"
      className={cx('oh-divider', className)}
      data-label={hasLabel ? 'true' : undefined}
      data-wavy={wavy ? 'true' : undefined}
      data-inset={inset ? 'true' : undefined}
    >
      {hasLabel ? <span>{label}</span> : null}
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Stack / Row
   --------------------------------------------------------------------------------------------------------- */

const ALIGN = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', baseline: 'baseline' } as const;
const JUSTIFY = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  between: 'space-between',
  around: 'space-around',
  evenly: 'space-evenly',
} as const;

export interface StackProps extends HTMLAttributes<HTMLElement> {
  /** Gap in 4 px steps (3 = 12 px). Default 3 for Stack, 2 for Row. */
  gap?: number;
  align?: keyof typeof ALIGN;
  justify?: keyof typeof JUSTIFY;
  /** Render as another element ('ul', 'form', 'nav' …). */
  as?: ElementType;
  ref?: Ref<HTMLElement>;
}

export interface RowProps extends StackProps {
  /** Let children wrap onto more lines. */
  wrap?: boolean;
}

function flexStyle(
  gap: number,
  align: keyof typeof ALIGN | undefined,
  justify: keyof typeof JUSTIFY | undefined,
  style: CSSProperties | undefined,
): CSSProperties {
  return {
    gap: `${gap * 0.25}rem`,
    ...(align ? { alignItems: ALIGN[align] } : null),
    ...(justify ? { justifyContent: JUSTIFY[justify] } : null),
    ...style,
  };
}

/** Children in a column with an even gap. */
export function Stack({ gap = 3, align, justify, as, className, style, children, ref, ...rest }: StackProps) {
  return createElement(
    as ?? 'div',
    { ref, className: cx('oh-stack', className), style: flexStyle(gap, align, justify, style), ...rest },
    children,
  );
}

/** Children in a line, vertically centred, with an even gap. */
export function Row({ gap = 2, align, justify, wrap, as, className, style, children, ref, ...rest }: RowProps) {
  return createElement(
    as ?? 'div',
    {
      ref,
      className: cx('oh-rowflex', className),
      style: { ...flexStyle(gap, align, justify, style), ...(wrap ? { flexWrap: 'wrap' as const } : null) },
      ...rest,
    },
    children,
  );
}
