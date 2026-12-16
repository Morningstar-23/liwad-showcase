import type { Metric, Project } from '../types';

const ENDPOINTS = {
  psms: 'https://psms.limaywaterdistrict.gov.ph/api/showcase-summary',
  ris: 'https://ris.limaywaterdistrict.gov.ph/api/showcase-summary',
  electric: 'https://electric.limaywaterdistrict.gov.ph/api/showcase_summary.php',
} as const;

interface PsmsSummary {
  itemsCount: number;
  alertsCount: number;
}

interface RisSummary {
  materialsTracked: number;
  unitsOnHand: number;
  lowStock: number;
  outOfStock: number;
}

interface ElectricSummaryResponse {
  success: boolean;
  data?: {
    year: number;
    pumpStations: number;
    totalKwh: number;
    totalAmount: number;
    discrepancyStations: number;
    fleetDischarge: number;
    stationsReporting: number;
    totalStations: number;
  };
}

async function fetchJson<T>(url: string, timeoutMs = 5000): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export type LiveMetricsMap = Partial<Record<string, Metric[]>>;

export async function fetchLiveMetrics(projects: Project[]): Promise<LiveMetricsMap> {
  const [psmsRes, risRes, elecRes] = await Promise.all([
    fetchJson<PsmsSummary>(ENDPOINTS.psms),
    fetchJson<RisSummary>(ENDPOINTS.ris),
    fetchJson<ElectricSummaryResponse>(ENDPOINTS.electric),
  ]);

  const map: LiveMetricsMap = {};

  if (psmsRes && typeof psmsRes.itemsCount === 'number') {
    const existing = projects.find((p) => p.slug === 'psms')?.metrics ?? [];
    const levels = existing.find((m) => /status/i.test(m.label)) ?? { label: 'Stock status levels', value: 4 };
    const modules = existing.find((m) => /module/i.test(m.label)) ?? { label: 'Modules', value: 7 };

    map.psms = [
      { label: 'Items in catalog', value: psmsRes.itemsCount },
      { label: 'Active stock alerts', value: psmsRes.alertsCount },
      levels,
      modules,
    ];
  }

  if (risRes && typeof risRes.materialsTracked === 'number') {
    map.ris = [
      { label: 'Materials tracked', value: risRes.materialsTracked },
      { label: 'Units on hand', value: risRes.unitsOnHand },
      { label: 'Low-stock items', value: risRes.lowStock },
      { label: 'Out of stock', value: risRes.outOfStock },
    ];
  }

  if (elecRes?.success && elecRes.data) {
    const d = elecRes.data;
    map['electric-psds'] = [
      { label: 'Pump stations', value: d.pumpStations },
      { label: `kWh consumed (${d.year})`, value: d.totalKwh },
      { label: `Billed (${d.year})`, value: d.totalAmount, prefix: '₱' },
      { label: 'With bill discrepancies', value: d.discrepancyStations },
      { label: 'Fleet discharge (LPS)', value: d.fleetDischarge, decimals: 1 },
      { label: 'Stations reporting', value: `${d.stationsReporting} / ${d.totalStations}` },
    ];
  }

  return map;
}