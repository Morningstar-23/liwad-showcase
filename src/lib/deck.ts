import type { Project, Screen, SystemUser } from '../types';
import { isShown } from './sections';
import { hasExplorer, highlightsOf } from './gallery';
import { hasPlans, roadmapIdeas, roadmapLanes, roadmapParts, roadmapShipped, sliceLanes, type Lane } from './roadmap';

export type Slide =
  | { kind: 'cover'; accent: string; title: string }
  | { kind: 'title'; project: Project; index: number; total: number }
  | { kind: 'overview'; project: Project }
  | { kind: 'users'; project: Project; items: SystemUser[]; part: number; parts: number }
  | { kind: 'features'; project: Project; items: Project['features']; part: number; parts: number }
  | { kind: 'screen'; project: Project; screen: Screen; n: number; of: number }
  | { kind: 'gallery'; project: Project }
  | { kind: 'metrics'; project: Project }
  | { kind: 'live'; project: Project }
  | { kind: 'stack'; project: Project }
  | { kind: 'roadmap'; project: Project; lanes: Lane[]; ideas: Project['roadmap']; part: number; parts: number }
  | { kind: 'end'; accent: string };

/** users per slide */
export const USERS_PER_SLIDE = 6;
/** roadmap items shown per lane on one slide; longer lanes continue on the next slide */
export const ROADMAP_PER_LANE = 4;

export const slideTitle = (s: Slide): string => {
  switch (s.kind) {
    case 'cover':
      return 'Cover';
    case 'end':
      return 'Questions';
    case 'title':
      return s.project.name;
    case 'overview':
      return `${s.project.shortName} · Overview`;
    case 'users':
      return `${s.project.shortName} · Who uses it${s.parts > 1 ? ` ${s.part}/${s.parts}` : ''}`;
    case 'features':
      return `${s.project.shortName} · Capabilities${s.parts > 1 ? ` ${s.part}/${s.parts}` : ''}`;
    case 'screen':
      return `${s.project.shortName} · ${s.screen.title}`;
    case 'gallery':
      return `${s.project.shortName} · All screens`;
    case 'metrics':
      return `${s.project.shortName} · By the numbers`;
    case 'live':
      return `${s.project.shortName} · Live demo`;
    case 'stack':
      return `${s.project.shortName} · Stack`;
    case 'roadmap':
      return `${s.project.shortName} · Roadmap${s.parts > 1 ? ` ${s.part}/${s.parts}` : ''}`;
  }
};

export const slideAccent = (s: Slide, fallback: string) =>
  s.kind === 'cover' || s.kind === 'end' ? s.accent : (s.project?.accent ?? fallback);

export const slideProject = (s: Slide) => (s.kind === 'cover' || s.kind === 'end' ? null : s.project);

function projectSlides(p: Project, index: number, total: number): Slide[] {
  const out: Slide[] = [{ kind: 'title', project: p, index, total }];
  if (isShown(p, 'overview')) out.push({ kind: 'overview', project: p });

  // who uses it: 6 per slide, skipped when nothing has been filled in yet
  const users = p.users ?? [];
  if (isShown(p, 'users')) {
    const parts = Math.ceil(users.length / USERS_PER_SLIDE);
    for (let i = 0; i < parts; i++) {
      out.push({
        kind: 'users',
        project: p,
        items: users.slice(i * USERS_PER_SLIDE, (i + 1) * USERS_PER_SLIDE),
        part: i + 1,
        parts,
      });
    }
  }

  // 6 features per slide
  const per = 6;
  if (isShown(p, 'features')) {
    const parts = Math.max(1, Math.ceil(p.features.length / per));
    for (let i = 0; i < parts; i++) {
      out.push({ kind: 'features', project: p, items: p.features.slice(i * per, (i + 1) * per), part: i + 1, parts });
    }
  }
  // screens: the highlights get a slide each (max 5); everything else lives on one browsable gallery slide
  if (isShown(p, 'screens')) {
    highlightsOf(p).forEach(({ screen, index }) =>
      out.push({ kind: 'screen', project: p, screen, n: index + 1, of: p.screens.length }),
    );
    if (hasExplorer(p)) out.push({ kind: 'gallery', project: p });
  }
  if (isShown(p, 'metrics')) out.push({ kind: 'metrics', project: p });
  if (isShown(p, 'live')) out.push({ kind: 'live', project: p });
  if (isShown(p, 'stack')) out.push({ kind: 'stack', project: p });

  // roadmap: Now / Next / Later lanes, continuing on extra slides when a lane grows past ROADMAP_PER_LANE
  if (isShown(p, 'roadmap') && (hasPlans(p.roadmap) || roadmapIdeas(p.roadmap).length)) {
    const lanes = roadmapLanes(p.roadmap, false);
    const rParts = roadmapParts(lanes, ROADMAP_PER_LANE);
    const ideas = roadmapIdeas(p.roadmap);
    for (let i = 1; i <= rParts; i++) {
      out.push({
        kind: 'roadmap',
        project: p,
        lanes: sliceLanes(lanes, i, ROADMAP_PER_LANE),
        ideas: i === rParts ? ideas : [],
        part: i,
        parts: rParts,
      });
    }
  }
  return out;
}

/** shipped items, used by the stack slide */
export const shippedOf = (p: Project) => (isShown(p, 'roadmap') ? roadmapShipped(p.roadmap) : []);

export function buildDeck(list: Project[], single: boolean): Slide[] {
  if (single && list.length === 1) {
    return [...projectSlides(list[0], 0, 1), { kind: 'end', accent: list[0].accent }];
  }
  const accent = '#38bdf8';
  return [
    { kind: 'cover', accent, title: 'cover' },
    ...list.flatMap((p, i) => projectSlides(p, i, list.length)),
    { kind: 'end', accent },
  ];
}