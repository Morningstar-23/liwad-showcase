import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Project } from '../types';
import { sceneState } from '../lib/scene';
import { assetUrl, pad } from '../lib/format';
import { highlightsOf } from '../lib/gallery';
import StatusBadge from './StatusBadge';
import CardSwap, { type CardSwapHandle } from './CardSwap';
import { ArrowLeft, ArrowRight } from './Icons';
import '../styles/gallery.css';

/** The landing page hero: one 3D card per system, each showing its best screen. Front card re-tints the backdrop. */
export default function HeroSwap({ projects }: { projects: Project[] }) {
  const nav = useNavigate();
  const swap = useRef<CardSwapHandle>(null);
  const front = useRef(0);
  const [cur, setCur] = useState(0);

  const list = useMemo(() => projects.filter((p) => highlightsOf(p)[0]), [projects]);
  const items = useMemo(
    () =>
      list.map((p) => ({
        title: `${p.shortName} · ${p.name}`,
        image: assetUrl(highlightsOf(p)[0].screen.src) ?? '',
        alt: p.name,
        icon: <i className="hs-dot" style={{ background: p.accent }} />,
      })),
    [list],
  );

  if (list.length < 2) return null;
  const p = list[Math.min(cur, list.length - 1)];

  const onChange = (i: number) => {
    front.current = i;
    setCur(i);
    const q = list[i];
    if (q) {
      sceneState.accent = q.accent;
      sceneState.pulse = 1;
    }
  };

  return (
    <div className="hero-swap" style={{ ['--accent' as string]: p.accent }}>
      <div className="hs-stage">
        <CardSwap
          ref={swap}
          items={items}
          theme="tech"
          width={560}
          height={330}
          cardDistance={52}
          verticalDistance={60}
          depth={90}
          skewAmount={6}
          visibleCards={Math.min(4, list.length)}
          delay={5200}
          onChange={onChange}
          onCardClick={(i) => {
            if (i === front.current) nav(`/systems/${list[i].slug}`);
          }}
        />
      </div>
      <div className="hs-cap">
        <div className="hs-info">
          <span className="eyebrow">
            {pad(cur + 1)} / {pad(list.length)}
          </span>
          <div className="hs-name">
            <b>{p.shortName}</b>
            <StatusBadge status={p.status} />
          </div>
          <span className="hs-tag">{p.tagline}</span>
        </div>
        <div className="hs-ctrl">
          <button type="button" className="icon-btn" onClick={() => swap.current?.prev()} aria-label="Previous system">
            <ArrowLeft />
          </button>
          <button type="button" className="icon-btn" onClick={() => swap.current?.next()} aria-label="Next system">
            <ArrowRight />
          </button>
          <Link to={`/systems/${p.slug}`} className="btn sm">
            Open <ArrowRight />
          </Link>
        </div>
      </div>
    </div>
  );
}
