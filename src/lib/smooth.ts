import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './gsap';
import { sceneState } from './scene';

let lenis: Lenis | null = null;

export function initSmoothScroll() {
  if (lenis) return lenis;
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', () => {
    ScrollTrigger.update();
    const max = document.documentElement.scrollHeight - window.innerHeight;
    sceneState.scroll = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    window.dispatchEvent(new CustomEvent('lw-scroll'));
  });
  gsap.ticker.add((t) => lenis?.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}

export const getLenis = () => lenis;
