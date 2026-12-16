import { createElement, useEffect, useLayoutEffect, useRef, type HTMLAttributes, type PointerEvent, type ReactNode } from 'react';
import { gsap } from '../lib/gsap';
import { dur } from '../lib/motion';

/**
 * Sliding-pill wrapper.
 *
 * Put any set of links / buttons inside it. The DIRECT child that looks "active"
 * (aria-current, aria-checked, aria-pressed, or an `on` / `active` class) gets a
 * highlight pill that glides to it whenever the active child changes. A softer
 * pill follows the mouse as it moves between children.
 *
 * Style the pills per use in CSS:  `.my-track > .pt-active { ... }`  `.my-track > .pt-hover { ... }`
 * Children need no special styling beyond a transparent background.
 */

const ACTIVE =
  ':scope > [aria-current="page"], :scope > [aria-current="true"], :scope > [aria-checked="true"], :scope > [aria-pressed="true"], :scope > .on, :scope > .active';
const ITEM = ':scope > :not(.pt-pill)';
const HOVERABLE = 'a, button, [role="button"], .adm-item';

interface Props extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'nav';
  /** Disable the follow-the-cursor pill (default: enabled). */
  hover?: boolean;
  children: ReactNode;
}

export default function PillTrack({ as = 'div', hover = true, className = '', children, ...rest }: Props) {
  const root = useRef<HTMLElement>(null);
  const active = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);
  const hovering = useRef(false);

  const box = (el: HTMLElement) => ({ x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });

  /** Move the active pill under the active child. `instant` skips the glide. */
  const place = (instant: boolean) => {
    const r = root.current;
    const pill = active.current;
    if (!r || !pill) return;
    const el = r.querySelector<HTMLElement>(ACTIVE);
    if (!el) {
      gsap.to(pill, { opacity: 0, duration: dur(0.2), overwrite: 'auto' });
      placed.current = false;
      return;
    }
    const to = { ...box(el), opacity: 1 };
    if (instant || !placed.current) {
      gsap.set(pill, to);
      placed.current = true;
    } else {
      gsap.to(pill, { ...to, duration: dur(0.55), ease: 'expo.out', overwrite: 'auto' });
    }
    // Keep the active item visible inside horizontally scrolling tracks.
    if (r.scrollWidth > r.clientWidth + 2) {
      const left = el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2;
      r.scrollTo({ left: Math.max(0, left), behavior: dur(1) ? 'smooth' : 'auto' });
    }
  };

  useLayoutEffect(() => {
    place(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const r = root.current;
    if (!r) return;
    // Any change to which child is active (class / aria) or to the children themselves.
    const mo = new MutationObserver(() => place(false));
    mo.observe(r, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'aria-current', 'aria-checked', 'aria-pressed'],
    });
    // Size changes (fonts loading, window resize, text edits) re-anchor instantly.
    const ro = new ResizeObserver(() => place(true));
    ro.observe(r);
    r.querySelectorAll(ITEM).forEach((c) => ro.observe(c));
    document.fonts?.ready.then(() => place(true));
    return () => {
      mo.disconnect();
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onOver = (e: PointerEvent<HTMLElement>) => {
    if (!hover || e.pointerType !== 'mouse') return;
    const r = root.current;
    const g = ghost.current;
    if (!r || !g) return;
    const item = (e.target as HTMLElement).closest<HTMLElement>(ITEM);
    if (!item || item.parentElement !== r || !item.matches(HOVERABLE) || (item as HTMLButtonElement).disabled) return;
    const to = { ...box(item), opacity: 1 };
    if (!hovering.current) {
      gsap.set(g, { ...box(item), opacity: 0 });
      gsap.to(g, { opacity: 1, duration: dur(0.2), overwrite: 'auto' });
    } else {
      gsap.to(g, { ...to, duration: dur(0.35), ease: 'power3.out', overwrite: 'auto' });
    }
    hovering.current = true;
  };

  const onLeave = () => {
    hovering.current = false;
    if (ghost.current) gsap.to(ghost.current, { opacity: 0, duration: dur(0.25), overwrite: 'auto' });
  };

  return createElement(
    as,
    { ...rest, ref: root, className: `pt ${className}`, onPointerOver: onOver, onPointerLeave: onLeave },
    children,
    <span key="pt-hover" ref={ghost} className="pt-pill pt-hover" aria-hidden="true" />,
    <span key="pt-active" ref={active} className="pt-pill pt-active" aria-hidden="true" />,
  );
}
