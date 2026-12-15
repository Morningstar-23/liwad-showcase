import { gsap, ScrollTrigger } from './gsap';

/** Fade/slide-up every [data-reveal] inside a scope as it scrolls into view. Call inside useGSAP. */
export function revealAll(scope: HTMLElement | null) {
  if (!scope) return;
  const els = gsap.utils.toArray<HTMLElement>('[data-reveal]', scope);
  if (!els.length) return;
  gsap.set(els, { opacity: 0, y: 36 });
  ScrollTrigger.batch(els, {
    start: 'top 90%',
    once: true,
    onEnter: (batch) =>
      gsap.to(batch, { opacity: 1, y: 0, duration: 1, stagger: 0.09, ease: 'power3.out', overwrite: true }),
  });
}

/** Animate letters of every .char inside a scope (masked rise). */
export function charsIn(scope: HTMLElement | null, delay = 0.1) {
  if (!scope) return gsap.timeline();
  const chars = scope.querySelectorAll('.char');
  return gsap.fromTo(
    chars,
    { yPercent: 115, rotate: 4 },
    { yPercent: 0, rotate: 0, duration: 1.1, ease: 'power4.out', stagger: 0.022, delay },
  );
}
