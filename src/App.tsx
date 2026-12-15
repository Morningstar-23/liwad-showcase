import { useEffect, useRef } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Scene3D from './components/Scene3D';
import Nav from './components/Nav';
import Home from './pages/Home';
import Systems from './pages/Systems';
import ProjectPage from './pages/ProjectPage';
import Present from './pages/Present';
import { gsap, ScrollTrigger } from './lib/gsap';
import { getLenis, initSmoothScroll } from './lib/smooth';
import { sceneState } from './lib/scene';

export default function App() {
  const { pathname } = useLocation();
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

  // page transition + scroll reset on route change
  useEffect(() => {
    getLenis()?.scrollTo(0, { immediate: true });
    window.scrollTo(0, 0);
    sceneState.scroll = 0;
    if (main.current && !presenting) {
      // clearProps is important: a lingering transform would break ScrollTrigger pinning (position: fixed)
      gsap.fromTo(main.current, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', clearProps: 'all' });
    }
    const t = setTimeout(() => ScrollTrigger.refresh(), 150);
    return () => clearTimeout(t);
  }, [pathname, presenting]);

  return (
    <>
      <Scene3D />
      <div className="noise" />
      {!presenting && <Nav />}
      <main ref={main}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/systems" element={<Systems />} />
          <Route path="/systems/:slug" element={<ProjectPage />} />
          <Route path="/present" element={<Present key="all" />} />
          <Route path="/present/:slug" element={<Present key={pathname} />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </>
  );
}
