import { Fragment, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Project } from '../types';
import { ArrowRight } from './Icons';

/** two-letter mark for a technology: "TypeScript" -> TS, "REST API" -> RA, "Vite" -> Vi */
const mark = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const caps = name.match(/[A-Z]/g);
  if (caps && caps.length >= 2) return caps.slice(0, 2).join('');
  return name.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
};

const spotlight = (e: PointerEvent<HTMLDivElement>) => {
  const tile = (e.target as HTMLElement).closest<HTMLElement>('.tech-tile');
  if (!tile) return;
  const r = tile.getBoundingClientRect();
  tile.style.setProperty('--mx', `${e.clientX - r.left}px`);
  tile.style.setProperty('--my', `${e.clientY - r.top}px`);
};

/** Tech stack as tiles with a cursor-following glow. `slide` tags tiles for the deck's stagger. */
export function TechTiles({ tech, slide = false }: { tech: string[]; slide?: boolean }) {
  return (
    <div className="tech-tiles" onPointerMove={spotlight}>
      {tech.map((t) => (
        <div className="tech-tile" key={t} {...(slide ? { 'data-s': '' } : {})}>
          <span className="tech-mark" aria-hidden="true">
            {mark(t)}
          </span>
          <span className="tech-name">{t}</span>
        </div>
      ))}
    </div>
  );
}

/** This system on the left, each connected system on the right, joined by flowing lines in that system's own colour. */
export function ConnectedNet({ from, related }: { from: Project; related: Project[] }) {
  const n = related.length;
  if (!n) return null;
  return (
    <div className="net">
      <div className="net-core" style={{ gridRow: `1 / span ${n}` }}>
        <b>{from.shortName}</b>
        <small>this system</small>
      </div>
      {related.map((r, k) => {
        const vars = { gridRow: k + 1, ['--c' as string]: r.accent, ['--k' as string]: k } as CSSProperties;
        return (
          <Fragment key={r.slug}>
            <i className="net-line" style={vars} aria-hidden="true" />
            <Link to={`/systems/${r.slug}`} className="net-node" style={vars}>
              <i className="net-dot" />
              <span>
                <b>{r.shortName}</b>
                <small>{r.name}</small>
              </span>
              <ArrowRight width={15} height={15} />
            </Link>
          </Fragment>
        );
      })}
    </div>
  );
}