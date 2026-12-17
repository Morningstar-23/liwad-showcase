import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { Flip } from 'gsap/Flip';
import type { Project } from '../types';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { assetUrl, pad } from '../lib/format';
import { prefersReduced } from '../lib/motion';
import { tagsOf } from '../lib/gallery';
import Chars from './Chars';
import { Shot } from './Shot';
import { useLightbox } from './Lightbox';
import CardSwap, { type CardSwapHandle } from './CardSwap';
import { ArrowLeft, ArrowRight, Expand, Grid } from './Icons';
import '../styles/gallery.css';

gsap.registerPlugin(Flip);

type View = 'grid' | 'stack';

/** tiles per page in grid view */
const PAGE_SIZE = 6;
const SLIDE_PAGE_SIZE = 8;

interface Props {
  project: Project;
  /** 'page' = full section on the system page, 'slide' = compact version inside the presentation deck */
  variant?: 'page' | 'slide';
  /** let the parent own the lightbox (so other parts of the page can share it) */
  onOpen?: (list: number[], at: number) => void;
}

/** Every screenshot of a system: filter by tag, browse as a grid or a 3D card stack, open any of them full size. */
export default function ScreenExplorer({ project, variant = 'page', onOpen }: Props) {
  const slide = variant === 'slide';
  const root = useRef<HTMLElement>(null);
  const swap = useRef<CardSwapHandle>(null);
  const [tag, setTag] = useState('all');
  const [view, setView] = useState<View>('grid');
  /** which toggle button is picked: moves at once, while `view` waits for the exit animation */
  const [mode, setMode] = useState<View>('grid');
  const [front, setFront] = useState(0);
  const [page, setPage] = useState(0);
  const [ownOpen, ownNode] = useLightbox(project);
  const open = onOpen ?? ownOpen;

  const tags = useMemo(() => tagsOf(project), [project]);
  const all = project.screens;
  const visible = useMemo(
    () => all.map((s, i) => ({ s, i })).filter(({ s }) => tag === 'all' || s.tag?.trim() === tag),
    [all, tag],
  );
  const visibleIdx = useMemo(() => visible.map((v) => v.i), [visible]);
  const size = slide ? SLIDE_PAGE_SIZE : PAGE_SIZE;
  const pages = Math.max(1, Math.ceil(visible.length / size));
  const at = Math.min(page, pages - 1);
  const onPage = Math.min(size, visible.length - at * size);
  const countOf = (t: string) => (t === 'all' ? all.length : all.filter((s) => s.tag?.trim() === t).length);

  const stackItems = useMemo(
    () => visible.map(({ s }) => ({ title: s.title, image: assetUrl(s.src) ?? '', alt: s.title })),
    [visible],
  );

  /* tiles rise in as the section scrolls into view (the deck animates its own slides) */
  useGSAP(
    () => {
      if (slide || prefersReduced()) return;
      const tiles = gsap.utils.toArray<HTMLElement>('.sx-item:not(.is-off)', root.current);
      if (!tiles.length) return;
      gsap.set(tiles, { opacity: 0 });
      ScrollTrigger.batch(tiles, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) =>
          gsap.fromTo(
            batch,
            { opacity: 0, y: 44, scale: 0.96 },
            { opacity: 1, y: 0, scale: 1, duration: 0.85, stagger: 0.06, ease: 'power3.out', clearProps: 'opacity,transform' },
          ),
      });
    },
    { scope: root, dependencies: [project.slug] },
  );

  /** change filter: snapshot the tiles, re-render, then let Flip glide them to their new places */
  const pick = (next: string) => {
    if (next === tag) return;
    const tiles = view === 'grid' && !prefersReduced() ? gsap.utils.toArray<HTMLElement>('.sx-item', root.current) : [];
    const state = tiles.length ? Flip.getState(tiles) : null;
    flushSync(() => {
      setTag(next);
      setFront(0);
      setPage(0);
    });
    if (!state) return;
    Flip.from(state, {
      duration: 0.7,
      ease: 'power3.inOut',
      stagger: 0.025,
      absolute: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0.9, duration: 0.3, ease: 'power2.in' }),
    });
  };

  const goPage = (next: number) => {
    if (next < 0 || next >= pages || next === at) return;
    flushSync(() => setPage(next));
    if (prefersReduced()) return;
    gsap.fromTo(
      gsap.utils.toArray<HTMLElement>('.sx-item:not(.is-off)', root.current),
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power3.out', clearProps: 'opacity,transform' },
    );
  };

  const body = useRef<HTMLDivElement>(null);
  const switching = useRef(false);

  /**
   * Grid <-> stack. Grid tiles gather to where the front card sits, then the stack rises;
   * going back, the tiles deal out from that same spot. The height eases so the page doesn't jump.
   */
  const switchView = (next: View) => {
    const el = body.current;
    if (next === view || switching.current) return;
    setMode(next);
    /* a remounted stack starts on the first card, so the text beside it must too */
    const swapView = () =>
      flushSync(() => {
        setFront(0);
        setView(next);
      });
    if (!el || prefersReduced()) return swapView();
    switching.current = true;

    const tilesNow = () => gsap.utils.toArray<HTMLElement>('.sx-item:not(.is-off)', el);
    const centre = (node: Element) => {
      const r = node.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    /* offset from a tile's own place to the pile */
    const toPile = (pile: { x: number; y: number }) => ({
      x: (_: number, t: Element) => pile.x - centre(t).x,
      y: (_: number, t: Element) => pile.y - centre(t).y,
    });

    const enter = (from: number, pile: { x: number; y: number } | null) => {
      const to = el.offsetHeight;
      const tl = gsap.timeline({
        onComplete: () => {
          switching.current = false;
          ScrollTrigger.refresh();
        },
      });
      tl.fromTo(el, { height: from }, { height: to, duration: 0.55, ease: 'power3.inOut', clearProps: 'height' }, 0);
      if (pile) {
        const offset = toPile(pile);
        tl.from(
          tilesNow(),
          { x: offset.x, y: offset.y, scale: 0.7, opacity: 0, duration: 0.7, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity' },
          0,
        );
      } else {
        tl.from(el.querySelectorAll('.sx-stage'), { opacity: 0, scale: 0.82, y: 30, duration: 0.7, ease: 'back.out(1.3)', clearProps: 'transform,opacity' }, 0);
        tl.from(el.querySelectorAll('.sx-info > *'), { opacity: 0, x: -24, duration: 0.5, stagger: 0.05, ease: 'power3.out', clearProps: 'transform,opacity' }, 0.1);
      }
    };

    if (next === 'stack') {
      const r = el.getBoundingClientRect();
      const offset = toPile({ x: r.left + r.width * 0.68, y: r.top + Math.min(r.height, 440) / 2 });
      gsap.to(tilesNow(), {
        x: offset.x,
        y: offset.y,
        scale: 0.7,
        opacity: 0,
        duration: 0.45,
        stagger: 0.03,
        ease: 'power3.in',
        overwrite: true,
        onComplete: () => {
          const from = el.offsetHeight;
          swapView();
          enter(from, null);
        },
      });
    } else {
      const pile = centre(el.querySelector('.sx-stage') ?? el);
      gsap.to(el.querySelectorAll('.sx-stack'), {
        opacity: 0,
        scale: 0.96,
        duration: 0.25,
        ease: 'power2.in',
        onComplete: () => {
          const from = el.offsetHeight;
          swapView();
          enter(from, pile);
        },
      });
    }
  };

  /* grid and stack have different heights: re-measure the scroll triggers further down */
  useEffect(() => {
    if (slide) return;
    const t = setTimeout(() => ScrollTrigger.refresh(), 800);
    return () => clearTimeout(t);
  }, [slide, view, tag]);

  const tilt = (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };
  const untilt = (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--rx', '0deg');
    e.currentTarget.style.setProperty('--ry', '0deg');
  };

  const cur = visible[Math.min(front, visible.length - 1)];
  const sectionProps = slide
    ? { className: 'sx sx-slide', ref: root as React.RefObject<HTMLElement> }
    : { className: 'section sx', id: 'explore', ref: root as React.RefObject<HTMLElement> };

  return (
    <section {...sectionProps} style={{ ['--accent' as string]: project.accent }}>
      <div className={slide ? 'sx-in' : 'wrap sx-in'}>
        {!slide && (
          <div className="sx-head" data-reveal>
            <div>
              <span className="eyebrow">Gallery</span>
              <h2 className="h2">
                <Chars text="Every screen" />
              </h2>
            </div>
            <span className="mono sx-count">
              {visible.length === all.length ? `${all.length} screens` : `${visible.length} of ${all.length} screens`}
            </span>
          </div>
        )}

        <div className="sx-bar" data-reveal={slide ? undefined : ''}>
          <div className="sx-chips" role="group" aria-label="Filter screens">
            {tags.length > 0 &&
              ['all', ...tags].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`chip btnlike ${tag === t ? 'on' : ''}`}
                  aria-pressed={tag === t}
                  onClick={() => pick(t)}
                >
                  {t === 'all' ? 'All' : t}
                  <b>{countOf(t)}</b>
                </button>
              ))}
          </div>
          <div className="sx-view" role="group" aria-label="View">
            <span className={`sx-pill ${mode === 'stack' ? 'right' : ''}`} aria-hidden="true" />
            <button type="button" className={mode === 'grid' ? 'on' : ''} aria-pressed={mode === 'grid'} onClick={() => switchView('grid')}>
              <Grid /> Grid
            </button>
            <button type="button" className={mode === 'stack' ? 'on' : ''} aria-pressed={mode === 'stack'} onClick={() => switchView('stack')}>
              <Expand /> Stack
            </button>
          </div>
        </div>

        <div ref={body} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 22 }}>
        {view === 'grid' ? (
          /* keys stop React reusing the faded-out stack element as the grid */
          <div key="grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 22 }}>
          <div className="sx-grid">
            {all.map((s, i) => {
              const n = visibleIdx.indexOf(i);
              const on = n >= 0 && Math.floor(n / size) === at;
              return (
                <div key={`${s.src}-${i}`} className={`sx-item ${on ? '' : 'is-off'}`} data-flip-id={String(i)}>
                  <button
                    type="button"
                    className="sx-tile"
                    onClick={() => open(visibleIdx, Math.max(0, n))}
                    onPointerMove={tilt}
                    onPointerLeave={untilt}
                    aria-label={`Open ${s.title}`}
                  >
                    <span className="sx-media">
                      <Shot src={s.src} alt={s.title} />
                    </span>
                    <span className="sx-meta">
                      <b>{s.title}</b>
                      {s.tag && <em>{s.tag}</em>}
                    </span>
                    <span className="sx-n mono">{pad(i + 1)}</span>
                    {s.featured && <span className="sx-star" title="Highlight" />}
                  </button>
                </div>
              );
            })}
            {/* blank cells keep a short last page the same height as the others */}
            {pages > 1 &&
              Array.from({ length: size - onPage }, (_, k) => (
                <div key={`ghost-${k}`} className="sx-ghost" aria-hidden="true">
                  <span className="sx-media" />
                </div>
              ))}
          </div>
          {pages > 1 && (
            <nav className="sx-pager" aria-label="Gallery pages">
              <button type="button" className="icon-btn" onClick={() => goPage(at - 1)} disabled={at === 0} aria-label="Previous page">
                <ArrowLeft />
              </button>
              {Array.from({ length: pages }, (_, k) => (
                <button key={k} type="button" className={`chip btnlike ${k === at ? 'on' : ''}`} aria-current={k === at ? 'page' : undefined} onClick={() => goPage(k)}>
                  {k + 1}
                </button>
              ))}
              <button type="button" className="icon-btn" onClick={() => goPage(at + 1)} disabled={at === pages - 1} aria-label="Next page">
                <ArrowRight />
              </button>
            </nav>
          )}
          </div>
        ) : (
          <div key="stack" className="sx-stack">
            <div className="sx-info">
              {cur && (
                <>
                  <span className="eyebrow">
                    {pad(Math.min(front, visible.length - 1) + 1)} / {pad(visible.length)}
                  </span>
                  <h3>{cur.s.title}</h3>
                  <div className="sx-tagslot">{cur.s.tag && <span className="chip">{cur.s.tag}</span>}</div>
                  <p>{cur.s.caption}</p>
                  <div className="sx-actions">
                    <button type="button" className="icon-btn" onClick={() => swap.current?.prev()} aria-label="Previous screen">
                      <ArrowLeft />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => swap.current?.next()} aria-label="Next screen">
                      <ArrowRight />
                    </button>
                    <button type="button" className="btn sm primary" onClick={() => open(visibleIdx, Math.min(front, visible.length - 1))}>
                      Open full size
                    </button>
                  </div>
                  <small className="sx-hint">Drag the front card, or click one behind it.</small>
                </>
              )}
            </div>
            <div className="sx-stage">
              {stackItems.length > 0 && (
                <CardSwap
                  key={`${tag}-${stackItems.length}`}
                  ref={swap}
                  items={stackItems}
                  theme="tech"
                  width={560}
                  height={310}
                  cardDistance={46}
                  verticalDistance={54}
                  depth={80}
                  skewAmount={5}
                  visibleCards={4}
                  autoplay={false}
                  onChange={setFront}
                  onCardClick={(i) => {
                    if (i === front) open(visibleIdx, i);
                  }}
                />
              )}
            </div>
          </div>
        )}
        </div>
      </div>
      {!onOpen && ownNode}
    </section>
  );
}