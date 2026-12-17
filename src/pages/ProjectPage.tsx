import { useEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useShowcase } from '../context/ShowcaseContext';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { charsIn, revealAll } from '../lib/reveal';
import { sceneState } from '../lib/scene';
import { pad } from '../lib/format';
import Chars from '../components/Chars';
import Counter from '../components/Counter';
import StatusBadge from '../components/StatusBadge';
import { BrowserFrame } from '../components/Shot';
import LiveEmbed from '../components/LiveEmbed';
import AudienceGrid from '../components/Audience';
import { IdeasStrip, RoadmapLanes, RoadmapSummary } from '../components/Roadmap';
import { roadmapIdeas, roadmapLanes } from '../lib/roadmap';
import { isShown } from '../lib/sections';
import type { Project, SectionKey } from '../types';
import { ConnectedNet, TechTiles } from '../components/StackPanel';
import { ArrowRight, External, Play } from '../components/Icons';
import ScreenExplorer from '../components/ScreenExplorer';
import { useLightbox } from '../components/Lightbox';
import { hasExplorer, highlightsOf } from '../lib/gallery';
import { getLenis } from '../lib/smooth';
import SectionNav from '../components/SectionNav';

export default function ProjectPage() {
  const { slug } = useParams();
  const { getProject } = useShowcase();
  const project = getProject(slug);
  if (!project) return <Navigate to="/systems" replace />;
  return <Inner key={project.slug} slug={project.slug} />;
}

function Inner({ slug }: { slug: string }) {
  const { projects, getProject } = useShowcase();
  const p = getProject(slug)!;
  const root = useRef<HTMLDivElement>(null);
  const idx = projects.indexOf(p);
  const next = projects[(idx + 1) % projects.length];
  const related = (p.connects ?? []).map((s) => getProject(s)).filter(Boolean);
  const liveUrl = p.live?.[0];
  const users = p.users ?? [];
  const show = (k: SectionKey) => isShown(p, k);
  const roadmap = p.roadmap ?? [];
  const highlights = highlightsOf(p);
  const explorer = hasExplorer(p);
  const [openViewer, viewer] = useLightbox(p);

  /** scroll down to the full gallery (works with Lenis smooth scrolling and without it) */
  const browseAll = () => {
    const target = root.current?.querySelector<HTMLElement>('#explore');
    if (!target) return;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(target, { offset: -70, duration: 1.4 });
    else target.scrollIntoView({ behavior: 'smooth' });
  };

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

      gsap.to('.p-hero .tilt .frame', {
        rotateX: -4,
        yPercent: -8,
        ease: 'none',
        scrollTrigger: { trigger: '.p-hero', start: 'top top', end: 'bottom top', scrub: true },
      });

      revealAll(el);

      gsap.utils.toArray<HTMLElement>('.h2 .char', el).length &&
        gsap.utils.toArray<HTMLElement>('.h2', el).forEach((h) => {
          gsap.fromTo(
            h.querySelectorAll('.char'),
            { yPercent: 115 },
            { yPercent: 0, duration: 1, stagger: 0.015, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } },
          );
        });

      gsap.from('.feature', {
        opacity: 0,
        y: 30,
        duration: 0.8,
        stagger: 0.06,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.features', start: 'top 82%', once: true },
      });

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

      if (el.querySelector('.aud-card')) {
        gsap.from('.aud-card', {
          opacity: 0,
          y: 34,
          duration: 0.8,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: '.aud-grid', start: 'top 85%', once: true },
        });
      }

      if (el.querySelector('.tech-tile')) {
        gsap.from('.tech-tile', {
          opacity: 0,
          y: 22,
          scale: 0.94,
          duration: 0.7,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: { trigger: '.stack-panel', start: 'top 85%', once: true },
        });
      }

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
      <section className="wrap p-hero" data-nav="Intro">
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
            <BrowserFrame src={highlights[0]?.screen.src ?? p.screens[0]?.src} alt={p.name} url={liveUrl?.url} />
          </div>
        </div>
      </section>

      {show('metrics') && (
        <section className="wrap" style={{ paddingBottom: 40 }}>
          <div
            className="metrics"
            data-reveal
            style={{
              ['--metric-cols' as string]:
                p.metrics.length <= 4 ? Math.max(1, p.metrics.length) : p.metrics.length <= 6 ? 3 : 4,
            }}
          >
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

      {show('overview') && (
      <section data-nav="Overview" className="section">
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
      )}

      {show('users') && (
        <section data-nav="Users" className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <span className="eyebrow">Users</span>
            <h2 className="h2" style={{ marginBottom: 40 }}>
              <Chars text="Who uses it" />
            </h2>
            <AudienceGrid users={users} />
          </div>
        </section>
      )}

      {show('features') && (
      <section data-nav="Features" className="section" style={{ paddingTop: 0 }}>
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
      )}

      {show('screens') && (
        <section data-nav="Screens" className="gallery">
          <div className="gallery-head">
            <div>
              <span className="eyebrow">Screens</span>
              <h2 className="h2">
                <Chars text="See it in action" />
              </h2>
            </div>
            <div className="gallery-head-r">
              {explorer && (
                <button type="button" className="gallery-more" onClick={browseAll}>
                  Browse all <b>{p.screens.length}</b> screens ↓
                </button>
              )}
              <span className="mono" style={{ color: 'var(--faint)', fontSize: 12 }}>
                {highlights.length > 1 ? 'SCROLL →' : ''}
              </span>
            </div>
          </div>
          <div className="gallery-track">
            {highlights.map(({ screen: s, index: k }, i) => (
              <figure
                className="gslide"
                key={`${s.src}-${k}`}
                style={{ margin: 0 }}
                role="button"
                tabIndex={0}
                aria-label={`Open ${s.title} full size`}
                onClick={() => openViewer(p.screens.map((_, n) => n), k)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openViewer(p.screens.map((_, n) => n), k);
                  }
                }}
              >
                <BrowserFrame src={s.src} alt={s.title} url={p.live?.[Math.min(k, (p.live?.length ?? 1) - 1)]?.url} />
                <figcaption>
                  <div>
                    <b>{s.title}</b>
                    {s.caption}
                  </div>
                  <span className="mono">
                    {pad(i + 1)}/{pad(highlights.length)}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
          {highlights.length > 1 && (
            <div className="gallery-bar">
              <i />
            </div>
          )}
        </section>
      )}

      {show('screens') && explorer && <ScreenExplorer project={p} onOpen={openViewer} />}

     {show('live') && p.live && (
        <section data-nav="Live" className="section">
          <div className="wrap">
            <span className="eyebrow">Live view</span>
            <h2 className="h2" style={{ marginBottom: 40 }}>
              <Chars text="Try the real thing" />
            </h2>
          </div>
          <div className="wrap live-wide" data-reveal>
            <LiveEmbed links={p.live} />
          </div>
        </section>
      )}

      {show('stack') && (p.tech.length > 0 || related.length > 0) && (
      <section data-nav="Stack" className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className={`panel stack-panel ${p.tech.length > 0 && related.length > 0 ? '' : 'solo'}`} data-reveal>
            {p.tech.length > 0 && (
              <div>
                <span className="tag">Built with</span>
                <TechTiles tech={p.tech} />
              </div>
            )}
            {related.length > 0 && (
              <div>
                <span className="tag">Connected systems</span>
                <ConnectedNet from={p} related={related as Project[]} />
              </div>
            )}
          </div>
        </div>
      </section>
      )}

      {show('roadmap') && (
        <section data-nav="Roadmap" className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="rm-top">
              <div>
                <span className="eyebrow">Roadmap</span>
                <h2 className="h2">
                  <Chars text="Where it’s going" />
                </h2>
              </div>
              <RoadmapSummary roadmap={roadmap} />
            </div>
            <RoadmapLanes lanes={roadmapLanes(roadmap)} scroll />
            <IdeasStrip ideas={roadmapIdeas(roadmap)} />
          </div>
        </section>
      )}

      <section className="wrap">
        <Link to={`/systems/${next.slug}`} className="next-up" style={{ ['--c' as string]: next.accent }}>
          <span className="eyebrow">Next system</span>
          <div className="display" style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            {next.name} <ArrowRight width={56} height={56} />
          </div>
        </Link>
      </section>
      <SectionNav root={root} />
      {viewer}
    </div>
  );
}