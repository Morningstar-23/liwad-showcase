import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { SiteConfig } from '../types';
import { useShowcase } from '../context/ShowcaseContext';
import { buildDeck, shippedOf, slideAccent, slideProject, slideTitle, type Slide } from '../lib/deck';
import { gsap } from '../lib/gsap';
import { getLenis } from '../lib/smooth';
import { sceneState } from '../lib/scene';
import { assetUrl, pad } from '../lib/format';
import Chars from '../components/Chars';
import Counter from '../components/Counter';
import StatusBadge from '../components/StatusBadge';
import { BrowserFrame } from '../components/Shot';
import LiveEmbed from '../components/LiveEmbed';
import AudienceGrid from '../components/Audience';
import ScreenExplorer from '../components/ScreenExplorer';
import { TechTiles } from '../components/StackPanel';
import { IdeasStrip, RoadmapLanes, RoadmapSummary } from '../components/Roadmap';
import { ArrowLeft, ArrowRight, Close, Expand, Grid } from '../components/Icons';

export default function Present() {
  const { slug } = useParams();
  const { projects, getProject, site } = useShowcase();
  const single = slug ? getProject(slug) : undefined;
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();

  const deck = useMemo(() => buildDeck(single ? [single] : projects, !!single), [single, projects]);
  const [i, setI] = useState(() => Math.min(deck.length - 1, Math.max(0, Number(sp.get('s') ?? 0) || 0)));
  const [overview, setOverview] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const ovRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const dirRef = useRef(1);
  const slide = deck[i];
  /** tick under the mouse: which slide, and where to put its preview */
  const [peek, setPeek] = useState<{ k: number; x: number } | null>(null);

  useEffect(() => {
    document.body.classList.add('presenting');
    getLenis()?.stop();
    window.scrollTo(0, 0);
    return () => {
      document.body.classList.remove('presenting');
      getLenis()?.start();
    };
  }, []);

  useEffect(() => {
    const p = slideProject(slide);
    sceneState.accent = p?.accent ?? (slide.kind === 'cover' || slide.kind === 'end' ? slide.accent : '#38bdf8');
    sceneState.intensity = slide.kind === 'cover' || slide.kind === 'title' || slide.kind === 'end' ? 1 : 0.4;
    sceneState.scroll = i / Math.max(1, deck.length - 1);
    sceneState.pulse = slide.kind === 'title' ? 1 : 0.4;
    setSp({ s: String(i) }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, deck]);

  useLayoutEffect(() => {
    const el = stage.current?.querySelector<HTMLElement>('.slide');
    if (!el) return;
    const dir = dirRef.current;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(el, { opacity: 0, x: 70 * dir, filter: 'blur(8px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.7 }, 0);
      const parts = el.querySelectorAll('[data-s]');
      if (parts.length) tl.from(parts, { opacity: 0, y: 34, duration: 0.8, stagger: 0.07 }, 0.15);
      const chars = el.querySelectorAll('.char');
      if (chars.length)
        tl.fromTo(chars, { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1, ease: 'power4.out', stagger: 0.018 }, 0.1);
      const frame = el.querySelector('.frame');
      if (frame && el.classList.contains('slide-screen'))
        tl.from(frame, { scale: 0.93, rotateX: 8, transformPerspective: 1200, duration: 1.1 }, 0.1);
    }, el);
    return () => ctx.revert();
  }, [i, deck]);

  /* when the overview opens: focus it (so arrow keys / PageDown scroll it) and bring the current slide into view */
  useEffect(() => {
    if (!overview) return;
    const box = ovRef.current;
    if (!box) return;
    box.focus({ preventScroll: true });
    box.querySelector<HTMLElement>('.ov-item.now')?.scrollIntoView({ block: 'center' });
  }, [overview]);

  const go = useCallback(
    (to: number) => {
      if (busy.current || to === i || to < 0 || to >= deck.length) return;
      busy.current = true;
      dirRef.current = to > i ? 1 : -1;
      const el = stage.current?.querySelector<HTMLElement>('.slide');
      if (!el) {
        setI(to);
        busy.current = false;
        return;
      }
      gsap.to(el, {
        opacity: 0,
        x: -50 * dirRef.current,
        filter: 'blur(6px)',
        duration: 0.32,
        ease: 'power2.in',
        onComplete: () => {
          setI(to);
          busy.current = false;
        },
      });
    },
    [i, deck.length],
  );

  const exit = useCallback(() => nav(single ? `/systems/${single.slug}` : '/'), [nav, single]);
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (overview && !['Escape', 'o', 'O', 'f', 'F'].includes(e.key)) return; // let the overview scroll and its buttons work natively
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
        case 'Enter':
          e.preventDefault();
          go(i + 1);
          break;
        case 'ArrowLeft':
        case 'PageUp':
        case 'Backspace':
          e.preventDefault();
          go(i - 1);
          break;
        case 'Home':
          go(0);
          break;
        case 'End':
          go(deck.length - 1);
          break;
        case 'f':
        case 'F':
          fullscreen();
          break;
        case 'o':
        case 'O':
          setOverview((v) => !v);
          break;
        case 'Escape':
          if (overview) setOverview(false);
          else if (!document.fullscreenElement) exit();
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, i, deck.length, overview, exit]);

  useEffect(() => {
    let x0 = 0;
    const s = (e: TouchEvent) => (x0 = e.touches[0].clientX);
    const e_ = (e: TouchEvent) => {
      if (overview) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 60) go(i + (dx < 0 ? 1 : -1));
    };
    window.addEventListener('touchstart', s);
    window.addEventListener('touchend', e_);
    return () => {
      window.removeEventListener('touchstart', s);
      window.removeEventListener('touchend', e_);
    };
  }, [go, i, overview]);

  const accent = slideAccent(slide, '#38bdf8');
  const p = slideProject(slide);

  return (
    <div className="deck" style={{ ['--accent' as string]: accent }}>
      <div className="deck-top">
        <div className="brandmini">
          <i />
          <span>{p ? p.name : `${site.orgShort} · ${site.title}`}</span>
        </div>
        <div className="deck-actions">
          <button className="icon-btn" onClick={() => setOverview((v) => !v)} title="Slide overview (O)">
            <Grid />
          </button>
          <button className="icon-btn" onClick={fullscreen} title="Fullscreen (F)">
            <Expand />
          </button>
          <button className="icon-btn" onClick={exit} title="Exit (Esc)">
            <Close />
          </button>
        </div>
      </div>

      <div className="deck-stage" ref={stage}>
        <button className="deck-edge" style={{ left: 0 }} onClick={() => go(i - 1)} aria-label="Previous" />
        <button className="deck-edge" style={{ right: 0 }} onClick={() => go(i + 1)} aria-label="Next" />
        <SlideView key={i} slide={slide} site={site} />
        {overview && (
          <div
            className="overview"
            ref={ovRef}
            tabIndex={-1}
            data-lenis-prevent
            onWheel={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
          >
            <div className="overview-grid">
              {deck.map((s, k) => (
                <button
                  key={k}
                  className={`ov-item ${k === i ? 'now' : ''}`}
                  onClick={() => {
                    setOverview(false);
                    if (k !== i) go(k);
                  }}
                >
                  <small>{pad(k + 1)}</small>
                  <b>{slideTitle(s)}</b>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="deck-bottom">
        {peek && deck[peek.k] && (
          <Peek
            key={peek.k}
            slide={deck[peek.k]}
            site={site}
            n={peek.k + 1}
            x={peek.x}
            height={stage.current?.clientHeight ?? window.innerHeight}
          />
        )}
        <div className="ticks">
          {deck.map((_, k) => (
            <i
              key={k}
              className={k < i ? 'done' : k === i ? 'now' : ''}
              onClick={() => go(k)}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                const r = e.currentTarget.getBoundingClientRect();
                setPeek({ k, x: r.left + r.width / 2 });
              }}
              onPointerLeave={() => setPeek(null)}
            />
          ))}
        </div>
        <span className="hint">← → navigate · F fullscreen · O overview · Esc exit</span>
        <div className="deck-nav">
          <span>
            {pad(i + 1)} / {pad(deck.length)}
          </span>
          <button className="icon-btn" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous">
            <ArrowLeft />
          </button>
          <button className="icon-btn" onClick={() => go(i + 1)} disabled={i === deck.length - 1} aria-label="Next">
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  );
}

const PEEK_WIDTH = 340;

/** A real slide drawn at full size, then scaled down into a card above the hovered tick. */
function Peek({ slide, site, n, x, height }: { slide: Slide; site: SiteConfig; n: number; x: number; height: number }) {
  const scale = PEEK_WIDTH / window.innerWidth;
  const left = Math.min(Math.max(12, x - PEEK_WIDTH / 2), window.innerWidth - PEEK_WIDTH - 12);
  return (
    <div className="peek" style={{ left, width: PEEK_WIDTH, ['--accent' as string]: slideAccent(slide, '#38bdf8') }} aria-hidden="true">
      <div className="peek-view" style={{ height: height * scale }}>
        <div className="peek-canvas" style={{ width: window.innerWidth, height, transform: `scale(${scale})` }}>
          <PeekSlide slide={slide} site={site} />
        </div>
      </div>
      <div className="peek-label">
        <span>{pad(n)}</span>
        <b>{slideTitle(slide)}</b>
      </div>
    </div>
  );
}

/** Same as the real slide, except the two heavy ones: no live iframe, and a plain thumbnail wall for the gallery. */
function PeekSlide({ slide, site }: { slide: Slide; site: SiteConfig }) {
  if (slide.kind === 'live' || slide.kind === 'gallery') {
    return (
      <section className="slide">
        <span className="eyebrow">{slide.project.shortName}</span>
        <h2 className="big">{slide.kind === 'live' ? 'Live demo' : 'Every screen'}</h2>
        {slide.kind === 'gallery' && (
          <div className="peek-wall">
            {slide.project.screens.slice(0, 8).map((sc, k) => (
              <img key={k} src={assetUrl(sc.src)} alt="" />
            ))}
          </div>
        )}
      </section>
    );
  }
  return <SlideView slide={slide} site={site} />;
}

function SlideView({ slide, site }: { slide: Slide; site: SiteConfig }) {
  switch (slide.kind) {
    case 'cover':
      return (
        <section className="slide">
          <span className="eyebrow" data-s>
            {site.org}
          </span>
          <h2 className="big" style={{ marginTop: 22 }}>
            {site.headline.map((l, k) => (
              <span key={k} style={{ display: 'block' }}>
                <Chars text={l} className={k === 1 ? 'accent-text' : ''} />
              </span>
            ))}
          </h2>
          <p className="lead" data-s>
            {site.subtitle}
          </p>
          <div className="stat-label" data-s style={{ marginTop: 30 }}>
            {site.presenter} · {site.presenterRole} · {new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long' })}
          </div>
        </section>
      );
    case 'title': {
      const p = slide.project;
      return (
        <section className="slide">
          <div data-s style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <span className="eyebrow">
              System {pad(slide.index + 1)} / {pad(slide.total)} · {p.category}
            </span>
            <StatusBadge status={p.status} />
          </div>
          <h2 className="big" style={{ marginTop: 24 }}>
            <Chars text={p.name} />
          </h2>
          <p className="lead" data-s>
            {p.tagline}
          </p>
        </section>
      );
    }
    case 'overview': {
      const p = slide.project;
      return (
        <section className="slide">
          <span className="eyebrow" data-s>
            Overview
          </span>
          <h2>
            <Chars text="Why it exists" />
          </h2>
          <div className="slide-split">
            <div className="panel" data-s>
              <span className="tag">The problem</span>
              <p>{p.problem}</p>
            </div>
            <div className="panel" data-s>
              <span className="tag">The solution</span>
              <p>{p.solution}</p>
            </div>
          </div>
        </section>
      );
    }
    case 'users':
      return (
        <section className="slide">
          <span className="eyebrow" data-s>
            Users {slide.parts > 1 ? `· ${slide.part}/${slide.parts}` : ''}
          </span>
          <h2>
            <Chars text="Who uses it" />
          </h2>
          <AudienceGrid users={slide.items} slide />
        </section>
      );
    case 'features':
      return (
        <section className="slide">
          <span className="eyebrow" data-s>
            Capabilities {slide.parts > 1 ? `· ${slide.part}/${slide.parts}` : ''}
          </span>
          <h2>
            <Chars text="What it does" />
          </h2>
          <div className="slide-features">
            {slide.items.map((f, k) => (
              <div className="feature" key={f.title} data-s>
                <span className="n">{pad((slide.part - 1) * 6 + k + 1)}</span>
                <h4>{f.title}</h4>
                <p>{f.description}</p>
              </div>
            ))}
          </div>
        </section>
      );
    case 'screen': {
      const p = slide.project;
      const url = p.live?.[Math.min(slide.n - 1, (p.live?.length ?? 1) - 1)]?.url;
      return (
        <section className="slide slide-screen">
          <div className="screen-wrap">
            <BrowserFrame src={slide.screen.src} alt={slide.screen.title} url={url} />
          </div>
          <div className="cap" data-s>
            <div>
              <span className="eyebrow">
                {p.shortName} · Screen {slide.n}/{slide.of}
              </span>
              <h2>{slide.screen.title}</h2>
            </div>
            <p>{slide.screen.caption}</p>
          </div>
        </section>
      );
    }
    case 'gallery':
      return (
        <section className="slide slide-gallery">
          <span className="eyebrow" data-s>
            {slide.project.shortName} · Gallery
          </span>
          <h2>
            <Chars text="Every screen" />
          </h2>
          <div data-s>
            <ScreenExplorer project={slide.project} variant="slide" />
          </div>
        </section>
      );
    case 'metrics':
      return (
        <section className="slide">
          <span className="eyebrow" data-s>
            Impact
          </span>
          <h2>
            <Chars text="By the numbers" />
          </h2>
          <div
            className="slide-metrics"
            style={{ gridTemplateColumns: `repeat(${slide.project.metrics.length <= 4 ? slide.project.metrics.length : 3}, minmax(0, 1fr))` }}
          >
            {slide.project.metrics.map((m) => (
              <div className="m" key={m.label} data-s>
                <div className="stat-num">
                  <Counter metric={m} trigger={false} />
                </div>
                <div className="stat-label">{m.label}</div>
              </div>
            ))}
          </div>
        </section>
      );

    case 'live':
      return (
        <section className="slide slide-live">
          <div data-s style={{ display: 'flex', alignItems: 'baseline', gap: 18, justifyContent: 'center' }}>
            <span className="eyebrow">Live demo</span>
            <h2 style={{ fontSize: 'clamp(22px,2.6vw,38px)', margin: 0 }}>{slide.project.shortName}</h2>
          </div>
          <div data-s>
            <LiveEmbed links={slide.project.live!} />
          </div>
        </section>
      );

    case 'stack': {
      const p = slide.project;
      const shipped = shippedOf(p);
      return (
        <section className="slide">
          <span className="eyebrow" data-s>
            Under the hood
          </span>
          <h2>
            <Chars text="Stack & what’s shipped" />
          </h2>
          <div className="slide-split" style={{ alignItems: 'start' }}>
            {p.tech.length > 0 && (
              <div className="panel" data-s>
                <span className="tag">Tech stack</span>
                <TechTiles tech={p.tech} slide />
              </div>
            )}
            {shipped.length > 0 && (
              <div className="panel" data-s>
                <span className="tag">Shipped so far</span>
                <ul className="timeline">
                  {shipped.slice(0, 6).map((r, k) => (
                    <li key={`${r.label}-${k}`} className="done">
                      {r.label}
                    </li>
                  ))}
                </ul>
                {shipped.length > 6 && <p className="rm-more">+{shipped.length - 6} more shipped</p>}
              </div>
            )}
          </div>
        </section>
      );
    }
    case 'roadmap': {
      const p = slide.project;
      return (
        <section className="slide slide-roadmap">
          <div data-s style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <span className="eyebrow">Roadmap {slide.parts > 1 ? `· ${slide.part}/${slide.parts}` : ''}</span>
            <RoadmapSummary roadmap={p.roadmap ?? []} />
          </div>
          <h2>
            <Chars text="Where it’s going" />
          </h2>
          {slide.lanes.length > 0 && (
            <div data-s className="rm-stage">
              <RoadmapLanes lanes={slide.lanes} />
            </div>
          )}
          {(slide.ideas?.length ?? 0) > 0 && (
            <div data-s>
              <IdeasStrip ideas={slide.ideas!} />
            </div>
          )}
        </section>
      );
    }
    case 'end':
      return (
        <section className="slide" style={{ alignItems: 'flex-start' }}>
          <span className="eyebrow" data-s>
            Thank you
          </span>
          <h2 className="big" style={{ marginTop: 22 }}>
            <Chars text="Questions?" />
          </h2>
          <p className="lead" data-s>
            {site.presenter} · {site.presenterRole} · {site.org}
          </p>
          <div data-s style={{ marginTop: 26 }}>
            <Link to="/systems" className="btn">
              Back to all systems
            </Link>
          </div>
        </section>
      );
  }
}