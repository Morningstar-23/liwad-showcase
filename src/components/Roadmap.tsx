import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { RoadmapItem } from '../types';
import { roadmapCounts, type Lane } from '../lib/roadmap';

/** Flips to true once the element scrolls into view, so CSS entrances play when you actually see them. */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

/**
 * One lane's list. On the page (`scroll`) a long list scrolls inside its column: the bottom fades out,
 * and items drift out of focus (blur + dim) the further they are from a "lens" that moves as you scroll.
 */
function LaneList({ items, scroll }: { items: RoadmapItem[]; scroll: boolean }) {
  const ref = useRef<HTMLUListElement>(null);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const ul = ref.current;
    if (!ul || !scroll) return;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const h = ul.clientHeight;
      const max = ul.scrollHeight - h;
      const over = max > 4;
      setOverflow((prev) => (prev === over ? prev : over));
      const rows = Array.from(ul.children) as HTMLElement[];
      if (!over) {
        ul.dataset.at = 'none';
        rows.forEach((el) => el.style.setProperty('--f', '0'));
        return;
      }
      const t = ul.scrollTop;
      ul.dataset.at = t < 4 ? 'top' : t > max - 4 ? 'end' : 'mid';
      const anchor = (t / max) * h; // lens sits at the top of the list, and travels to the bottom as you scroll down
      rows.forEach((el) => {
        const centre = el.offsetTop - t + el.offsetHeight / 2;
        const f = Math.min(1, Math.max(0, (Math.abs(centre - anchor) - 0.38 * h) / (0.5 * h)));
        el.style.setProperty('--f', f.toFixed(3));
      });
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    ul.addEventListener('scroll', queue, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(queue);
    ro?.observe(ul);
    Array.from(ul.children).forEach((c) => ro?.observe(c));
    return () => {
      ul.removeEventListener('scroll', queue);
      ro?.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [items, scroll]);

  return (
    <ul ref={ref} className={`rm-list ${scroll ? 'cap' : ''}`} data-at="none" {...(scroll && overflow ? { 'data-lenis-prevent': '' } : {})}>
      {items.map((r, k) => (
        <li className="rm-item" key={`${r.label}-${k}`} style={{ ['--i' as string]: Math.min(k, 8) } as CSSProperties}>
          <div className="rm-row">
            <span className="rm-label">{r.label}</span>
            {r.eta && <em className="rm-eta">{r.eta}</em>}
          </div>
          {r.note && <p className="rm-note">{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Shipped / Now / Next / Later columns joined by one timeline rail. Lanes with nothing in them are left out. */
export function RoadmapLanes({ lanes, scroll = false }: { lanes: Lane[]; scroll?: boolean }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const shown = lanes.filter((l) => l.items.length > 0);
  return (
    <div ref={ref} className={`rm ${seen ? 'in' : ''}`} style={{ ['--cols' as string]: Math.max(1, shown.length) } as CSSProperties}>
      {shown.length > 0 && (
        <div className="rm-lanes">
          {shown.map((l, li) => (
            <div className={`rm-lane ${l.key}`} key={l.key} style={{ ['--lane' as string]: li } as CSSProperties}>
              <div className="rm-rail" aria-hidden="true">
                <span className="rm-node" />
                <i className="rm-line" />
              </div>
              <div className="rm-title">
                <b>{l.label}</b>
                <span className="rm-count">{l.total}</span>
              </div>
              <small className="rm-blurb">{l.blurb}</small>
              <LaneList items={l.items} scroll={scroll} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Possible future updates as an endless, slowly drifting strip. Add as many as you like. */
export function IdeasStrip({ ideas }: { ideas: RoadmapItem[] }) {
  if (!ideas.length) return null;
  const rows = ideas.length > 10 ? 2 : 1;
  const buckets = Array.from({ length: rows }, (_, r) => ideas.filter((_, k) => k % rows === r));
  return (
    <div className="ideas">
      <div className="ideas-head">
        <span className="tag">Ideas</span>
        <small>Possible future updates. Hover to pause.</small>
      </div>
      <div className="ideas-rows">
        {buckets.map((row, r) => {
          const half = Array.from({ length: Math.max(1, Math.ceil(12 / row.length)) }).flatMap(() => row);
          const dur = Math.max(30, half.length * 4);
          return (
            <div className={`ideas-track ${r % 2 ? 'rev' : ''}`} style={{ ['--dur' as string]: `${dur}s` } as CSSProperties} key={r}>
              {[0, 1].map((copy) => (
                <ul key={copy} aria-hidden={copy === 1 || undefined}>
                  {half.map((it, k) => (
                    <li className="idea" key={k} title={it.note}>
                      <i />
                      {it.label}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RoadmapSummary({ roadmap }: { roadmap: RoadmapItem[] }) {
  const c = roadmapCounts(roadmap);
  const parts: [number, string][] = [
    [c.shipped, 'shipped'],
    [c.doing, 'in progress'],
    [c.next, 'up next'],
    [c.later, 'later'],
    [c.ideas, 'ideas'],
  ];
  const shown = parts.filter(([n]) => n > 0);
  if (!shown.length) return null;
  return (
    <div className="rm-sum">
      {shown.map(([n, label]) => (
        <span key={label}>
          <b>{n}</b> {label}
        </span>
      ))}
    </div>
  );
}