import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import type { Feature, LiveLink, Metric, Project, RoadmapItem, Screen, SectionKey, SiteConfig, Status, SystemUser, UserAccess } from '../types';
import { SECTIONS, sectionHasContent } from '../lib/sections';
import { MAX_HIGHLIGHTS, tagsOf } from '../lib/gallery';
import { statusMeta, statusOrder, projects as localProjects } from '../data';
import { site as localSite } from '../data/site';
import {
  apiAuthStatus,
  apiDeleteProject,
  apiGetMe,
  apiLogin,
  apiSaveProject,
  apiSaveSite,
  apiSeedData,
  apiSetupAdmin,
  apiUploadScreen,
  clearAuthToken,
  type ShowcaseUser,
} from '../lib/showcaseApi';
import { assetUrl } from '../lib/format';
import { useShowcase } from '../context/ShowcaseContext';
import { sceneState } from '../lib/scene';
import { getLenis } from '../lib/smooth';
import { gsap } from '../lib/gsap';
import { Logo } from '../components/Icons';
import PillTrack from '../components/PillTrack';
import { enter, leave, rowIn, rowOut, rowsSwap } from '../lib/motion';

/* ------------------------------------------------------------------ */
/* constants & helpers                                                 */
/* ------------------------------------------------------------------ */

interface SegOption<T extends string> {
  value: T;
  label: string;
  dot?: string;
}

const statusColors: Record<Status, string> = {
  live: '#34d399',
  testing: '#22d3ee',
  development: '#fbbf24',
  planned: '#a78bfa',
  maintenance: '#60a5fa',
  archived: '#64748b',
};

const statusOptions: SegOption<Status>[] = statusOrder.map((s) => ({
  value: s,
  label: statusMeta[s].label,
  dot: statusColors[s],
}));

const roadmapOptions: SegOption<RoadmapItem['state']>[] = [
  { value: 'done', label: 'Shipped', dot: '#34d399' },
  { value: 'doing', label: 'Now', dot: '#fbbf24' },
  { value: 'next', label: 'Next', dot: '#38bdf8' },
  { value: 'later', label: 'Later', dot: '#8f99ad' },
  { value: 'idea', label: 'Idea', dot: '#a78bfa' },
];

const accessOptions: SegOption<UserAccess>[] = [
  { value: 'operates', label: 'Operates' },
  { value: 'approves', label: 'Approves' },
  { value: 'views', label: 'Views' },
];

const ACCENT_SWATCHES = ['#38bdf8', '#34d399', '#fbbf24', '#a78bfa', '#f472b6', '#fb923c', '#60a5fa', '#2dd4bf'];

const TAGLINE_MAX = 80;
const FOLD_KEY = 'liwad-admin-folds';
const LAN_URL = /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i;
const MAX_SCREEN_WIDTH = 1920;
const WEBP_QUALITY = 0.86;

const emptyProject = (nextOrder: number): Project => ({
  slug: `system-${nextOrder}`,
  name: 'New System',
  shortName: 'NEW',
  tagline: 'One-line pitch.',
  description: 'Short description of the system.',
  category: 'Operations',
  status: 'development',
  accent: '#38bdf8',
  order: nextOrder,
  owner: 'IT / Systems',
  problem: '',
  solution: '',
  users: [],
  hiddenSections: [],
  features: [],
  metrics: [],
  screens: [],
  live: [],
  tech: ['React', 'TypeScript'],
  roadmap: [{ label: 'Initial build', state: 'doing' }],
  connects: [],
});

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

async function toWebP(file: File): Promise<File> {
  if (file.type === 'image/svg+xml') return file;

  const bmp = await createImageBitmap(file);
  try {
    const needsResize = bmp.width > MAX_SCREEN_WIDTH;
    if (file.type === 'image/webp' && !needsResize) return file;

    const scale = needsResize ? MAX_SCREEN_WIDTH / bmp.width : 1;
    const width = Math.round(bmp.width * scale);
    const height = Math.round(bmp.height * scale);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(bmp, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY));
    if (!blob) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'screen';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  } finally {
    bmp.close();
  }
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');

const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

const parseValue = (raw: string): number | string => {
  const n = Number(raw);
  return raw.trim() !== '' && !Number.isNaN(n) ? n : raw;
};

const formatMetric = (m: Metric) => {
  const d = m.decimals ?? 0;
  const v =
    typeof m.value === 'number'
      ? m.value.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
      : m.value;
  return `${m.prefix ?? ''}${v}${m.suffix ?? ''}`;
};

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const next = [...arr];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

type RowScope = 'screens' | 'links' | 'metrics' | 'features' | 'roadmap' | 'users';

const rowsOf = (scope: RowScope) =>
  Array.from(document.querySelectorAll<HTMLElement>(`#secbody-${scope} [data-row="${scope}"]`));

const pendingMove: { current: { scope: RowScope; from: number; to: number; ta: number; tb: number } | null } = { current: null };
let removing = false;

function listOps<T extends object>(items: T[], commit: (next: T[]) => void, scope: RowScope, onMove: () => void) {
  return {
    update: (i: number, p: Partial<T>) => commit(items.map((x, k) => (k === i ? { ...x, ...p } : x))),
    remove: (i: number) => {
      if (removing) return;
      removing = true;
      rowOut(rowsOf(scope)[i], () => {
        removing = false;
        commit(items.filter((_, k) => k !== i));
      });
    },
    move: (i: number, dir: -1 | 1) => {
      const to = i + dir;
      if (to < 0 || to >= items.length) return;
      const rows = rowsOf(scope);
      pendingMove.current = { scope, from: i, to, ta: rows[i]?.offsetTop ?? 0, tb: rows[to]?.offsetTop ?? 0 };
      commit(moveItem(items, i, to));
      onMove();
    },
  };
}

/* ------------------------------------------------------------------ */
/* tiny icons                                                          */
/* ------------------------------------------------------------------ */

const paths = {
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3',
  plus: 'M12 5v14M5 12h14',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  search: 'm21 21-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z',
  chevsUp: 'M17 11l-5-5-5 5M17 18l-5-5-5 5',
  chevsDown: 'M7 6l5 5 5-5M7 13l5 5 5-5',
};

const Ico = ({ name, size = 16 }: { name: keyof typeof paths; size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={paths[name]} />
  </svg>
);

/* ------------------------------------------------------------------ */
/* small building blocks                                               */
/* ------------------------------------------------------------------ */

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  variant = 'field',
}: {
  value: T;
  options: SegOption<T>[];
  onChange: (next: T) => void;
  label: string;
  variant?: 'field' | 'solid';
}) {
  return (
    <PillTrack className={`adm-seg ${variant}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.dot && <i className="adm-dot" style={{ background: o.dot }} />}
          {o.label}
        </button>
      ))}
    </PillTrack>
  );
}

function Field({
  label,
  meta,
  warn,
  hint,
  error,
  children,
}: {
  label: string;
  meta?: string;
  warn?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="adm-field">
      <span className="adm-label">
        {label}
        {meta && <em className={warn ? 'warn' : ''}>{meta}</em>}
      </span>
      {children}
      {error ? <small className="adm-err">{error}</small> : hint ? <small className="adm-hint">{hint}</small> : null}
    </label>
  );
}

function Section({
  id,
  title,
  count,
  hint,
  fixed,
  active,
  open = true,
  pulse = 0,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  hint?: string;
  fixed?: boolean;
  active?: boolean;
  open?: boolean;
  pulse?: number;
  onToggle?: () => void;
  children: ReactNode;
}) {
  const head = (
    <>
      <span className="adm-sec-title">{title}</span>
      {count !== undefined && <span className="adm-count">{count}</span>}
      {hint && <span className="adm-sec-hint">{hint}</span>}
    </>
  );
  const expanded = fixed || open;
  return (
    <section id={`sec-${id}`} data-sec={id} className={`adm-sec ${active ? 'active' : ''}`}>
      {pulse > 0 && <span key={pulse} className="adm-sec-flash" aria-hidden="true" />}
      {fixed ? (
        <div className="adm-sec-sum static">{head}</div>
      ) : (
        <button type="button" className="adm-sec-sum" aria-expanded={expanded} aria-controls={`secbody-${id}`} onClick={onToggle}>
          {head}
          <svg className="adm-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}
      <div id={`secbody-${id}`} className="adm-collap" data-open={expanded}>
        <div className="adm-collap-in">
          <div className="adm-sec-body">{children}</div>
        </div>
      </div>
    </section>
  );
}

function RowTools({
  index,
  count,
  label,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  label: string;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="adm-tools">
      <button
        type="button"
        className="adm-ico"
        title={`Move ${label} up`}
        aria-label={`Move ${label} up`}
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <Ico name="up" />
      </button>
      <button
        type="button"
        className="adm-ico"
        title={`Move ${label} down`}
        aria-label={`Move ${label} down`}
        disabled={index === count - 1}
        onClick={() => onMove(1)}
      >
        <Ico name="down" />
      </button>
      <button
        type="button"
        className="adm-ico danger"
        title={`Remove ${label}`}
        aria-label={`Remove ${label}`}
        onClick={onRemove}
      >
        <Ico name="trash" />
      </button>
    </div>
  );
}

const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="adm-add" onClick={onClick}>
    <Ico name="plus" size={14} />
    {label}
  </button>
);

const Empty = ({ children }: { children: ReactNode }) => <div className="adm-empty">{children}</div>;

function Thumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = assetUrl(src);
  useEffect(() => setFailed(false), [resolved]);
  if (!resolved || failed) return <div className="adm-thumb missing">No preview</div>;
  return <img src={resolved} alt={alt} className="adm-thumb" onError={() => setFailed(true)} />;
}

function DropZone({ uploading, onFiles }: { uploading: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));
    if (files.length) onFiles(files);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files);
  };

  return (
    <div
      className={`adm-drop ${over ? 'over' : ''} ${uploading ? 'busy' : ''}`}
      role="button"
      tabIndex={0}
      onClick={() => !uploading && input.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
          e.preventDefault();
          input.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
    >
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        disabled={uploading}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          take(e.target.files);
          e.target.value = '';
        }}
      />
      <Ico name="upload" size={20} />
      <div>
        <b>{uploading ? 'Compressing & uploading…' : 'Drop screenshots here, or click to browse'}</b>
        <small>PNG/JPG images auto-convert to WebP (max 1920px). Crop out the browser bar first.</small>
      </div>
    </div>
  );
}

function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (next: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState('');

  const add = (raw: string) => {
    const incoming = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const merged = [...value];
    incoming.forEach((t) => {
      if (!merged.includes(t)) merged.push(t);
    });
    if (merged.length !== value.length) onChange(merged);
    setText('');
  };

  return (
    <div className="adm-tags">
      {value.map((t) => (
        <span className="adm-tag" key={t}>
          {t}
          <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((v) => v !== t))}>
            ×
          </button>
        </span>
      ))}
      <input
        value={text}
        placeholder={value.length ? 'Add another…' : placeholder}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() && add(text)}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData('text');
          if (pasted.includes(',')) {
            e.preventDefault();
            add(text + pasted);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            if (text.trim()) add(text);
          } else if (e.key === 'Backspace' && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
      />
    </div>
  );
}

function ValueInput({ value, onChange }: { value: number | string; onChange: (v: number | string) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (parseValue(text) !== value) setText(String(value));
  }, [value, text]);
  return (
    <input
      value={text}
      inputMode="decimal"
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseValue(e.target.value));
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* page                                                                */
/* ------------------------------------------------------------------ */

export default function Admin() {
  const { projects, site, fromDatabase, refresh } = useShowcase();
  const [user, setUser] = useState<ShowcaseUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  // Allow login with either username or email
  const [identifier, setIdentifier] = useState('');
  const [setupUsername, setSetupUsername] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<'systems' | 'site'>('systems');
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState<Project>(() => emptyProject(1));
  const [baseline, setBaseline] = useState('');
  const [siteDraft, setSiteDraft] = useState<SiteConfig>(site);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err'; id: number } | null>(null);
  const [query, setQuery] = useState('');
  const [activeSec, setActiveSec] = useState('basics');
  const [engaged, setEngaged] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(FOLD_KEY) ?? '{}') as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  const [moveSeq, setMoveSeq] = useState(0);
  const [pulse, setPulse] = useState({ id: '', n: 0 });

  const toastTimer = useRef<number>(0);
  const pulseTimer = useRef<number>(0);
  const lockSpy = useRef(0);
  const systemForm = useRef<HTMLFormElement>(null);
  const siteForm = useRef<HTMLFormElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const toastEl = useRef<HTMLDivElement>(null);
  const seenRows = useRef<{ key: string; counts: Record<string, number> }>({ key: '', counts: {} });

  const patch = (p: Partial<Project>) => setDraft((d) => ({ ...d, ...p }));

  const dirty = useMemo(() => isNew || JSON.stringify(draft) !== baseline, [draft, baseline, isNew]);
  const siteDirty = useMemo(() => JSON.stringify(siteDraft) !== JSON.stringify(site), [siteDraft, site]);

  const connectOptions = useMemo(() => {
    const slugs = new Set<string>([
      ...projects.filter((p) => p.slug !== draft.slug).map((p) => p.slug),
      ...(draft.connects ?? []),
    ]);
    return [...slugs];
  }, [projects, draft.slug, draft.connects]);

  useEffect(() => {
    sceneState.accent = isHex(draft.accent) ? draft.accent : '#38bdf8';
    sceneState.intensity = 0.35;
  }, [draft.accent]);

  /* auth check against LIWAD PostgreSQL API */
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiAuthStatus().catch(() => ({ needsSetup: false })),
      apiGetMe(),
    ]).then(([status, me]) => {
      if (cancelled) return;
      setNeedsSetup(status.needsSetup);
      setUser(me);
      setAuthReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isNew && projects.length > 0) {
      const target = projects.find((p) => p.slug === selectedSlug) ?? projects[0];
      if (target.slug !== selectedSlug) setSelectedSlug(target.slug);
      setDraft(structuredClone(target));
      setBaseline(JSON.stringify(target));
    }
  }, [projects, selectedSlug, isNew]);

  useEffect(() => {
    setSiteDraft(structuredClone(site));
  }, [site]);

  useEffect(() => {
    if (!(dirty && !isNew) && !siteDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, isNew, siteDirty]);

  useEffect(() => {
    if (!user) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        (tab === 'systems' ? systemForm.current : siteForm.current)?.requestSubmit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, user]);

  useEffect(() => {
    if (tab !== 'systems' || !user) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-sec]'));
    if (!els.length) return;
    const bar = document.querySelector<HTMLElement>('.adm-bar');
    const stuck = bar ? parseFloat(getComputedStyle(bar).top) + bar.offsetHeight : 200;
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          const id = (e.target as HTMLElement).dataset.sec ?? '';
          if (e.isIntersecting) seen.add(id);
          else seen.delete(id);
        });
        if (performance.now() < lockSpy.current) return;
        const first = els.find((el) => seen.has(el.dataset.sec ?? ''));
        if (!first) return;
        setActiveSec(first.dataset.sec ?? 'basics');
        if (window.scrollY > 60) setEngaged(true);
      },
      { rootMargin: `-${Math.round(stuck + 20)}px 0px -60% 0px` },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [tab, user, isNew, selectedSlug]);

  useEffect(() => {
    try {
      localStorage.setItem(FOLD_KEY, JSON.stringify(collapsed));
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  /* Tab crossfade with no flicker: kills previous tweens instantly and enters cleanly */
  useLayoutEffect(() => {
    if (!stage.current || !user) return;
    gsap.killTweensOf(stage.current);
    gsap.fromTo(
      stage.current,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
  }, [tab, Boolean(user)]);

  useLayoutEffect(() => {
    const key = `${baseline}|${isNew}`;
    const lists: [RowScope, number][] = [
      ['screens', draft.screens.length],
      ['links', draft.live?.length ?? 0],
      ['metrics', draft.metrics.length],
      ['features', draft.features.length],
      ['roadmap', draft.roadmap?.length ?? 0],
      ['users', draft.users?.length ?? 0],
    ];
    const seen = seenRows.current;
    if (seen.key === key) {
      lists.forEach(([scope, n]) => {
        const prev = seen.counts[scope];
        if (prev !== undefined && n > prev) rowsOf(scope).slice(prev).forEach((row) => rowIn(row));
      });
    }
    seen.key = key;
    seen.counts = Object.fromEntries(lists);
    const m = pendingMove.current;
    if (m) {
      pendingMove.current = null;
      const rows = rowsOf(m.scope);
      rowsSwap(rows[m.to], rows[m.from], m.ta - m.tb, m.tb - m.ta);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.screens.length, draft.live?.length, draft.metrics.length, draft.features.length, draft.roadmap?.length, draft.users?.length, baseline, isNew, moveSeq, tab]);

  const dismissToast = (id: number) => {
    window.clearTimeout(toastTimer.current);
    leave(toastEl.current, () => setToast((t) => (t && t.id === id ? null : t)), { y: 14, duration: 0.22 });
  };

  const notify = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    window.clearTimeout(toastTimer.current);
    const id = Date.now();
    setToast({ msg, kind, id });
    toastTimer.current = window.setTimeout(() => dismissToast(id), kind === 'err' ? 7000 : 4000);
  };

  const jumpTo = (id: string) => {
    const el = document.getElementById(`sec-${id}`);
    if (!el) return;
    setCollapsed((c) => (c[id] ? { ...c, [id]: false } : c));
    setEngaged(true);
    setActiveSec(id);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bar = document.querySelector<HTMLElement>('.adm-bar');
    const stuck = bar ? parseFloat(getComputedStyle(bar).top) + bar.offsetHeight : 200;
    const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - stuck - 14);

    lockSpy.current = performance.now() + (reduced ? 150 : 1100);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 0.9, immediate: reduced });
    else window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });

    window.clearTimeout(pulseTimer.current);
    pulseTimer.current = window.setTimeout(() => setPulse((p) => ({ id, n: p.n + 1 })), reduced ? 0 : 600);
  };

  const okToLeave = () => !dirty || window.confirm('You have unsaved changes. Discard them?');

  const swapEditor = (change: () => void) => {
    leave(systemForm.current, () => {
      change();
      window.setTimeout(() => enter(systemForm.current, { y: 10 }), 70);
    });
  };

  /* Immediate state swap allows the pill to glide instantly without delay or flicker */
  const switchTab = (next: 'systems' | 'site') => {
    if (next === tab) return;
    setTab(next);
  };

  /* ---------------- handlers (PostgreSQL API) ---------------- */

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthMsg('');
    setSigningIn(true);
    try {
      const signedIn = needsSetup
        ? await apiSetupAdmin({
            username: setupUsername.trim() || undefined,
            email: setupEmail.trim() || undefined,
            password,
          })
        : await apiLogin(identifier.trim(), password);
      setNeedsSetup(false);
      setUser(signedIn);
      setPassword('');
    } catch (err) {
      setAuthMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleLogout = () => {
    clearAuthToken();
    setUser(null);
  };

  const handleSelect = (p: Project) => {
    if (!isNew && p.slug === selectedSlug) return;
    if (!okToLeave()) return;
    swapEditor(() => {
      setIsNew(false);
      setSelectedSlug(p.slug);
      setTab('systems');
    });
  };

  const handleCreateNew = () => {
    if (!okToLeave()) return;
    const nextOrder = (projects.reduce((m, p) => Math.max(m, p.order), 0) || 0) + 1;
    swapEditor(() => {
      setIsNew(true);
      setSelectedSlug('');
      setDraft(emptyProject(nextOrder));
      setTab('systems');
    });
  };

  const handleDiscard = () => {
    if (isNew) {
      if (!window.confirm('Discard this new system?')) return;
      swapEditor(() => {
        setIsNew(false);
        setSelectedSlug(projects[0]?.slug ?? '');
      });
      return;
    }
    setDraft(JSON.parse(baseline) as Project);
    notify('Changes discarded.');
  };

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    const cleanSlug = slugify(draft.slug);
    if (!cleanSlug) return notify('Slug is required.', 'err');
    if (!isHex(draft.accent)) return notify('Accent colour must be a 6-digit hex like #38bdf8.', 'err');
    if (isNew && projects.some((p) => p.slug === cleanSlug)) {
      return notify(`A system with the slug "${cleanSlug}" already exists. Pick a different slug.`, 'err');
    }

    setBusy(true);
    const payload: Project = { ...draft, slug: cleanSlug, users: (draft.users ?? []).filter((u) => u.name.trim()) };
    try {
      await apiSaveProject(payload);
      setIsNew(false);
      setSelectedSlug(payload.slug);
      setBaseline(JSON.stringify(payload));
      await refresh();
      notify(`Saved "${payload.shortName}" to PostgreSQL. The site is updated.`);
    } catch (err) {
      notify(`Save failed: ${err instanceof Error ? err.message : 'Unknown error'}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async () => {
    if (isNew) return;
    if (!window.confirm(`Delete "${draft.name}" from PostgreSQL? This can't be undone.`)) return;
    setBusy(true);
    try {
      await apiDeleteProject(draft.slug);
      setSelectedSlug('');
      await refresh();
      notify('System deleted.');
      window.setTimeout(() => enter(systemForm.current, { y: 10 }), 70);
    } catch (err) {
      notify(`Delete failed: ${err instanceof Error ? err.message : 'Unknown error'}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedLocal = async () => {
    if (!window.confirm('Import the local project files + site settings into PostgreSQL? Matching slugs will be updated.')) return;
    setBusy(true);
    try {
      await apiSeedData(localProjects, localSite);
      await refresh();
      notify('Imported local systems and site settings into PostgreSQL.');
    } catch (err) {
      notify(`Seed failed: ${err instanceof Error ? err.message : 'Unknown error'}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiSaveSite(siteDraft);
      await refresh();
      notify('Site branding saved.');
    } catch (err) {
      notify(`Save failed: ${err instanceof Error ? err.message : 'Unknown error'}`, 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadScreens = async (files: File[]) => {
    if (!files.length) return;
    const cleanSlug = slugify(draft.slug) || 'general';
    setUploading(true);

    const added: Screen[] = [];
    let failure = '';
    let rawBytes = 0;
    let outBytes = 0;

    for (let i = 0; i < files.length; i++) {
      const original = files[i];
      rawBytes += original.size;
      let file = original;
      try {
        file = await toWebP(original);
      } catch {
        file = original;
      }
      outBytes += file.size;

      try {
        const path = await apiUploadScreen(file, cleanSlug);
        added.push({ src: path, title: original.name.replace(/\.[^.]+$/, ''), caption: '' });
      } catch (err) {
        failure = err instanceof Error ? err.message : 'Upload failed';
      }
    }

    setUploading(false);
    if (added.length) setDraft((d) => ({ ...d, screens: [...d.screens, ...added] }));
    if (failure) notify(`Upload failed: ${failure}`, 'err');
    else {
      const stats = outBytes < rawBytes ? ` (${formatBytes(rawBytes)} → ${formatBytes(outBytes)})` : '';
      notify(
        `${added.length} screenshot${added.length > 1 ? 's' : ''} uploaded${stats}. Save the system to publish ${added.length > 1 ? 'them' : 'it'}.`,
      );
    }
  };

  /* ---------------- early states ---------------- */

  if (!authReady) {
    return (
      <div className="wrap adm-wrap">
        <p className="lead">Loading admin…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="wrap adm-wrap adm-narrow">
        <form className="panel adm-panel adm-form adm-login" onSubmit={handleAuthSubmit}>
          <div className="adm-login-brand">
            <Logo width={30} height={30} />
            <span className="eyebrow">{site.orgShort} showcase</span>
          </div>
          <h1 className="h2 adm-title">{needsSetup ? 'Create admin account' : 'Admin sign in'}</h1>
          <p className="adm-login-sub">
            {needsSetup
              ? 'First-time setup — create your administrator username & password.'
              : 'Sign in with your username or email.'}
          </p>

          {needsSetup ? (
            <>
              <Field label="Username">
                <input
                  type="text"
                  required
                  placeholder="e.g. admin"
                  autoComplete="username"
                  value={setupUsername}
                  onChange={(e) => setSetupUsername(e.target.value)}
                />
              </Field>
              <Field label="Email (optional)" hint="Used for recovery or reference">
                <input
                  type="text"
                  placeholder="admin@limaywaterdistrict.gov.ph"
                  autoComplete="email"
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                />
              </Field>
            </>
          ) : (
            <Field label="Username or Email">
              <input
                type="text"
                required
                placeholder="Username or email"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </Field>
          )}

          <Field label="Password" hint={needsSetup ? 'At least 8 characters.' : undefined}>
            <input
              type="password"
              required
              minLength={needsSetup ? 8 : undefined}
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>

          {authMsg && (
            <p className="adm-err" role="alert">
              {authMsg}
            </p>
          )}
          <button className="btn primary" type="submit" disabled={signingIn}>
            {signingIn ? (needsSetup ? 'Creating account…' : 'Signing in…') : needsSetup ? 'Create admin account' : 'Sign in'}
          </button>
        </form>
      </div>
    );
  }

  /* ---------------- derived render data ---------------- */

  const live = draft.live ?? [];
  const roadmap = draft.roadmap ?? [];
  const users = draft.users ?? [];
  const hiddenSecs = draft.hiddenSections ?? [];
  const toggleSection = (key: SectionKey) =>
    patch({ hiddenSections: hiddenSecs.includes(key) ? hiddenSecs.filter((k) => k !== key) : [...hiddenSecs, key] });
  const bump = () => setMoveSeq((n) => n + 1);
  const screens = listOps<Screen>(draft.screens, (next) => patch({ screens: next }), 'screens', bump);
  const links = listOps<LiveLink>(live, (next) => patch({ live: next }), 'links', bump);
  const metrics = listOps<Metric>(draft.metrics, (next) => patch({ metrics: next }), 'metrics', bump);
  const features = listOps<Feature>(draft.features, (next) => patch({ features: next }), 'features', bump);
  const people = listOps<SystemUser>(users, (next) => patch({ users: next }), 'users', bump);
  const steps = listOps<RoadmapItem>(roadmap, (next) => patch({ roadmap: next }), 'roadmap', bump);

  const accent = isHex(draft.accent) ? draft.accent : '#38bdf8';
  const q = query.trim().toLowerCase();
  const visible = projects.filter(
    (p) => !q || [p.name, p.shortName, p.slug, p.category].some((s) => s.toLowerCase().includes(q)),
  );

  const jump = [
    { id: 'basics', label: 'Basics' },
    { id: 'visibility', label: 'Visibility' },
    { id: 'story', label: 'Story' },
    { id: 'users', label: 'Users', count: users.length },
    { id: 'screens', label: 'Screens', count: draft.screens.length },
    { id: 'links', label: 'Live links', count: live.length },
    { id: 'metrics', label: 'Metrics', count: draft.metrics.length },
    { id: 'features', label: 'Features', count: draft.features.length },
    { id: 'roadmap', label: 'Roadmap', count: roadmap.length },
    { id: 'stack', label: 'Stack' },
  ];

  const openCount = jump.filter((j) => !collapsed[j.id]).length;
  const foldAll = (shut: boolean) => setCollapsed(Object.fromEntries(jump.map((j) => [j.id, shut])));
  const fold = (id: string) => ({
    open: !collapsed[id],
    onToggle: () => setCollapsed((c) => ({ ...c, [id]: !c[id] })),
  });

  const sp = (id: string) => ({
    active: engaged && activeSec === id,
    open: !collapsed[id],
    pulse: pulse.id === id ? pulse.n : 0,
    onToggle: () => setCollapsed((c) => ({ ...c, [id]: !c[id] })),
  });

  const guardNav = (e: { preventDefault: () => void }) => {
    if (dirty && !isNew && !window.confirm('You have unsaved changes. Leave without saving?')) e.preventDefault();
  };

  const connLabel = fromDatabase
    ? 'Connected to LIWAD PostgreSQL'
    : 'Local fallback — seed your data into PostgreSQL';

  /* ---------------- main view ---------------- */

  return (
    <div className="wrap adm-wrap">
      <header className="adm-head">
        <div>
          <div className="adm-eyebrow-row">
            <span className="eyebrow">CMS editor</span>
            <span className={`adm-conn ${fromDatabase ? 'on' : ''}`}>
              <i />
              {connLabel}
            </span>
          </div>
          <h1 className="h2 adm-title">Manage showcase</h1>
        </div>
        <div className="adm-head-r">
          <Segmented
            variant="solid"
            label="Editor section"
            value={tab}
            onChange={switchTab}
            options={[
              { value: 'systems', label: 'Systems' },
              { value: 'site', label: 'Site branding' },
            ]}
          />
          <button className={`btn sm ${fromDatabase ? '' : 'primary'}`} type="button" onClick={handleSeedLocal} disabled={busy}>
            Seed local data
          </button>
          <button className="btn sm" type="button" onClick={handleLogout}>
            Sign out ({user.username || user.email})
          </button>
        </div>
      </header>

      {toast && (
        <div key={toast.id} ref={toastEl} className={`adm-toast ${toast.kind}`} role={toast.kind === 'err' ? 'alert' : 'status'}>
          <span>{toast.msg}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => dismissToast(toast.id)}>
            ×
          </button>
        </div>
      )}

      <div ref={stage} className="adm-stage">
      {tab === 'site' ? (
        <form ref={siteForm} className="panel adm-panel adm-form adm-editor" onSubmit={handleSaveSite}>
          <div className="adm-bar">
            <div className="adm-bar-row">
              <div className="adm-bar-l">
                <span className="adm-bar-name">Site branding</span>
                <span className={`adm-state ${siteDirty ? 'dirty' : 'clean'}`}>
                  <i />
                  {siteDirty ? 'Unsaved changes' : 'All changes saved'}
                </span>
              </div>
              <div className="adm-bar-r">
                {siteDirty && (
                  <button type="button" className="btn sm" onClick={() => setSiteDraft(structuredClone(site))}>
                    Discard
                  </button>
                )}
                <button className="btn primary sm" type="submit" disabled={busy || !siteDirty}>
                  {busy ? 'Saving…' : 'Save branding'}
                  <span className="adm-kbd">Ctrl S</span>
                </button>
              </div>
            </div>
          </div>

          <div className="adm-body">
            <div>
              <span className="adm-cap">Home page preview</span>
              <div className="adm-preview" style={{ '--acc': 'var(--accent)' } as CSSProperties}>
                <div className="adm-preview-head">
                  <span className="adm-preview-short">{siteDraft.orgShort || 'ORG'}</span>
                  <span className="chip">{siteDraft.title || 'Showcase title'}</span>
                </div>
                <div className="adm-preview-name">
                  {siteDraft.headline[0] || 'Headline line 1'}{' '}
                  <span style={{ color: 'var(--accent)' }}>{siteDraft.headline[1] || 'Headline line 2'}</span>
                </div>
                <p className="adm-preview-tag">{siteDraft.subtitle || 'Subtitle'}</p>
                <div className="adm-preview-foot">
                  {siteDraft.presenter} · {siteDraft.presenterRole}
                </div>
              </div>
            </div>

            <Section id="site-identity" title="Organization" hint="Names used across the site" {...fold('site-identity')}>
            <div className="adm-row2">
              <Field label="Organization">
                <input value={siteDraft.org} onChange={(e) => setSiteDraft({ ...siteDraft, org: e.target.value })} />
              </Field>
              <Field label="Short name">
                <input value={siteDraft.orgShort} onChange={(e) => setSiteDraft({ ...siteDraft, orgShort: e.target.value })} />
              </Field>
            </div>
            <Field label="Showcase title">
              <input value={siteDraft.title} onChange={(e) => setSiteDraft({ ...siteDraft, title: e.target.value })} />
            </Field>
            </Section>
            <Section id="site-hero" title="Home page headline" hint="The big text on the landing page" {...fold('site-hero')}>
            <div className="adm-row2">
              <Field label="Headline, line 1">
                <input
                  value={siteDraft.headline[0] ?? ''}
                  onChange={(e) => setSiteDraft({ ...siteDraft, headline: [e.target.value, siteDraft.headline[1] ?? ''] })}
                />
              </Field>
              <Field label="Headline, line 2" meta="shown in the accent colour">
                <input
                  value={siteDraft.headline[1] ?? ''}
                  onChange={(e) => setSiteDraft({ ...siteDraft, headline: [siteDraft.headline[0] ?? '', e.target.value] })}
                />
              </Field>
            </div>
            <Field label="Subtitle">
              <textarea rows={3} value={siteDraft.subtitle} onChange={(e) => setSiteDraft({ ...siteDraft, subtitle: e.target.value })} />
            </Field>
            </Section>
            <Section id="site-presenter" title="Presenter" hint="Credit on the cover and end slides" {...fold('site-presenter')}>
            <div className="adm-row2">
              <Field label="Presenter">
                <input value={siteDraft.presenter} onChange={(e) => setSiteDraft({ ...siteDraft, presenter: e.target.value })} />
              </Field>
              <Field label="Presenter role">
                <input value={siteDraft.presenterRole} onChange={(e) => setSiteDraft({ ...siteDraft, presenterRole: e.target.value })} />
              </Field>
            </div>
            </Section>
          </div>
        </form>
      ) : (
        <div className="adm-grid">
          {/* ---------------- sidebar ---------------- */}
          <aside className="panel adm-panel adm-sidebar">
            <button className="btn primary sm adm-new" type="button" onClick={handleCreateNew}>
              <Ico name="plus" size={14} />
              Add new system
            </button>
            <div className="adm-search">
              <Ico name="search" size={15} />
              <input
                type="search"
                placeholder={`Search ${projects.length} systems`}
                aria-label="Search systems"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <PillTrack className="adm-list" aria-label="Systems">
              {isNew && (
                <div className="adm-item active" style={{ '--acc': accent } as CSSProperties}>
                  <span className="adm-item-main">
                    <b>{draft.shortName || 'New system'}</b>
                    <small>New, not saved yet</small>
                  </span>
                </div>
              )}
              {visible.map((p) => {
                const active = !isNew && selectedSlug === p.slug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    className={`adm-item ${active ? 'active' : ''}`}
                    style={{ '--acc': p.accent } as CSSProperties}
                    onClick={() => handleSelect(p)}
                    aria-current={active ? 'true' : undefined}
                  >
                    <span className="adm-item-main">
                      <b>
                        {p.shortName}
                        {active && dirty && <i className="adm-unsaved" title="Unsaved changes" />}
                      </b>
                      <small>{p.name}</small>
                    </span>
                    <span className="adm-item-meta">
                      <i className="adm-dot" style={{ background: statusColors[p.status] }} />
                      {statusMeta[p.status].label}
                      <em>#{p.order}</em>
                    </span>
                  </button>
                );
              })}
              {!visible.length && <Empty>No systems match “{query}”.</Empty>}
            </PillTrack>
          </aside>

          {/* ---------------- editor ---------------- */}
          <form ref={systemForm} className="panel adm-panel adm-form adm-editor" style={{ '--acc': accent } as CSSProperties} onSubmit={handleSaveProject}>
            <div className="adm-bar">
              <div className="adm-bar-row">
                <div className="adm-bar-l">
                  <i className="adm-swatch" style={{ background: accent }} />
                  <span className="adm-bar-name">{isNew ? 'New system' : draft.shortName || draft.name}</span>
                  <span className={`adm-state ${dirty ? 'dirty' : 'clean'}`}>
                    <i />
                    {isNew ? 'Not saved yet' : dirty ? 'Unsaved changes' : 'All changes saved'}
                  </span>
                </div>
                <div className="adm-bar-r">
                  {!isNew && (
                    <>
                      <Link className="btn sm" to={`/systems/${draft.slug}`} onClick={guardNav}>
                        View page
                      </Link>
                      <Link className="btn sm" to={`/present/${draft.slug}`} onClick={guardNav}>
                        Present
                      </Link>
                      <button className="btn sm adm-danger" type="button" onClick={handleDeleteProject} disabled={busy}>
                        Delete
                      </button>
                    </>
                  )}
                  {dirty && (
                    <button className="btn sm" type="button" onClick={handleDiscard} disabled={busy}>
                      Discard
                    </button>
                  )}
                  <button className="btn primary sm" type="submit" disabled={busy || uploading || !dirty}>
                    {busy ? 'Saving…' : 'Save system'}
                    <span className="adm-kbd">Ctrl S</span>
                  </button>
                </div>
              </div>
              <div className="adm-jumprow">
                <PillTrack as="nav" className="adm-jump" aria-label="Jump to section">
                  {jump.map((j) => (
                    <button key={j.id} type="button" className={activeSec === j.id ? 'on' : ''} onClick={() => jumpTo(j.id)}>
                      {j.label}
                      {j.count !== undefined && <b>{j.count}</b>}
                    </button>
                  ))}
                </PillTrack>
                <div className="adm-fold" role="group" aria-label="Fold sections">
                  <button type="button" title="Collapse all sections" aria-label="Collapse all sections" disabled={openCount === 0} onClick={() => foldAll(true)}>
                    <Ico name="chevsUp" size={15} />
                  </button>
                  <button type="button" title="Expand all sections" aria-label="Expand all sections" disabled={openCount === jump.length} onClick={() => foldAll(false)}>
                    <Ico name="chevsDown" size={15} />
                  </button>
                  <span className="adm-fold-count">
                    {openCount}/{jump.length} open
                  </span>
                </div>
              </div>
            </div>

            <div className="adm-body">
              <div>
                <span className="adm-cap">Card preview</span>
                <div className="adm-preview" style={{ '--acc': accent } as CSSProperties}>
                  <div className="adm-preview-head">
                    <span className="adm-preview-short">{draft.shortName || '—'}</span>
                    <span className={`badge ${draft.status}`}>
                      <i />
                      {statusMeta[draft.status].label}
                    </span>
                    {draft.category && <span className="chip">{draft.category}</span>}
                  </div>
                  <div className="adm-preview-name">{draft.name || 'Untitled system'}</div>
                  <p className="adm-preview-tag">{draft.tagline || 'Add a one-line pitch'}</p>
                  <div className="adm-preview-foot">/systems/{draft.slug || '…'}</div>
                </div>
              </div>

              <Section id="basics" title="Basics" hint="Name, status, colour and tagline" {...sp("basics")}>
                <div className="adm-field">
                  <span className="adm-label">Status</span>
                  <Segmented label="Status" value={draft.status} options={statusOptions} onChange={(status) => patch({ status })} />
                </div>

                <div className="adm-row2">
                  <Field label="Full name">
                    <input value={draft.name} onChange={(e) => patch({ name: e.target.value })} required />
                  </Field>
                  <Field label="Short name">
                    <input value={draft.shortName} onChange={(e) => patch({ shortName: e.target.value })} required />
                  </Field>
                </div>

                <div className="adm-row2">
                  <Field
                    label="Slug"
                    meta={isNew ? undefined : 'locked'}
                    hint={isNew ? 'Lowercase letters, numbers and dashes. This becomes the page URL and cannot change later.' : "Slugs can't change after creation."}
                  >
                    <input value={draft.slug} disabled={!isNew} onChange={(e) => patch({ slug: slugify(e.target.value) })} />
                  </Field>
                  <Field label="Order" hint="Lower numbers appear first in lists and the deck.">
                    <input type="number" value={draft.order} onChange={(e) => patch({ order: Number(e.target.value) })} />
                  </Field>
                </div>

                <div className="adm-field">
                  <span className="adm-label">
                    Accent colour <em>tints the page and the 3D scene</em>
                  </span>
                  <div className="adm-accent">
                    <div className="adm-swatches">
                      {ACCENT_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`adm-sw ${draft.accent.toLowerCase() === c ? 'on' : ''}`}
                          style={{ background: c }}
                          aria-label={`Use accent ${c}`}
                          aria-pressed={draft.accent.toLowerCase() === c}
                          onClick={() => patch({ accent: c })}
                        />
                      ))}
                    </div>
                    <div className="adm-accent-inputs">
                      <input type="color" aria-label="Pick a custom accent colour" value={accent} onChange={(e) => patch({ accent: e.target.value })} />
                      <input
                        aria-label="Accent hex value"
                        value={draft.accent}
                        className={isHex(draft.accent) ? '' : 'invalid'}
                        onChange={(e) => patch({ accent: e.target.value.trim() })}
                        spellCheck={false}
                      />
                    </div>
                  </div>
                  {!isHex(draft.accent) && <small className="adm-err">Use a 6-digit hex like #38bdf8.</small>}
                </div>

                <div className="adm-row2">
                  <Field label="Category">
                    <input value={draft.category} onChange={(e) => patch({ category: e.target.value })} />
                  </Field>
                  <Field label="Owner / section">
                    <input value={draft.owner} onChange={(e) => patch({ owner: e.target.value })} />
                  </Field>
                </div>

                <Field label="Tagline" meta={`${draft.tagline.length}/${TAGLINE_MAX}`} warn={draft.tagline.length > TAGLINE_MAX}>
                  <input value={draft.tagline} onChange={(e) => patch({ tagline: e.target.value })} />
                </Field>
                <Field label="Description">
                  <textarea rows={3} value={draft.description} onChange={(e) => patch({ description: e.target.value })} />
                </Field>
              </Section>

              <Section id="visibility" {...sp("visibility")} title="Visibility" hint="Choose which parts show on the system page and in the presentation">
                <div className="adm-chips">
                  {SECTIONS.map(({ key, label, empty }) => {
                    const off = hiddenSecs.includes(key);
                    const has = sectionHasContent(draft, key);
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`chip btnlike ${!off ? 'on' : ''}`}
                        aria-pressed={!off}
                        title={!has ? `Hidden automatically: ${empty}` : off ? 'Switched off' : 'Shown'}
                        onClick={() => toggleSection(key)}
                      >
                        {label}
                        {!off && !has ? ' (empty)' : off ? ' (off)' : ''}
                      </button>
                    );
                  })}
                </div>
                <small className="adm-hint">A section with nothing in it is left out automatically. Switch one off to hide it even when it has content.</small>
              </Section>

              <Section id="story" title="Problem and solution" hint="Shown on the overview slide" {...sp("story")}>
                <div className="adm-row2">
                  <Field label="The problem">
                    <textarea rows={5} value={draft.problem} onChange={(e) => patch({ problem: e.target.value })} />
                  </Field>
                  <Field label="The solution">
                    <textarea rows={5} value={draft.solution} onChange={(e) => patch({ solution: e.target.value })} />
                  </Field>
                </div>
              </Section>

              <Section id="users" {...sp("users")} title="Users" count={users.length} hint="Departments or roles that use this system, shown as cards">
                {!users.length && <Empty>No users yet. Add the departments that use this system, like Property Section or Finance.</Empty>}
                {users.map((u, idx) => (
                  <div className="adm-subcard" data-row="users" key={idx}>
                    <div className="adm-sub-head">
                      <span className="adm-idx">{idx + 1}</span>
                      <span className="adm-sub-title">{u.name || 'Untitled group'}</span>
                      <RowTools index={idx} count={users.length} label="user group" onMove={(d) => people.move(idx, d)} onRemove={() => people.remove(idx)} />
                    </div>
                    <div className="adm-row2">
                      <Field label="Department or role">
                        <input placeholder="e.g. Property Section" value={u.name} onChange={(e) => people.update(idx, { name: e.target.value })} />
                      </Field>
                      <div className="adm-field">
                        <span className="adm-label">Access</span>
                        <Segmented
                          label="Access"
                          value={u.access ?? 'operates'}
                          options={accessOptions}
                          onChange={(access) => people.update(idx, { access })}
                        />
                      </div>
                    </div>
                    <Field label="What they use it for (optional)">
                      <input
                        placeholder="e.g. Records stock in and out, prints issuance slips"
                        value={u.role ?? ''}
                        onChange={(e) => people.update(idx, { role: e.target.value || undefined })}
                      />
                    </Field>
                  </div>
                ))}
                <AddButton label="Add user group" onClick={() => patch({ users: [...users, { name: '', access: 'operates' }] })} />
              </Section>

              <Section id="screens" {...sp("screens")} title="Screenshots" count={draft.screens.length} hint="Highlight up to 5 for the scroll; tag the rest for the gallery">
                {draft.screens.map((sc, idx) => (
                  <div className="adm-subcard" data-row="screens" key={idx}>
                    <div className="adm-sub-head">
                      <span className="adm-idx">{idx + 1}</span>
                      <span className="adm-sub-title">{sc.title || 'Untitled screen'}</span>
                      <RowTools index={idx} count={draft.screens.length} label="screenshot" onMove={(d) => screens.move(idx, d)} onRemove={() => screens.remove(idx)} />
                    </div>
                    <div className="adm-screen-body">
                      <Thumb src={sc.src} alt={sc.title} />
                      <div className="adm-stack">
                        <div className="adm-row2">
                          <Field label="Title">
                            <input value={sc.title} onChange={(e) => screens.update(idx, { title: e.target.value })} />
                          </Field>
                          <Field label="Image path / URL">
                            <input value={sc.src} onChange={(e) => screens.update(idx, { src: e.target.value })} />
                          </Field>
                        </div>
                        <Field label="Caption">
                          <input value={sc.caption ?? ''} onChange={(e) => screens.update(idx, { caption: e.target.value || undefined })} />
                        </Field>
                        <div className="adm-row2 adm-align-end">
                          <Field label="Tag (optional)" hint="Groups screens in the gallery filter, e.g. Dashboard, Reports">
                            <input
                              list="screen-tags"
                              placeholder="e.g. Dashboard"
                              value={sc.tag ?? ''}
                              onChange={(e) => screens.update(idx, { tag: e.target.value || undefined })}
                            />
                          </Field>
                          <label className="adm-check">
                            <input
                              type="checkbox"
                              checked={Boolean(sc.featured)}
                              onChange={(e) => screens.update(idx, { featured: e.target.checked || undefined })}
                            />
                            <span>Highlight in the scroll (max {MAX_HIGHLIGHTS})</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <datalist id="screen-tags">
                  {tagsOf(draft).map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
                {draft.screens.filter((x) => x.featured).length > MAX_HIGHLIGHTS && (
                  <small className="adm-err">
                    More than {MAX_HIGHLIGHTS} screens are highlighted. Only the first {MAX_HIGHLIGHTS} show in the scroll; the rest stay in the gallery.
                  </small>
                )}
                <DropZone uploading={uploading} onFiles={(f) => void handleUploadScreens(f)} />
              </Section>

              <Section id="links" {...sp("links")} title="Live links" count={live.length} hint="Each link becomes a switchable tab in the live demo">
                {!live.length && <Empty>No live links yet. Add one to enable the live demo slide.</Empty>}
                {live.map((l, idx) => (
                  <div className="adm-subcard" data-row="links" key={idx}>
                    <div className="adm-sub-head">
                      <span className="adm-idx">{idx + 1}</span>
                      <span className="adm-sub-title">{l.label || 'Untitled link'}</span>
                      {l.internal && <span className="chip">LAN only</span>}
                      <RowTools index={idx} count={live.length} label="link" onMove={(d) => links.move(idx, d)} onRemove={() => links.remove(idx)} />
                    </div>
                    <div className="adm-row2">
                      <Field label="Tab label">
                        <input value={l.label} onChange={(e) => links.update(idx, { label: e.target.value })} />
                      </Field>
                      <Field
                        label="URL"
                        error={l.url && !/^https?:\/\//i.test(l.url) ? 'Start with http:// or https://' : undefined}
                        hint={LAN_URL.test(l.url) && !l.internal ? 'This looks like a LAN address. Tick “Office LAN only” below.' : undefined}
                      >
                        <input value={l.url} onChange={(e) => links.update(idx, { url: e.target.value })} spellCheck={false} />
                      </Field>
                    </div>
                    <div className="adm-row2 adm-align-end">
                      <Field label="Note (optional)">
                        <input
                          placeholder="e.g. Connect to the office LAN first"
                          value={l.note ?? ''}
                          onChange={(e) => links.update(idx, { note: e.target.value || undefined })}
                        />
                      </Field>
                      <label className="adm-check">
                        <input type="checkbox" checked={Boolean(l.internal)} onChange={(e) => links.update(idx, { internal: e.target.checked })} />
                        <span>Office LAN only (HTTP)</span>
                      </label>
                    </div>
                  </div>
                ))}
                <AddButton
                  label="Add link"
                  onClick={() => patch({ live: [...live, { label: draft.shortName, url: 'https://', internal: false }] })}
                />
              </Section>

              <Section id="metrics" {...sp("metrics")} title="Metrics" count={draft.metrics.length} hint="Numbers animate as counters; text shows as-is">
                {!draft.metrics.length && <Empty>No metrics yet. Add up to four for the strongest slide.</Empty>}
                {draft.metrics.map((m, idx) => (
                  <div className="adm-subcard" data-row="metrics" key={idx}>
                    <div className="adm-sub-head">
                      <span className="adm-idx">{idx + 1}</span>
                      <span className="adm-sub-title">{m.label || 'Untitled metric'}</span>
                      <span className="adm-sub-prev" title="How it appears on the site">
                        {formatMetric(m)}
                      </span>
                      <RowTools index={idx} count={draft.metrics.length} label="metric" onMove={(d) => metrics.move(idx, d)} onRemove={() => metrics.remove(idx)} />
                    </div>
                    <div className="adm-metric-fields">
                      <Field label="Label">
                        <input value={m.label} onChange={(e) => metrics.update(idx, { label: e.target.value })} />
                      </Field>
                      <Field label="Value" meta="number or text">
                        <ValueInput value={m.value} onChange={(value) => metrics.update(idx, { value })} />
                      </Field>
                      <Field label="Prefix">
                        <input placeholder="₱" value={m.prefix ?? ''} onChange={(e) => metrics.update(idx, { prefix: e.target.value || undefined })} />
                      </Field>
                      <Field label="Suffix">
                        <input placeholder="M or +" value={m.suffix ?? ''} onChange={(e) => metrics.update(idx, { suffix: e.target.value || undefined })} />
                      </Field>
                      <Field label="Decimals">
                        <input
                          type="number"
                          min={0}
                          max={4}
                          placeholder="0"
                          value={m.decimals ?? ''}
                          onChange={(e) => metrics.update(idx, { decimals: e.target.value === '' ? undefined : Math.min(4, Math.max(0, Number(e.target.value))) })}
                        />
                      </Field>
                    </div>
                  </div>
                ))}
                <AddButton label="Add metric" onClick={() => patch({ metrics: [...draft.metrics, { label: 'New metric', value: 0 }] })} />
              </Section>

              <Section id="features" {...sp("features")} title="Features" count={draft.features.length} hint="Six per slide in the deck">
                {!draft.features.length && <Empty>No features yet. Each one becomes a card on the system page.</Empty>}
                {draft.features.map((f, idx) => (
                  <div className="adm-subcard" data-row="features" key={idx}>
                    <div className="adm-sub-head">
                      <span className="adm-idx">{idx + 1}</span>
                      <span className="adm-sub-title">{f.title || 'Untitled feature'}</span>
                      <RowTools index={idx} count={draft.features.length} label="feature" onMove={(d) => features.move(idx, d)} onRemove={() => features.remove(idx)} />
                    </div>
                    <div className="adm-feature-fields">
                      <Field label="Title">
                        <input value={f.title} onChange={(e) => features.update(idx, { title: e.target.value })} />
                      </Field>
                      <Field label="Description">
                        <textarea rows={2} value={f.description} onChange={(e) => features.update(idx, { description: e.target.value })} />
                      </Field>
                    </div>
                  </div>
                ))}
                <AddButton label="Add feature" onClick={() => patch({ features: [...draft.features, { title: 'New feature', description: '' }] })} />
              </Section>

              <Section id="roadmap" {...sp("roadmap")} title="Roadmap" count={roadmap.length} hint="Grouped by stage on the site. Order within a stage is the order shown">
                {!roadmap.length && <Empty>No milestones yet. Add shipped work, what is in progress, and ideas for later.</Empty>}
                {roadmap.map((r, idx) => (
                  <div className="adm-subcard" data-row="roadmap" key={idx}>
                    <div className="adm-sub-head">
                      <span className="adm-idx">{idx + 1}</span>
                      <span className="adm-sub-title">{r.label || 'Untitled milestone'}</span>
                      <RowTools index={idx} count={roadmap.length} label="milestone" onMove={(d) => steps.move(idx, d)} onRemove={() => steps.remove(idx)} />
                    </div>
                    <div className="adm-row2">
                      <Field label="Milestone">
                        <input value={r.label} onChange={(e) => steps.update(idx, { label: e.target.value })} />
                      </Field>
                      <Field label="Target (optional)" meta="free text">
                        <input
                          placeholder="e.g. Q1 2027"
                          value={r.eta ?? ''}
                          onChange={(e) => steps.update(idx, { eta: e.target.value || undefined })}
                        />
                      </Field>
                    </div>
                    <div className="adm-field">
                      <span className="adm-label">Stage</span>
                      <Segmented label="Stage" value={r.state} options={roadmapOptions} onChange={(state) => steps.update(idx, { state })} />
                    </div>
                    <Field label="Note (optional)">
                      <input
                        placeholder="Why it matters, in one line"
                        value={r.note ?? ''}
                        onChange={(e) => steps.update(idx, { note: e.target.value || undefined })}
                      />
                    </Field>
                  </div>
                ))}
                <AddButton label="Add milestone" onClick={() => patch({ roadmap: [...roadmap, { label: 'New milestone', state: 'next' }] })} />
                <AddButton label="Add idea" onClick={() => patch({ roadmap: [...roadmap, { label: 'New idea', state: 'idea' }] })} />
              </Section>

              <Section id="stack" {...sp("stack")} title="Stack and connections">
                <div className="adm-field">
                  <span className="adm-label">
                    Tech stack <em>Enter or comma adds a tag</em>
                  </span>
                  <TagInput value={draft.tech} onChange={(tech) => patch({ tech })} placeholder="React, TypeScript…" />
                </div>
                <div className="adm-field">
                  <span className="adm-label">
                    Connected systems <em>shown as chips on the page</em>
                  </span>
                  <div className="adm-chips">
                    {connectOptions.length === 0 && <span className="adm-hint">No other systems to connect to yet.</span>}
                    {connectOptions.map((slug) => {
                      const on = (draft.connects ?? []).includes(slug);
                      const label = projects.find((p) => p.slug === slug)?.shortName ?? slug;
                      return (
                        <button
                          key={slug}
                          type="button"
                          className={`chip btnlike ${on ? 'on' : ''}`}
                          aria-pressed={on}
                          onClick={() =>
                            patch({
                              connects: on ? (draft.connects ?? []).filter((s) => s !== slug) : [...(draft.connects ?? []), slug],
                            })
                          }
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Section>
            </div>
          </form>
        </div>
      )}
      </div>
      {tab === 'systems' && <div className="adm-tail" aria-hidden="true" />}
    </div>
  );
}