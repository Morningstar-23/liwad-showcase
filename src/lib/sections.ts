import type { Project, SectionKey } from '../types';

export const SECTIONS: { key: SectionKey; label: string; empty: string }[] = [
  { key: 'overview', label: 'Overview', empty: 'no problem or solution text' },
  { key: 'users', label: 'Users', empty: 'no user groups' },
  { key: 'features', label: 'Capabilities', empty: 'no features' },
  { key: 'screens', label: 'Screens', empty: 'no screenshots' },
  { key: 'metrics', label: 'Metrics', empty: 'no metrics' },
  { key: 'live', label: 'Live demo', empty: 'no live links' },
  { key: 'stack', label: 'Stack', empty: 'no tech tags' },
  { key: 'roadmap', label: 'Roadmap', empty: 'no milestones' },
];

/** true when the section has something to show */
export function sectionHasContent(p: Project, key: SectionKey): boolean {
  switch (key) {
    case 'overview':
      return Boolean(p.problem?.trim() || p.solution?.trim());
    case 'users':
      return (p.users ?? []).length > 0;
    case 'features':
      return p.features.length > 0;
    case 'screens':
      return p.screens.length > 0;
    case 'metrics':
      return p.metrics.length > 0;
    case 'live':
      return (p.live ?? []).length > 0;
    case 'stack':
      return p.tech.length > 0 || (p.connects ?? []).length > 0 || (p.roadmap ?? []).some((r) => r.state === 'done');
    case 'roadmap':
      return (p.roadmap ?? []).length > 0;
  }
}

/** shown = has content AND not switched off */
export const isShown = (p: Project, key: SectionKey): boolean =>
  !(p.hiddenSections ?? []).includes(key) && sectionHasContent(p, key);