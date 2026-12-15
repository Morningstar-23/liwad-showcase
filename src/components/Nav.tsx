import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from './Icons';
import { useShowcase } from '../context/ShowcaseContext';

export default function Nav() {
  const { site } = useShowcase();
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
    };
    window.addEventListener('lw-scroll', on);
    window.addEventListener('resize', on);
    on();
    return () => {
      window.removeEventListener('lw-scroll', on);
      window.removeEventListener('resize', on);
    };
  }, []);

  return (
    <header className="nav">
      <Link to="/" className="brand">
        <Logo width={26} height={26} />
        <span>
          {site.orgShort}
          <small>Systems Showcase</small>
        </span>
      </Link>
      <nav className="nav-links">
        <NavLink to="/" end className="hide-sm">
          Overview
        </NavLink>
        <NavLink to="/systems">Systems</NavLink>
        <Link to="/present" className="btn primary sm">
          Present
        </Link>
      </nav>
      <div className="progress" ref={bar} />
    </header>
  );
}