import type { Project, Status } from '../types';

/**
 * Every file in ./projects/*.ts is auto-registered.
 * To add a system: drop a new file there (or run `npm run new-project my-slug`).
 */
const modules = import.meta.glob<{ default: Project }>('./projects/*.ts', { eager: true });

export const projects: Project[] = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.order - b.order);

export const getProject = (slug?: string) => projects.find((p) => p.slug === slug);

export const statusMeta: Record<Status, { label: string; hint: string }> = {
  live: { label: 'Live', hint: 'In production use' },
  testing: { label: 'In testing', hint: 'Pilot rollout, being tested by users' },
  development: { label: 'In development', hint: 'Being built' },
  planned: { label: 'Planned', hint: 'On the roadmap' },
  maintenance: { label: 'Maintenance', hint: 'Stable, receiving fixes only' },
  archived: { label: 'Archived', hint: 'No longer active' },
};

export const statusOrder: Status[] = ['live', 'testing', 'development', 'planned', 'maintenance', 'archived'];