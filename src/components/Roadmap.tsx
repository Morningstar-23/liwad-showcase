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

/** Shipped / Now / Next / Later columns joined by one timeline rail. Any number of items per lane. */
export function RoadmapLanes({ lanes, shippedLimit }: { lanes: Lane[]; shippedLimit?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`rm ${seen ? 'in' : ''}`} style={{ ['--cols' as string]: lanes.length } as CSSProperties}>
      <div className="rm-lanes">
        {lanes.map((l, li) => {
          const cap = l.key === 'done' && shippedLimit ? shippedLimit : Infinity;
          const shown = l.items.slice(0, cap);
          const hidden = l.items.length - shown.length;
          return (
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
              <ul className="rm-list">
                {shown.map((r, k) => (
                  <li className="rm-item" key={`${r.label}-${k}`} style={{ ['--i' as string]: k } as CSSProperties}>
                    <div className="rm-row">
                      <span className="rm-label">{r.label}</span>
                      {r.eta && <em className="rm-eta">{r.eta}</em>}
                    </div>
                    {r.note && <p className="rm-note">{r.note}</p>}
                  </li>
                ))}
              </ul>
              {l.total === 0 && <p className="rm-empty">Nothing here yet.</p>}
              {hidden > 0 && <p className="rm-more">+{hidden} more shipped</p>}
            </div>
          );
        })}
      </div>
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