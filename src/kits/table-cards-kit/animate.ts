/** Element.animate where it exists. A cancelled animation is ordinary here, so its rejected promise is not an error. */
export function animate(el: Element | null, keyframes: PropertyIndexedKeyframes, options: KeyframeAnimationOptions): Animation | null {
  const animation = el?.animate?.(keyframes, options) ?? null;
  animation?.finished?.catch(() => {});
  return animation;
}
