import { useEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { getProject, projects } from '../data';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { charsIn, revealAll } from '../lib/reveal';
import { sceneState } from '../lib/scene';
import { pad } from '../lib/format';
import Chars from '../components/Chars';
import Counter from '../components/Counter';
import StatusBadge from '../components/StatusBadge';
import { BrowserFrame } from '../components/Shot';
import LiveEmbed from '../components/LiveEmbed';
import { ArrowRight, External, Play } from '../components/Icons';

export default function ProjectPage() {
  const { slug } = useParams();
  const project = getProject(slug);
  if (!project) return <Navigate to="/systems" replace />;
  return <Inner key={project.slug} slug={project.slug} />;
}

function Inner({ slug }: { slug: string }) {
  const p = getProject(slug)!;
  const root = useRef<HTMLDivElement>(null);
  const idx = projects.indexOf(p);
  const next = projects[(idx + 1) % projects.length];
  const related = (p.connects ?? []).map((s) => getProject(s)).filter(Boolean);
  const liveUrl = p.live?.[0];

  useEffect(() => {
    sceneState.accent = p.accent;
    sceneState.intensity = 0.7;
    sceneState.pulse = 1;
  }, [p]);

  useGSAP(
    () => {
      const el = root.current!;
      const tl = gsap.timeline();
      tl.add(charsIn(el.querySelector('.p-hero h1'), 0.05), 0);
      tl.from('.p-hero .eyebrow, .p-hero .badge', { opacity: 0, y: 14, stagger: 0.08, duration: 0.8, ease: 'power3.out' }, 0);
      tl.from('.p-hero .lead, .p-meta > div, .p-actions > *', { opacity: 0, y: 20, stagger: 0.07, duration: 0.8, ease: 'power3.out' }, 0.6);
      tl.from('.p-hero .tilt', { opacity: 0, y: 60, rotateX: 14, duration: 1.4, ease: 'power3.out' }, 0.5);

      // hero mock drifts + flattens on scroll
      gsap.to('.p-hero .tilt .frame', {
        rotateX: -4,
        yPercent: -8,
        ease: 'none',
        scrollTrigger: { trigger: '.p-hero', start: 'top top', end: 'bottom top', scrub: true },
      });

      revealAll(el);

      // section titles: masked char rise
      gsap.utils.toArray<HTMLElement>('.h2 .char', el).length &&
        gsap.utils.toArray<HTMLElement>('.h2', el).forEach((h) => {
          gsap.fromTo(
            h.querySelectorAll('.char'),
            { yPercent: 115 },
            { yPercent: 0, duration: 1, stagger: 0.015, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } },
          );
        });

      // features: soft stagger
      gsap.from('.feature', {
        opacity: 0,
        y: 30,
        duration: 0.8,
        stagger: 0.06,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.features', start: 'top 82%', once: true },
      });

      // pinned horizontal gallery (desktop)
      const mm = gsap.matchMedia();
      mm.add('(min-width: 900px)', () => {
        const section = el.querySelector<HTMLElement>('.gallery');
        const track = el.querySelector<HTMLElement>('.gallery-track');
        const bar = el.querySelector<HTMLElement>('.gallery-bar i');
        if (!section || !track) return;
        const dist = () => Math.max(0, track.scrollWidth - section.clientWidth);
        if (dist() < 8) return;
        gsap.to(track, {
          x: () => -dist(),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            pin: true,
            scrub: 0.8,
            start: 'top top',
            end: () => `+=${dist() * 1.1}`,
            invalidateOnRefresh: true,
            onUpdate: (self) => bar && (bar.style.transform = `scaleX(${self.progress})`),
          },
        });
      });

      // timeline items
      gsap.from('.timeline li', {
        opacity: 0,
        x: -16,
        stagger: 0.08,
        duration: 0.6,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.timeline', start: 'top 85%', once: true },
      });

      const t = setTimeout(() => ScrollTrigger.refresh(), 400);
      return () => {
        clearTimeout(t);
        mm.revert();
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} style={{ ['--accent' as string]: p.accent }}>
      {/* HERO */}
      <section className="wrap p-hero">
        <div className="p-hero-row">
          <div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="eyebrow">
                {pad(idx + 1)} / {pad(projects.length)} · {p.category}
              </span>
              <StatusBadge status={p.status} />
            </div>
            <h1 className="display">
              <Chars text={p.name} />
            </h1>
            <p className="lead" style={{ marginTop: 24 }}>
              {p.tagline} {p.description}
            </p>
            <div className="p-meta">
              <div>
                OWNER<b>{p.owner}</b>
              </div>
              <div>
                SHORT NAME<b>{p.shortName}</b>
              </div>
              <div>
                MODULES<b>{p.features.length}</b>
              </div>
            </div>
            <div className="p-actions" style={{ display: 'flex', gap: 12, marginTop: 30, flexWrap: 'wrap' }}>
              <Link to={`/present/${p.slug}`} className="btn primary">
                <Play /> Present this system
              </Link>
              {liveUrl && (
                <a className="btn" href={liveUrl.url} target="_blank" rel="noreferrer">
                  Open live site <External />
                </a>
              )}
            </div>
          </div>
          <div className="tilt">
            <BrowserFrame src={p.screens[0]?.src} alt={p.name} url={liveUrl?.url} />
          </div>
        </div>
      </section>

      {/* METRICS */}
      {p.metrics.length > 0 && (
        <section className="wrap" style={{ paddingBottom: 40 }}>
          <div className="metrics" data-reveal>
            {p.metrics.map((m) => (
              <div key={m.label}>
                <div className="stat-num">
                  <Counter metric={m} />
                </div>
                <div className="stat-label">{m.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* OVERVIEW */}
      <section className="section">
        <div className="wrap">
          <span className="eyebrow">Overview</span>
          <h2 className="h2" style={{ marginBottom: 40 }}>
            <Chars text="Why it exists" />
          </h2>
          <div className="two-col">
            <div className="panel" data-reveal>
              <span className="tag">The problem</span>
              <p>{p.problem}</p>
            </div>
            <div className="panel" data-reveal>
              <span className="tag">The solution</span>
              <p>{p.solution}</p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <span className="eyebrow">Capabilities</span>
          <h2 className="h2" style={{ marginBottom: 40 }}>
            <Chars text="What it does" />
          </h2>
          <div className="features">
            {p.features.map((f, i) => (
              <div className="feature" key={f.title}>
                <span className="n">{pad(i + 1)}</span>
                <h4>{f.title}</h4>
                <p>{f.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALLERY */}
      {p.screens.length > 0 && (
        <section className="gallery">
          <div className="gallery-head">
            <div>
              <span className="eyebrow">Screens</span>
              <h2 className="h2">
                <Chars text="See it in action" />
              </h2>
            </div>
            <span className="mono" style={{ color: 'var(--faint)', fontSize: 12 }}>
              {p.screens.length > 1 ? 'SCROLL →' : ''}
            </span>
          </div>
          <div className="gallery-track">
            {p.screens.map((s, i) => (
              <figure className="gslide" key={s.src} style={{ margin: 0 }}>
                <BrowserFrame src={s.src} alt={s.title} url={p.live?.[Math.min(i, (p.live?.length ?? 1) - 1)]?.url} />
                <figcaption>
                  <div>
                    <b>{s.title}</b>
                    {s.caption}
                  </div>
                  <span className="mono">
                    {pad(i + 1)}/{pad(p.screens.length)}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          {p.screens.length > 1 && (
            <div className="gallery-bar">
              <i />
            </div>
          )}
        </section>
      )}

      {/* LIVE */}
      {p.live && p.live.length > 0 && (
        <section className="section">
          <div className="wrap">
            <span className="eyebrow">Live view</span>
            <h2 className="h2" style={{ marginBottom: 40 }}>
              <Chars text="Try the real thing" />
            </h2>
            <div data-reveal>
              <LiveEmbed links={p.live} />
            </div>
          </div>
        </section>
      )}

      {/* STACK + ROADMAP */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap two-col">
          <div className="panel" data-reveal>
            <span className="tag">Tech stack</span>
            <div className="tech-row">
              {p.tech.map((t) => (
                <span className="chip" key={t}>
                  {t}
                </span>
              ))}
            </div>
            {related.length > 0 && (
              <>
                <span className="tag" style={{ display: 'block', marginTop: 34 }}>
                  Connected systems
                </span>
                <div className="related">
                  {related.map((r) => (
                    <Link key={r!.slug} to={`/systems/${r!.slug}`} className="chip btnlike" style={{ color: 'var(--text)' }}>
                      {r!.shortName} →
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="panel" data-reveal>
            <span className="tag">Status &amp; roadmap</span>
            <ul className="timeline">
              {(p.roadmap ?? []).map((r) => (
                <li key={r.label} className={r.state}>
                  {r.label} <em>{r.state === 'done' ? 'shipped' : r.state === 'doing' ? 'in progress' : 'up next'}</em>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* NEXT */}
      <section className="wrap">
        <Link to={`/systems/${next.slug}`} className="next-up" style={{ ['--c' as string]: next.accent }}>
          <span className="eyebrow">Next system</span>
          <div className="display" style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            {next.name} <ArrowRight width={56} height={56} />
          </div>
        </Link>
      </section>
    </div>
  );
}
