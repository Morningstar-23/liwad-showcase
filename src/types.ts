export type Status = 'live' | 'testing' | 'development' | 'planned' | 'maintenance' | 'archived';

export interface Feature {
  title: string;
  description: string;
}

export interface Metric {
  label: string;
  /** number => animated counter, string => shown as-is */
  value: number | string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}

export interface Screen {
  /** path under /public or full Supabase Storage URL */
  src: string;
  title: string;
  caption?: string;
  /** group label used by the gallery filter, e.g. "Dashboard", "Reports" (optional, older rows don't have it) */
  tag?: string;
  /** true => shown in the pinned scroll highlights (max 5 per system; optional) */
  featured?: boolean;
}

export interface LiveLink {
  label: string;
  url: string;
  /** true when the site only works on the office LAN (http / private IP) */
  internal?: boolean;
  note?: string;
}

/**
 * Where an item sits on the roadmap:
 *  done  = shipped
 *  doing = in progress (shown as "Now")
 *  next  = committed, up next
 *  later = planned, no date yet
 *  idea  = possible future update (shown in the endless ideas strip)
 * Older data only used done | doing | next and keeps working unchanged.
 */
export type RoadmapState = 'done' | 'doing' | 'next' | 'later' | 'idea';

export interface RoadmapItem {
  label: string;
  state: RoadmapState;
  /** one line of context, e.g. why it matters */
  note?: string;
  /** rough target, free text, e.g. "Q1 2027" */
  eta?: string;
}

/** How a group relates to the system. */
export type UserAccess = 'operates' | 'approves' | 'views';

export interface SystemUser {
  /** department, section or role, e.g. "Property Section" */
  name: string;
  /** what they use the system for */
  role?: string;
  access?: UserAccess;
}

/** Parts of a system that can be switched off for a presentation. */
export type SectionKey = 'overview' | 'users' | 'features' | 'screens' | 'metrics' | 'live' | 'stack' | 'roadmap';

export interface Project {
  slug: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  category: string;
  status: Status;
  /** hex accent used for UI + 3D background when this project is on screen */
  accent: string;
  /** sort order in lists and decks (lower first) */
  order: number;
  owner: string;
  problem: string;
  solution: string;
  /** who uses the system day to day (optional, older rows don't have it) */
  users?: SystemUser[];
  /** sections switched off on purpose; anything with no content is hidden automatically */
  hiddenSections?: SectionKey[];
  features: Feature[];
  metrics: Metric[];
  screens: Screen[];
  live?: LiveLink[];
  tech: string[];
  roadmap?: RoadmapItem[];
  /** slugs of related systems */
  connects?: string[];
}

export interface SiteConfig {
  org: string;
  orgShort: string;
  title: string;
  headline: string[];
  subtitle: string;
  presenter: string;
  presenterRole: string;
}