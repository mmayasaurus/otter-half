// Icons can be passed as an element (<Plus />), an emoji string ('🌊') or a bare Lucide component (Plus).
import { createElement, isValidElement, type ComponentType, type ReactNode } from 'react';

export type IconComponent = ComponentType<{ size?: number | string; 'aria-hidden'?: boolean | 'true' | 'false'; strokeWidth?: number | string }>;
export type IconLike = ReactNode | IconComponent;

/** True for nothing-to-draw values. */
export function noIcon(icon: IconLike): boolean {
  return icon === undefined || icon === null || icon === false || icon === true || icon === '';
}

/** Turns an IconLike into something React can render. */
export function renderIcon(icon: IconLike): ReactNode {
  if (noIcon(icon)) return null;
  const isComponent =
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && !isValidElement(icon) && !Array.isArray(icon) && '$$typeof' in icon && 'render' in icon);
  if (isComponent) return createElement(icon as IconComponent, { 'aria-hidden': true, strokeWidth: 2.4 });
  // Text icons get their own box, so flex gaps apply and screen readers skip the emoji's name.
  if (typeof icon === 'string' || typeof icon === 'number') return createElement('span', { 'aria-hidden': true }, icon);
  return icon as ReactNode;
}
