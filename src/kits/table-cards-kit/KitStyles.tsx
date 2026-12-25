// The kit's own CSS: card paper, backs and keyframes. React puts it in <head> once, however many cards render it.
import { backsCss } from './art/backs';
import { PALETTE_CSS } from './palette';

const RULES = `
.tck-card{position:relative;display:block;flex:none;padding:0;margin:0;border:0;background:none;color:inherit;font:inherit;text-align:center;transition:transform .18s cubic-bezier(.22,1,.36,1);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
button.tck-card{cursor:pointer}
.tck-card[data-selected]{transform:translateY(-18px) scale(1.04)}
.tck-body{position:absolute;inset:0;border-radius:inherit}
.tck-paper{position:absolute;inset:0;overflow:hidden;border-radius:inherit;background-color:var(--tck-face);box-shadow:inset 0 0 0 1px var(--tck-edge),0 1px 2px rgb(var(--oh-shadow-rgb,60 40 20) / .22)}
.tck-card[data-selected] .tck-paper{box-shadow:inset 0 0 0 1px var(--tck-edge),0 9px 16px -5px rgb(var(--oh-shadow-rgb,60 40 20) / .55)}
.tck-back{position:absolute;inset:0;border-radius:inherit;background-size:100% 100%;background-repeat:no-repeat;box-shadow:inset 0 0 0 1px var(--tck-edge)}
.tck-face{position:absolute;inset:0;display:block}
.tck-rank{font-family:var(--font-body,'Nunito Variable',sans-serif);font-weight:800;font-variant-numeric:tabular-nums lining-nums}
.tck-court{font-family:var(--font-display,'Fraunces Variable',serif);font-weight:650;font-variation-settings:'SOFT' 100,'WONK' 0}
.tck-ring{position:absolute;inset:-2px;border-radius:inherit;pointer-events:none}
.tck-glow{animation:tck-breathe 1.6s ease-in-out infinite}
.tck-out{animation:tck-turn-out var(--tck-half) ease-in both}
.tck-in{animation:tck-turn-in var(--tck-half) ease-out both}
.tck-think{animation:tck-think 1.2s ease-in-out infinite}
.tck-wobble{animation:tck-wobble .5s ease-in-out both}
.tck-fly{will-change:transform,opacity}
.tck-squash{animation:tck-squash .16s ease-out both}
.tck-edges{-webkit-mask-image:linear-gradient(90deg,transparent,#000 16px,#000 calc(100% - 16px),transparent);mask-image:linear-gradient(90deg,transparent,#000 16px,#000 calc(100% - 16px),transparent)}
[data-tc-away]{visibility:hidden!important}
@keyframes tck-breathe{0%,100%{opacity:.4}50%{opacity:1}}
@keyframes tck-turn-out{from{transform:none}to{transform:translateY(-6px) scaleX(0)}}
@keyframes tck-turn-in{from{transform:translateY(-6px) scaleX(0)}to{transform:none}}
@keyframes tck-think{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes tck-wobble{0%,100%{transform:none}25%{transform:rotate(-5deg)}55%{transform:rotate(4deg)}80%{transform:rotate(-2deg)}}
@keyframes tck-squash{0%{transform:none}45%{transform:scale(1.05,.94)}100%{transform:none}}
`;

let css: string | null = null;

export function KitStyles() {
  css ??= PALETTE_CSS + RULES + backsCss();
  return (
    <style href="table-cards-kit" precedence="medium">
      {css}
    </style>
  );
}
