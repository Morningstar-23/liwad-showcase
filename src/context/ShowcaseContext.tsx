import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Project, SiteConfig } from '../types';
import { projects as localProjects } from '../data';
import { site as localSite } from '../data/site';
import { supabase } from '../lib/supabase';
import { fetchLiveMetrics } from '../lib/liveMetrics';

interface ShowcaseContextValue {
  projects: Project[];
  site: SiteConfig;
  loading: boolean;
  fromSupabase: boolean;
  refresh: () => Promise<void>;
  getProject: (slug?: string) => Project | undefined;
}

const ShowcaseContext = createContext<ShowcaseContextValue | null>(null);

export function ShowcaseProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>(localProjects);
  const [site, setSite] = useState<SiteConfig>(localSite);
  const [loading, setLoading] = useState<boolean>(Boolean(supabase));
  const [fromSupabase, setFromSupabase] = useState(false);
  const reqIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    let baseList = localProjects;

    if (supabase) {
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
          setFromSupabase(true);
        } else {
          baseList = localProjects;
          setFromSupabase(false);
        }

        if (!siteErr && siteRow?.data) {
          setSite(siteRow.data as SiteConfig);
        } else {
          setSite(localSite);
        }
      } catch {
        baseList = localProjects;
        setSite(localSite);
        setFromSupabase(false);
      }
    }

    setProjects(baseList);
    setLoading(false);

    // Fetch live KPIs in the background without blocking initial page load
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
    <ShowcaseContext.Provider value={{ projects, site, loading, fromSupabase, refresh, getProject }}>
      {children}
    </ShowcaseContext.Provider>
  );
}

export function useShowcase() {
  const ctx = useContext(ShowcaseContext);
  if (!ctx) throw new Error('useShowcase must be used inside ShowcaseProvider');
  return ctx;
} 