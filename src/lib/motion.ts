import { flushSync } from 'react-dom';
import { gsap } from './gsap';

/** True when the visitor's system asks for less motion. Every animation below honours it. */
export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Duration helper: 0 when reduced motion is on. */
export const dur = (seconds: number) => (prefersReduced() ? 0 : seconds);

/** Fade + lift an element in. Clears its inline styles afterwards so it never traps fixed/sticky children. */
export function enter(el: Element | null, opts: { y?: number; duration?: number; delay?: number } = {}) {
  if (!el) return;
  gsap.fromTo(
    el,
    { opacity: 0, y: opts.y ?? 12 },
    { opacity: 1, y: 0, duration: dur(opts.duration ?? 0.42), delay: opts.delay ?? 0, ease: 'power3.out', clearProps: 'opacity,transform' },
  );
}

/** Fade + drop an element out, then call `done`. Calls `done` immediately under reduced motion. */
export function leave(el: Element | null, done: () => void, opts: { y?: number; duration?: number } = {}) {
  if (!el || prefersReduced()) {
    done();
    return;
  }
  gsap.to(el, { opacity: 0, y: opts.y ?? -8, duration: opts.duration ?? 0.16, ease: 'power2.in', overwrite: true, onComplete: done });
}

/** A repeating row appears: slides down from above while its height opens up. */
export function rowIn(el: HTMLElement | null) {
  if (!el || prefersReduced()) return;
  const h = el.offsetHeight;
  gsap.fromTo(
    el,
    { opacity: 0, y: -10, height: 0, marginTop: -12, overflow: 'hidden' },
    {
      opacity: 1,
      y: 0,
      height: h,
      marginTop: 0,
      duration: 0.45,
      ease: 'power3.out',
      clearProps: 'opacity,transform,height,marginTop,overflow',
    },
  );
}

/**
 * A repeating row is removed: it slides away and collapses, then `commit` removes it from React state.
 * Rows use index keys, so the DOM node is reused for the next item; its inline styles are cleared right after.
 */
export function rowOut(el: HTMLElement | null, commit: () => void) {
  if (!el || prefersReduced()) {
    commit();
    return;
  }
  gsap.set(el, { height: el.offsetHeight, overflow: 'hidden' });
  gsap
    .timeline({
      onComplete: () => {
        flushSync(commit);
        gsap.set(el, { clearProps: 'all' });
      },
    })
    .to(el, { opacity: 0, x: 28, duration: 0.2, ease: 'power2.in' })
    .to(el, { height: 0, paddingTop: 0, paddingBottom: 0, borderWidth: 0, marginTop: -12, duration: 0.24, ease: 'power3.inOut' }, '-=0.04');
}

/** Two rows swapped places: each slides from where it used to be to where it is now. */
export function rowsSwap(a: HTMLElement | undefined, b: HTMLElement | undefined, offsetA: number, offsetB: number) {
  if (prefersReduced() || !a || !b) return;
  gsap.fromTo(a, { y: offsetA }, { y: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' });
  gsap.fromTo(b, { y: offsetB }, { y: 0, duration: 0.45, ease: 'power3.out', clearProps: 'transform' });
}
