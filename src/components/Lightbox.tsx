import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Project } from '../types';
import { gsap } from '../lib/gsap';
import { getLenis } from '../lib/smooth';
import { assetUrl, pad } from '../lib/format';
import { prefersReduced } from '../lib/motion';
import { ArrowLeft, ArrowRight, Close, Expand } from './Icons';
import '../styles/gallery.css';

interface LightboxProps {
  project: Project;
  /** indices into project.screens, in the order they can be browsed */
  list: number[];
  /** position inside `list` to open on */
  start: number;
  onClose: () => void;
}

/** Fullscreen screenshot viewer: arrows / swipe, filmstrip, actual-size toggle. */
export function Lightbox({ project, list, start, onClose }: LightboxProps) {
  const [at, setAt] = useState(start);
  const [zoom, setZoom] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const dir = useRef(1);
  const closing = useRef(false);
  const idx = list[at];
  const s = project.screens[idx];
  const src = assetUrl(s?.src);
  const [failed, setFailed] = useState(false);

  const go = useCallback(
    (to: number) => {
      if (to < 0 || to >= list.length || to === at) return;
      dir.current = to > at ? 1 : -1;
      setZoom(false);
      setFailed(false);
      setAt(to);
    },
    [at, list.length],
  );

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    if (prefersReduced() || !root.current) return onClose();
    gsap.to(root.current, { opacity: 0, duration: 0.22, ease: 'power2.in', onComplete: onClose });
  }, [onClose]);

  /* keep the latest handlers reachable from the long-lived listeners below */
  const api = useRef({ go, close, at, zoom });
  api.current = { go, close, at, zoom };

  /* lock the page behind it, give focus to the dialog, hand everything back on close */
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const presenting = document.body.classList.contains('presenting');
    if (!presenting) getLenis()?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current?.focus({ preventScroll: true });
    if (!prefersReduced()) {
      gsap.fromTo(root.current, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power2.out' });
    }
    return () => {
      document.body.style.overflow = prevOverflow;
      if (!presenting) getLenis()?.start();
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  /* keys run in the capture phase and stop there, so the presentation deck underneath never sees them */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const a = api.current;
      switch (e.key) {
        case 'Escape':
          a.close();
          break;
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
        case 'Enter':
          a.go(a.at + 1);
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
        case 'Backspace':
          a.go(a.at - 1);
          break;
        case 'Home':
          a.go(0);
          break;
        case 'End':
          a.go(list.length - 1);
          break;
        case 'z':
        case 'Z':
          setZoom((v) => !v);
          break;
        default:
          return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [list.length]);

  /* swipe to browse; touch events stop here so a deck underneath does not change slide */
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let x0 = 0;
    const start = (e: TouchEvent) => {
      x0 = e.touches[0].clientX;
      e.stopPropagation();
    };
    const end = (e: TouchEvent) => {
      e.stopPropagation();
      if (api.current.zoom) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 60) api.current.go(api.current.at + (dx < 0 ? 1 : -1));
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchend', end);
    };
  }, []);

  /* fade/slide the picture in once it has loaded */
  const reveal = useCallback((el: HTMLImageElement | null) => {
    if (!el || el.dataset.shown) return;
    el.dataset.shown = '1';
    if (prefersReduced()) {
      el.style.opacity = '1';
      return;
    }
    gsap.fromTo(
      el,
      { opacity: 0, x: 56 * dir.current, scale: 0.985 },
      { opacity: 1, x: 0, scale: 1, duration: 0.55, ease: 'power3.out', clearProps: 'transform' },
    );
  }, []);

  useLayoutEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth) reveal(el);
  }, [idx, reveal]);

  /* filmstrip follows the current screen; neighbours are preloaded so arrows feel instant */
  useEffect(() => {
    strip.current
      ?.querySelector<HTMLElement>('[aria-current="true"]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: prefersReduced() ? 'auto' : 'smooth' });
    [at - 1, at + 1].forEach((k) => {
      const n = project.screens[list[k]];
      const u = assetUrl(n?.src);
      if (u) new Image().src = u;
    });
  }, [at, list, project.screens]);

  useEffect(() => {
    if (!zoom) return;
    stage.current?.scrollTo({ left: 0, top: 0 });
  }, [zoom]);

  if (!s) return null;

  return createPortal(
    <div
      ref={root}
      className={`lb ${zoom ? 'is-zoom' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${project.shortName} screenshots`}
      tabIndex={-1}
      style={{ ['--accent' as string]: project.accent }}
      data-lenis-prevent
    >
      <header className="lb-top">
        <div className="lb-title">
          <span className="eyebrow">
            {project.shortName} · {pad(at + 1)} / {pad(list.length)}
          </span>
          <h3>{s.title}</h3>
        </div>
        <div className="lb-actions">
          {s.tag && <span className="chip">{s.tag}</span>}
          <button
            type="button"
            className={`icon-btn ${zoom ? 'on' : ''}`}
            onClick={() => setZoom((v) => !v)}
            title="Actual size (Z)"
            aria-label="Toggle actual size"
            aria-pressed={zoom}
          >
            <Expand />
          </button>
          <button type="button" className="icon-btn" onClick={close} title="Close (Esc)" aria-label="Close">
            <Close />
          </button>
        </div>
      </header>

      <div className="lb-body">
        <div
          ref={stage}
          className="lb-stage"
          onClick={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('lb-fig')) close();
          }}
        >
          <figure className="lb-fig">
            {src && !failed ? (
              <img
                key={idx}
                ref={img}
                className="lb-img"
                src={src}
                alt={s.title}
                draggable={false}
                onLoad={(e) => reveal(e.currentTarget)}
                onError={() => setFailed(true)}
                onClick={() => setZoom((v) => !v)}
              />
            ) : (
              <div className="ph lb-ph">
                <div>
                  <b>Screenshot missing</b>
                  {s.src}
                </div>
              </div>
            )}
          </figure>
        </div>
        <button type="button" className="lb-nav prev" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous screen">
          <ArrowLeft />
        </button>
        <button type="button" className="lb-nav next" onClick={() => go(at + 1)} disabled={at === list.length - 1} aria-label="Next screen">
          <ArrowRight />
        </button>
      </div>

      <footer className="lb-foot">
        <p className="lb-cap">{s.caption}</p>
        {list.length > 1 && (
          <div className="lb-strip" ref={strip}>
            {list.map((k, n) => {
              const t = project.screens[k];
              const thumb = assetUrl(t.src);
              return (
                <button
                  key={`${k}-${n}`}
                  type="button"
                  className="lb-thumb"
                  aria-current={n === at ? 'true' : undefined}
                  aria-label={t.title}
                  onClick={() => go(n)}
                >
                  {thumb ? <img src={thumb} alt="" loading="lazy" draggable={false} /> : <span />}
                </button>
              );
            })}
          </div>
        )}
      </footer>
    </div>,
    document.body,
  );
}

/** `[open, node]`: call open(list, at) to show the viewer, and render `node` somewhere in your component. */
export function useLightbox(project: Project): [(list: number[], at: number) => void, ReactNode] {
  const [state, setState] = useState<{ list: number[]; at: number } | null>(null);
  const open = useCallback((list: number[], at: number) => setState({ list, at }), []);
  const node = state ? (
    <Lightbox project={project} list={state.list} start={state.at} onClose={() => setState(null)} />
  ) : null;
  return [open, node];
}