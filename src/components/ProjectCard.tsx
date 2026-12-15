import { Link } from 'react-router-dom';
import type { Project } from '../types';
import { pad } from '../lib/format';
import StatusBadge from './StatusBadge';
import { Shot } from './Shot';
import { ArrowRight } from './Icons';

export default function ProjectCard({ project, index }: { project: Project; index: number }) {
  const onMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 7}deg) translateZ(0)`;
  };
  const onLeave = (e: React.PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.transform = '';
    e.currentTarget.style.transition = 'transform .6s cubic-bezier(.22,1,.36,1), border-color .4s';
    setTimeout(() => e.currentTarget && (e.currentTarget.style.transition = ''), 600);
  };

  return (
    <Link
      to={`/systems/${project.slug}`}
      className="pcard"
      data-reveal
      style={{ ['--c' as string]: project.accent }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      <div className="pcard-media">
        <StatusBadge status={project.status} />
        <span className="pcard-num">{pad(index + 1)}</span>
        <Shot src={project.screens[0]?.src} alt={project.name} />
      </div>
      <div className="pcard-body">
        <span className="eyebrow" style={{ ['--accent' as string]: project.accent }}>
          {project.category}
        </span>
        <h3>{project.name}</h3>
        <p>{project.tagline}</p>
        <div className="pcard-foot">
          <span>{project.features.length} modules</span>
          <span className="go">
            Explore <ArrowRight width={14} height={14} />
          </span>
        </div>
      </div>
    </Link>
  );
}
