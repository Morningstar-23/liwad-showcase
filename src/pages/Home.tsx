import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useShowcase } from '../context/ShowcaseContext';
import { gsap, useGSAP } from '../lib/gsap';
import { charsIn, revealAll } from '../lib/reveal';
import { sceneState } from '../lib/scene';
import Chars from '../components/Chars';
import Counter from '../components/Counter';
import ProjectCard from '../components/ProjectCard';
import HeroSwap from '../components/HeroSwap';
import { ArrowRight, Play } from '../components/Icons';

export default function Home() {
  const { projects, site } = useShowcase();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sceneState.accent = '#38bdf8';
    sceneState.intensity = 1;
    sceneState.pulse = 1;
  }, []);

  const live = projects.filter((p) => p.status === 'live').length;
  const dev = projects.filter((p) => p.status === 'testing' || p.status === 'development' || p.status === 'planned').length;
  const modules = projects.reduce((n, p) => n + p.features.length, 0);

  useGSAP(
    () => {
      const el = root.current!;
      const tl = gsap.timeline();
      tl.from('.hero .eyebrow', { opacity: 0, x: -20, duration: 0.8, ease: 'power3.out' });
      tl.add(charsIn(el.querySelector('.hero h1') as HTMLElement, 0), 0.1);
      tl.from('.hero .lead', { opacity: 0, y: 24, duration: 1, ease: 'power3.out' }, 0.7);
      tl.from('.hero-actions > *', { opacity: 0, y: 20, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, 0.9);
      tl.from('.hero-stats > div', { opacity: 0, y: 24, stagger: 0.08, duration: 0.8, ease: 'power3.out' }, 1.0);
      tl.from('.hero-swap', { opacity: 0, x: 70, duration: 1.3, ease: 'power3.out' }, 0.5);

      gsap.to('.hero-inner', {
        yPercent: -14,
        opacity: 0.1,
        ease: 'none',
        scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
      });
      revealAll(el);
      gsap.from('.cta-band .display', {
        scale: 0.94,
        opacity: 0,
        duration: 1.2,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.cta-band', start: 'top 75%' },
      });
    },
    { scope: root },
  );

  return (
    <div ref={root}>
      <section className="hero">
        <div className="wrap hero-inner hero-split">
          <div className="hero-copy">
          <span className="eyebrow">
            {site.org} · {site.title}
          </span>
          <h1 className="display" style={{ marginTop: 22 }}>
            {site.headline.map((l, i) => (
              <span className="line" key={i}>
                <Chars text={l} className={i === 1 ? 'accent-text' : ''} />
              </span>
            ))}
          </h1>
          <p className="lead">{site.subtitle}</p>
          <div className="hero-actions">
            <Link to="/present" className="btn primary">
              <Play /> Start presentation
            </Link>
            <Link to="/systems" className="btn">
              Explore systems <ArrowRight />
            </Link>
          </div>
          <div className="hero-stats">
            <div>
              <div className="stat-num">
                <Counter metric={{ label: '', value: projects.length }} trigger={false} />
              </div>
              <div className="stat-label">Systems</div>
            </div>
            <div>
              <div className="stat-num">
                <Counter metric={{ label: '', value: live }} trigger={false} />
              </div>
              <div className="stat-label">Live</div>
            </div>
            <div>
              <div className="stat-num">
                <Counter metric={{ label: '', value: dev }} trigger={false} />
              </div>
              <div className="stat-label">In the pipeline</div>
            </div>
            <div>
              <div className="stat-num">
                <Counter metric={{ label: '', value: modules, suffix: '+' }} trigger={false} />
              </div>
              <div className="stat-label">Modules shipped</div>
            </div>
          </div>
          </div>
          <HeroSwap projects={projects} />
        </div>
        <div className="scroll-hint">
          <span /> Scroll
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head" data-reveal>
            <div>
              <span className="eyebrow">The platform</span>
              <h2 className="h2">{projects.length} systems. One ecosystem.</h2>
            </div>
            <Link to="/systems" className="btn sm">
              View all <ArrowRight />
            </Link>
          </div>
          <div className="grid-cards">
            {projects.map((p, i) => (
              <ProjectCard key={p.slug} project={p} index={i} />
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="wrap">
          <span className="eyebrow">Ready when you are</span>
          <h2 className="display">Walk the board through it.</h2>
          <Link to="/present" className="btn primary">
            <Play /> Start presentation
          </Link>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap">
          <span>
            © {new Date().getFullYear()} {site.org}
          </span>
          <span>
            Built by {site.presenter} · {site.presenterRole} ·{' '}
            <Link to="/admin" style={{ color: 'var(--faint)' }}>
              Edit
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}