import { useEffect, useRef } from 'react';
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

export default function App() {
  const { pathname } = useLocation();
  const { loading } = useShowcase();
  const main = useRef<HTMLDivElement>(null);
  const presenting = pathname.startsWith('/present');

  useEffect(() => {
    initSmoothScroll();
    const move = (e: PointerEvent) => {
      sceneState.mx = (e.clientX / window.innerWidth) * 2 - 1;
      sceneState.my = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);

  useEffect(() => {
    if (loading) return;
    getLenis()?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
    sceneState.scroll = 0;
    if (main.current && !presenting) {
      gsap.fromTo(main.current, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', clearProps: 'all' });
    }
    const t = setTimeout(() => ScrollTrigger.refresh(), 150);
    return () => clearTimeout(t);
  }, [pathname, presenting, loading]);

  return (
    <>
      <Scene3D />
      <div className="noise" />
      {!presenting && <Nav />}
      <main ref={main}>
        {loading ? (
          <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--faint)' }}>
            <span className="mono">Loading systems…</span>
          </div>
        ) : (
          <Routes>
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