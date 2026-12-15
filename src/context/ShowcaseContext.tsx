import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Project, SiteConfig } from '../types';
import { projects as localProjects } from '../data';
import { site as localSite } from '../data/site';
import { supabase } from '../lib/supabase';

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

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    try {
      const [{ data: projRows, error: projErr }, { data: siteRow, error: siteErr }] = await Promise.all([
        supabase.from('projects').select('data').order('sort_order', { ascending: true }),
        supabase.from('site_settings').select('data').eq('id', 'main').maybeSingle(),
      ]);

      if (!projErr && projRows && projRows.length > 0) {
        const list = projRows
          .map((r) => r.data as Project)
          .sort((a, b) => a.order - b.order);
        setProjects(list);
        setFromSupabase(true);
      } else {
        setProjects(localProjects);
        setFromSupabase(false);
      }

      if (!siteErr && siteRow?.data) {
        setSite(siteRow.data as SiteConfig);
      } else {
        setSite(localSite);
      }
    } catch {
      setProjects(localProjects);
      setSite(localSite);
      setFromSupabase(false);
    } finally {
      setLoading(false);
    }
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