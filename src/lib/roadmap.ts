import type { RoadmapItem } from '../types';

export type LaneKey = 'done' | 'now' | 'next' | 'later';

export interface Lane {
  key: LaneKey;
  label: string;
  blurb: string;
  items: RoadmapItem[];
  /** every item in this lane, even when `items` is a slice for one slide */
  total: number;
}

const LANE_DEFS = [
  { key: 'done', state: 'done', label: 'Shipped', blurb: 'Live and in use' },
  { key: 'now', state: 'doing', label: 'Now', blurb: 'Being built right now' },
  { key: 'next', state: 'next', label: 'Next', blurb: 'Committed, up next' },
  { key: 'later', state: 'later', label: 'Later', blurb: 'Planned, no date yet' },
] as const;

/** Splits a roadmap into its lanes, keeping the order you set in /admin. */
export const roadmapLanes = (roadmap: RoadmapItem[] = [], withShipped = true): Lane[] =>
  LANE_DEFS.filter((d) => withShipped || d.key !== 'done')
    .map((d) => {
      const items = roadmap.filter((r) => r.state === d.state);
      return { key: d.key, label: d.label, blurb: d.blurb, items, total: items.length };
    })
    .filter((l) => l.total > 0); // a lane with nothing in it simply isn't shown

export const roadmapIdeas = (roadmap: RoadmapItem[] = []) => roadmap.filter((r) => r.state === 'idea');

export const roadmapShipped = (roadmap: RoadmapItem[] = []) => roadmap.filter((r) => r.state === 'done');

/** true when there is anything beyond "already shipped" worth a roadmap slide */
export const hasPlans = (roadmap: RoadmapItem[] = []) => roadmap.some((r) => r.state !== 'done');

export const roadmapCounts = (roadmap: RoadmapItem[] = []) => ({
  shipped: roadmap.filter((r) => r.state === 'done').length,
  doing: roadmap.filter((r) => r.state === 'doing').length,
  next: roadmap.filter((r) => r.state === 'next').length,
  later: roadmap.filter((r) => r.state === 'later').length,
  ideas: roadmap.filter((r) => r.state === 'idea').length,
});

/** How many slides a set of lanes needs when each lane shows `per` items per slide. */
export const roadmapParts = (lanes: Lane[], per: number) =>
  Math.max(1, ...lanes.map((l) => Math.ceil(l.items.length / per)));

/** The slice of every lane shown on slide `part` (1-based). */
export const sliceLanes = (lanes: Lane[], part: number, per: number): Lane[] =>
  lanes.map((l) => ({ ...l, items: l.items.slice((part - 1) * per, part * per) })).filter((l) => l.items.length > 0);