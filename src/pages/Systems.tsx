import { useEffect, useMemo, useRef, useState } from 'react';
import { projects, statusMeta, statusOrder } from '../data';
import type { Status } from '../types';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { charsIn } from '../lib/reveal';
import { sceneState } from '../lib/scene';
import Chars from '../components/Chars';
import ProjectCard from '../components/ProjectCard';

export default function Systems() {
  const root = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [q, setQ] = useState('');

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
    [filter, q],
  );

  useGSAP(() => {
    charsIn(root.current!.querySelector('h1'), 0.05);
    gsap.from('.page-head .lead, .filters', { opacity: 0, y: 20, duration: 0.9, stagger: 0.1, delay: 0.5, ease: 'power3.out' });
  }, { scope: root });

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>('.pcard', root.current!);
      gsap.fromTo(
        cards,
        { opacity: 0, y: 40 },
        { opacity: 1, y: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', delay: 0.1 },
      );
      ScrollTrigger.refresh();
    },
    { scope: root, dependencies: [shown.length, filter, q] },
  );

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
          <button className={`chip btnlike ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
            All · {projects.length}
          </button>
          {statusOrder
            .filter((s) => count(s) > 0)
            .map((s) => (
              <button key={s} className={`chip btnlike ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>
                {statusMeta[s].label} · {count(s)}
              </button>
            ))}
          <input className="search" placeholder="Search systems…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </section>
      <section className="wrap" style={{ paddingBottom: 120, minHeight: '50vh' }}>
        <div className="grid-cards">
          {shown.map((p) => (
            <ProjectCard key={p.slug} project={p} index={projects.indexOf(p)} />
          ))}
          {import.meta.env.DEV && filter === 'all' && !q && (
            <div className="pcard ghost">
              <div>
                <span className="eyebrow">Dev only</span>
                <h3 style={{ fontFamily: 'var(--display)', margin: '14px 0 8px' }}>Add the next system</h3>
                <p style={{ margin: 0 }}>
                  Run <code>npm run new-project my-slug</code>
                  <br />
                  and it appears here automatically.
                </p>
              </div>
            </div>
          )}
        </div>
        {shown.length === 0 && <p className="lead">No systems match that filter.</p>}
      </section>
    </div>
  );
}
