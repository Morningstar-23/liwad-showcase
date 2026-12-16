import type { PointerEvent } from 'react';
import type { SystemUser, UserAccess } from '../types';

export const accessMeta: Record<UserAccess, { label: string; hint: string }> = {
  operates: { label: 'Operates', hint: 'Enters and manages data day to day' },
  approves: { label: 'Approves', hint: 'Reviews and signs off' },
  views: { label: 'Views', hint: 'Reads reports and status' },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/** Cards for the departments or roles that use a system. `slide` switches to the deck layout and tags cards for the slide stagger. */
export default function AudienceGrid({ users, slide = false }: { users: SystemUser[]; slide?: boolean }) {
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('.aud-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <div className={slide ? 'slide-users' : 'aud-grid'} onPointerMove={onMove}>
      {users.map((u, k) => {
        const a = u.access ? accessMeta[u.access] : undefined;
        return (
          <article className={`aud-card ${u.access ?? ''}`} key={`${u.name}-${k}`} {...(slide ? { 'data-s': '' } : {})}>
            <div className="aud-top">
              <span className="aud-mark" aria-hidden="true">
                {initials(u.name) || '·'}
              </span>
              {a && (
                <span className="aud-access" title={a.hint}>
                  <i /> {a.label}
                </span>
              )}
            </div>
            <div>
              <h4>{u.name}</h4>
              {u.role && <p>{u.role}</p>}
            </div>
          </article>
        );
      })}
    </div>
  );
}