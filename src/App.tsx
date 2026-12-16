import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Scene3D from './components/Scene3D';
import Nav from './components/Nav';
import Home from './pages/Home';
import Systems from './pages/Systems';
import ProjectPage from './pages/ProjectPage';
import Present from './pages/Present';
import Admin from './pages/Admin';
import { useShowcase } from './context/ShowcaseContext';
import { gsap, ScrollTrigger } from './lib/gsap';
import { getLenis, initSmoothScroll } from './lib/smooth';
import { sceneState } from './lib/scene';
import { prefersReduced } from './lib/motion';

export default function App() {
  const location = useLocation();
  const { loading } = useShowcase();
  const main = useRef<HTMLDivElement>(null);

  /**
   * `shown` is the location currently rendered. On a path change the old page animates out first,
   * then `shown` catches up and the new page animates in. Same-path changes (e.g. ?s=2 in the deck) swap silently.
   */
  const [shown, setShown] = useState(location);
  const pathname = shown.pathname;
  const presenting = pathname.startsWith('/present');
  const pathChanged = location.pathname !== shown.pathname;

  useEffect(() => {
    initSmoothScroll();
    const move = (e: PointerEvent) => {
      sceneState.mx = (e.clientX / window.innerWidth) * 2 - 1;
      sceneState.my = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);

  /* exit: fade the current page out, then render the next one */
  useEffect(() => {
    if (!pathChanged) {
      if (location !== shown) setShown(location);
      return;
    }
    const el = main.current;
    if (!el || loading || prefersReduced()) {
      setShown(location);
      return;
    }
    const tw = gsap.to(el, {
      opacity: 0,
      y: -14,
      duration: 0.26,
      ease: 'power2.in',
      onComplete: () => setShown(location),
    });
    return () => {
      tw.kill();
    };
  }, [location, shown, pathChanged, loading]);

  /* enter: reset scroll and animate the new page in */
  useLayoutEffect(() => {
    if (loading) return;
    getLenis()?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
    sceneState.scroll = 0;
    const el = main.current;
    if (el) {
      if (prefersReduced()) {
        gsap.set(el, { clearProps: 'all' });
      } else if (presenting) {
        // the deck has its own slide animation; only fade, and never leave a transform behind (it would break position: fixed)
        gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power2.out', clearProps: 'all' });
      } else {
        gsap.fromTo(el, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.75, ease: 'power3.out', clearProps: 'all' });
      }
    }
    const t = setTimeout(() => ScrollTrigger.refresh(), 150);
    return () => clearTimeout(t);
  }, [pathname, presenting, loading]);

  return (
    <>
      <Scene3D />
      <div className="noise" />
      <Nav hidden={presenting} />
      <main ref={main}>
        {loading ? (
          <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--faint)' }}>
            <span className="mono boot">Loading systems…</span>
          </div>
        ) : (
          <Routes location={shown}>
            <Route path="/" element={<Home />} />
            <Route path="/systems" element={<Systems />} />
            <Route path="/systems/:slug" element={<ProjectPage />} />
            <Route path="/present" element={<Present key="all" />} />
            <Route path="/present/:slug" element={<Present key={pathname} />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Home />} />
          </Routes>
        )}
      </main>
    </>
  );
}
