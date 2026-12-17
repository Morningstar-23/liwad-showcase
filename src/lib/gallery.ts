import type { Project, Screen } from '../types';

/** how many screens the pinned scroll (and the deck's one-per-slide run) shows */
export const MAX_HIGHLIGHTS = 5;

export interface IndexedScreen {
  screen: Screen;
  /** position in project.screens, so labels and live links stay true */
  index: number;
}

export const indexedScreens = (p: Project): IndexedScreen[] => p.screens.map((screen, index) => ({ screen, index }));

/** Screens for the pinned scroll: the ones flagged `featured` (max 5), otherwise the first 5. */
export function highlightsOf(p: Project): IndexedScreen[] {
  const all = indexedScreens(p);
  const flagged = all.filter((x) => x.screen.featured);
  return (flagged.length ? flagged : all).slice(0, MAX_HIGHLIGHTS);
}

/** Distinct tags in the order they first appear. */
export function tagsOf(p: Project): string[] {
  const seen = new Set<string>();
  p.screens.forEach((s) => {
    const t = s.tag?.trim();
    if (t) seen.add(t);
  });
  return [...seen];
}

/** The full gallery shows up when there is more to see than the highlights, or when screens are grouped by tag. */
export const hasExplorer = (p: Project) =>
  p.screens.length > highlightsOf(p).length || (p.screens.length > 1 && tagsOf(p).length > 1);
