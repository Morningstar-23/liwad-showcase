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
}

export interface LiveLink {
  label: string;
  url: string;
  /** true when the site only works on the office LAN (http / private IP) */
  internal?: boolean;
  note?: string;
}

export interface RoadmapItem {
  label: string;
  state: 'done' | 'doing' | 'next';
}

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