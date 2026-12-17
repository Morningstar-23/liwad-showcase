import type { Project, SiteConfig } from '../types';

const TOKEN_KEY = 'liwad_showcase_token';

export const API_BASE =
  (import.meta.env.VITE_SHOWCASE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  (import.meta.env.DEV
    ? 'http://showcase.limaywaterdistrict.gov.ph/api'
    : `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/api`);

export interface ShowcaseUser {
  id: number;
  email: string;
  role: string;
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setAuthToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* ignore storage failures */
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 8000): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      if (res.status === 401) clearAuthToken();
      const msg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function apiFetchPublicData(): Promise<{
  ok: boolean;
  projects: Project[];
  site: SiteConfig | null;
}> {
  try {
    const [pRes, sRes] = await Promise.all([
      request<{ projects?: Project[] }>('/projects', {}, 5000),
      request<{ site?: SiteConfig | null }>('/site-settings', {}, 5000),
    ]);
    return {
      ok: true,
      projects: Array.isArray(pRes.projects) ? pRes.projects : [],
      site: sRes.site ?? null,
    };
  } catch {
    return { ok: false, projects: [], site: null };
  }
}

export async function apiAuthStatus(): Promise<{ needsSetup: boolean }> {
  return request<{ needsSetup: boolean }>('/auth/status');
}

export async function apiGetMe(): Promise<ShowcaseUser | null> {
  if (!getAuthToken()) return null;
  try {
    const res = await request<{ user: ShowcaseUser }>('/auth/me');
    return res.user;
  } catch {
    clearAuthToken();
    return null;
  }
}

export async function apiSetupAdmin(email: string, password: string): Promise<ShowcaseUser> {
  const res = await request<{ token: string; user: ShowcaseUser }>('/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function apiLogin(email: string, password: string): Promise<ShowcaseUser> {
  const res = await request<{ token: string; user: ShowcaseUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function apiSaveProject(project: Project): Promise<void> {
  await request('/projects', {
    method: 'POST',
    body: JSON.stringify({
      slug: project.slug,
      sort_order: Number(project.order) || 1,
      status: project.status,
      data: project,
    }),
  });
}

export async function apiDeleteProject(slug: string): Promise<void> {
  await request(`/projects/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

export async function apiSaveSite(site: SiteConfig): Promise<void> {
  await request('/site-settings', {
    method: 'PUT',
    body: JSON.stringify({ data: site }),
  });
}

export async function apiSeedData(projects: Project[], site?: SiteConfig): Promise<void> {
  await request('/projects/seed', {
    method: 'POST',
    body: JSON.stringify({ projects, site }),
  });
}

export async function apiUploadScreen(file: File, slug: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('slug', slug);
  const res = await request<{ path: string }>('/upload', {
    method: 'POST',
    body: form,
  }, 30000);
  return res.path;
}