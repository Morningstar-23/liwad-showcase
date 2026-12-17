import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Project, SiteConfig } from '../types';
import { projects as localProjects } from '../data';
import { site as localSite } from '../data/site';
import { supabase } from '../lib/supabase';
import { apiFetchPublicData } from '../lib/showcaseApi';
import { fetchLiveMetrics } from '../lib/liveMetrics';

export type DataSource = 'postgres' | 'supabase' | 'local';

interface ShowcaseContextValue {
  projects: Project[];
  site: SiteConfig;
  loading: boolean;
  dataSource: DataSource;
  fromDatabase: boolean;
  refresh: () => Promise<void>;
  getProject: (slug?: string) => Project | undefined;
}

const ShowcaseContext = createContext<ShowcaseContextValue | null>(null);

export function ShowcaseProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>(localProjects);
  const [site, setSite] = useState<SiteConfig>(localSite);
  const [loading, setLoading] = useState<boolean>(true);
  const [dataSource, setDataSource] = useState<DataSource>('local');
  const reqIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    let baseList = localProjects;
    let nextSite = localSite;
    let source: DataSource = 'local';

    // 1. Try LIWAD PostgreSQL API first
    const pg = await apiFetchPublicData();
    if (reqId !== reqIdRef.current) return;

    if (pg.ok && pg.projects.length > 0) {
      baseList = [...pg.projects].sort((a, b) => a.order - b.order);
      if (pg.site) nextSite = pg.site;
      source = 'postgres';
    } else if (supabase) {
      // 2. Fallback to Supabase while migrating
      try {
        const [{ data: projRows, error: projErr }, { data: siteRow, error: siteErr }] = await Promise.all([
          supabase.from('projects').select('data').order('sort_order', { ascending: true }),
          supabase.from('site_settings').select('data').eq('id', 'main').maybeSingle(),
        ]);

        if (reqId !== reqIdRef.current) return;

        if (!projErr && projRows && projRows.length > 0) {
          baseList = projRows
            .map((r) => r.data as Project)
            .sort((a, b) => a.order - b.order);
          source = 'supabase';
        }

        if (!siteErr && siteRow?.data) {
          nextSite = siteRow.data as SiteConfig;
        }
      } catch {
        /* keep local fallback */
      }
    }

    setProjects(baseList);
    setSite(nextSite);
    setDataSource(source);
    setLoading(false);

    // 3. Merge live dashboard KPIs in the background
    const liveMap = await fetchLiveMetrics(baseList);
    if (reqId !== reqIdRef.current || Object.keys(liveMap).length === 0) return;

    setProjects(
      baseList.map((p) => (liveMap[p.slug] ? { ...p, metrics: liveMap[p.slug]! } : p)),
    );
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const getProject = useCallback(
    (slug?: string) => projects.find((p) => p.slug === slug),
    [projects],
  );

  return (
    <ShowcaseContext.Provider
      value={{
        projects,
        site,
        loading,
        dataSource,
        fromDatabase: dataSource === 'postgres',
        refresh,
        getProject,
      }}
    >
      {children}
    </ShowcaseContext.Provider>
  );
}

export function useShowcase() {
  const ctx = useContext(ShowcaseContext);
  if (!ctx) throw new Error('useShowcase must be used inside ShowcaseProvider');
  return ctx;
}