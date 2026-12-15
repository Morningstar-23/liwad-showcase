import type { Project, Screen } from '../types';

export type Slide =
  | { kind: 'cover'; accent: string; title: string }
  | { kind: 'title'; project: Project; index: number; total: number }
  | { kind: 'overview'; project: Project }
  | { kind: 'features'; project: Project; items: Project['features']; part: number; parts: number }
  | { kind: 'screen'; project: Project; screen: Screen; n: number; of: number }
  | { kind: 'metrics'; project: Project }
  | { kind: 'live'; project: Project }
  | { kind: 'stack'; project: Project }
  | { kind: 'end'; accent: string };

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
    case 'features':
      return `${s.project.shortName} · Capabilities${s.parts > 1 ? ` ${s.part}/${s.parts}` : ''}`;
    case 'screen':
      return `${s.project.shortName} · ${s.screen.title}`;
    case 'metrics':
      return `${s.project.shortName} · By the numbers`;
    case 'live':
      return `${s.project.shortName} · Live demo`;
    case 'stack':
      return `${s.project.shortName} · Stack & roadmap`;
  }
};

export const slideAccent = (s: Slide, fallback: string) =>
  s.kind === 'cover' || s.kind === 'end' ? s.accent : (s.project?.accent ?? fallback);

export const slideProject = (s: Slide) => (s.kind === 'cover' || s.kind === 'end' ? null : s.project);

function projectSlides(p: Project, index: number, total: number): Slide[] {
  const out: Slide[] = [{ kind: 'title', project: p, index, total }, { kind: 'overview', project: p }];
  // 6 features per slide
  const per = 6;
  const parts = Math.max(1, Math.ceil(p.features.length / per));
  for (let i = 0; i < parts; i++) {
    out.push({ kind: 'features', project: p, items: p.features.slice(i * per, (i + 1) * per), part: i + 1, parts });
  }
  p.screens.forEach((screen, i) => out.push({ kind: 'screen', project: p, screen, n: i + 1, of: p.screens.length }));
  if (p.metrics.length) out.push({ kind: 'metrics', project: p });
  if (p.live?.length) out.push({ kind: 'live', project: p });
  out.push({ kind: 'stack', project: p });
  return out;
}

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
