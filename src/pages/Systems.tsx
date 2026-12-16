import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Flip } from 'gsap/Flip';
import { statusMeta, statusOrder } from '../data';
import { useShowcase } from '../context/ShowcaseContext';
import type { Status } from '../types';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { prefersReduced } from '../lib/motion';
import PillTrack from '../components/PillTrack';
import { charsIn } from '../lib/reveal';
import { sceneState } from '../lib/scene';
import Chars from '../components/Chars';
import ProjectCard from '../components/ProjectCard';

gsap.registerPlugin(Flip);

export default function Systems() {
  const { projects } = useShowcase();
  const root = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [q, setQ] = useState('');
  const flipState = useRef<Flip.FlipState | null>(null);

  useEffect(() => {
    sceneState.accent = '#38bdf8';
    sceneState.intensity = 0.55;
  }, []);

  const shown = useMemo(
    () =>
      projects.filter(
        (p) =>
          (filter === 'all' || p.status === filter) &&
          (q.trim() === '' ||
            `${p.name} ${p.shortName} ${p.tagline} ${p.category} ${p.tech.join(' ')}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [projects, filter, q],
  );

  useGSAP(() => {
    charsIn(root.current!.querySelector('h1'), 0.05);
    gsap.from('.page-head .lead, .filters', { opacity: 0, y: 20, duration: 0.9, stagger: 0.1, delay: 0.5, ease: 'power3.out' });
  }, { scope: root });

  /* first paint: cards rise in one after another */
  useGSAP(
    () => {
      gsap.fromTo(
        '.sys-item',
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', delay: 0.1, clearProps: 'opacity,transform' },
      );
      ScrollTrigger.refresh();
    },
    { scope: root },
  );

  /** Call right before changing the filter or search text, so Flip can record where every card is now. */
  const capture = () => {
    if (!prefersReduced() && root.current) flipState.current = Flip.getState(root.current.querySelectorAll('.sys-item'));
  };

  /* after React hides / shows cards, the survivors glide to their new grid slots */
  useLayoutEffect(() => {
    const state = flipState.current;
    if (!state) return;
    flipState.current = null;
    Flip.from(state, {
      duration: 0.65,
      ease: 'power3.inOut',
      absolute: true,
      stagger: 0.04,
      onEnter: (els) =>
        gsap.fromTo(els, { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.5, delay: 0.15, ease: 'power3.out', clearProps: 'opacity,transform' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.88, duration: 0.3, ease: 'power2.in' }),
    });
    const t = setTimeout(() => ScrollTrigger.refresh(), 750);
    return () => clearTimeout(t);
  }, [filter, q]);

  const pick = (next: Status | 'all') => {
    if (next === filter) return;
    capture();
    setFilter(next);
  };
  const visible = new Set(shown.map((p) => p.slug));

  const count = (s: Status) => projects.filter((p) => p.status === s).length;

  return (
    <div ref={root}>
      <section className="wrap page-head">
        <span className="eyebrow">Portfolio databank</span>
        <h1 className="display">
          <Chars text="All systems" />
        </h1>
        <p className="lead" style={{ marginTop: 22 }}>
          Every platform built for the district — filter by status, search by name or technology.
        </p>
        <div className="filters">
          <PillTrack className="chip-track" aria-label="Filter by status">
            <button className={`chip btnlike ${filter === 'all' ? 'on' : ''}`} aria-pressed={filter === 'all'} onClick={() => pick('all')}>
              All · {projects.length}
            </button>
            {statusOrder
              .filter((s) => count(s) > 0)
              .map((s) => (
                <button key={s} className={`chip btnlike ${filter === s ? 'on' : ''}`} aria-pressed={filter === s} onClick={() => pick(s)}>
                  {statusMeta[s].label} · {count(s)}
                </button>
              ))}
          </PillTrack>
          <input
            className="search"
            placeholder="Search systems…"
            value={q}
            onChange={(e) => {
              capture();
              setQ(e.target.value);
            }}
          />
        </div>
      </section>
      <section className="wrap" style={{ paddingBottom: 120, minHeight: '50vh' }}>
        <div className="grid-cards">
          {projects.map((p, i) => (
            <div key={p.slug} className={`sys-item ${visible.has(p.slug) ? '' : 'is-off'}`}>
              <ProjectCard project={p} index={i} />
            </div>
          ))}
        </div>
        {shown.length === 0 && <p className="lead note-in">No systems match that filter.</p>}
      </section>
    </div>
  );
}