import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from './Icons';
import PillTrack from './PillTrack';
import { useShowcase } from '../context/ShowcaseContext';
import { gsap } from '../lib/gsap';
import { prefersReduced } from '../lib/motion';

export default function Nav({ hidden = false }: { hidden?: boolean }) {
  const { site } = useShowcase();
  const root = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  /* slide the bar in once on first load */
  useEffect(() => {
    if (prefersReduced() || !root.current) return;
    const parts = root.current.querySelectorAll('.brand, .nav-links > *');
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from(root.current, { yPercent: -100, opacity: 0, duration: 0.8, clearProps: 'transform,opacity' });
    tl.from(parts, { y: -10, opacity: 0, duration: 0.6, stagger: 0.08, clearProps: 'transform,opacity' }, 0.2);
    return () => {
      tl.kill();
    };
  }, []);

  /* scroll progress line + compact "scrolled" state */
  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('lw-scroll', on);
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    on();
    return () => {
      window.removeEventListener('lw-scroll', on);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, []);

  return (
    <header ref={root} className={`nav ${scrolled ? 'scrolled' : ''} ${hidden ? 'nav-hidden' : ''}`} aria-hidden={hidden || undefined}>
      <Link to="/" className="brand" tabIndex={hidden ? -1 : undefined}>
        <Logo width={26} height={26} />
        <span>
          {site.orgShort}
          <small>Systems Showcase</small>
        </span>
      </Link>
      <nav className="nav-links">
        <PillTrack className="nav-pills">
          <NavLink to="/" end className="hide-sm" tabIndex={hidden ? -1 : undefined}>
            Overview
          </NavLink>
          <NavLink to="/systems" tabIndex={hidden ? -1 : undefined}>
            Systems
          </NavLink>
        </PillTrack>
        <Link to="/present" className="btn primary sm" tabIndex={hidden ? -1 : undefined}>
          Present
        </Link>
      </nav>
      <div className="progress" ref={bar} />
    </header>
  );
}
