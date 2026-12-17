import type { Metric } from '../types';

export const pad = (n: number) => String(n).padStart(2, '0');

export const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

const devUploadsOrigin = () => {
  const api =
    (import.meta.env.VITE_SHOWCASE_API_URL as string | undefined) ||
    'http://showcase.limaywaterdistrict.gov.ph/api';
  return api.replace(/\/api\/?$/, '');
};

export const assetUrl = (src?: string) => {
  if (!src) return src;
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const clean = src.startsWith('/') ? src : `/${src}`;
  if (import.meta.env.DEV && clean.startsWith('/uploads/')) {
    return `${devUploadsOrigin()}${clean}`;
  }
  if (base && clean.startsWith(`${base}/`)) return clean;
  return `${base}${clean}`;
};

export interface FormattedMetric {
  prefix: string;
  target: number | string;
  suffix: string;
  minDecimals: number;
  maxDecimals: number;
  exactText: string;
  compactText: string;
}

export function resolveMetric(m: Metric): FormattedMetric {
  const prefix = m.prefix ?? '';
  const suffix = m.suffix ?? '';

  if (typeof m.value !== 'number') {
    const text = `${prefix}${m.value}${suffix}`;
    return {
      prefix,
      target: m.value,
      suffix,
      minDecimals: 0,
      maxDecimals: 0,
      exactText: text,
      compactText: text,
    };
  }

  const rawDecimals = m.decimals ?? 0;
  const exactNum = m.value.toLocaleString('en-US', {
    minimumFractionDigits: rawDecimals,
    maximumFractionDigits: rawDecimals,
  });
  const exactText = `${prefix}${exactNum}${suffix}`;

  // Auto-compact large numbers (>= 10,000) when no unit suffix is already provided
  if (!suffix && Math.abs(m.value) >= 10_000) {
    const abs = Math.abs(m.value);
    let divisor = 1_000;
    let unit = 'K';
    if (abs >= 1_000_000_000) {
      divisor = 1_000_000_000;
      unit = 'B';
    } else if (abs >= 1_000_000) {
      divisor = 1_000_000;
      unit = 'M';
    }

    const scaled = m.value / divisor;
    const maxDecimals = Math.abs(scaled) >= 100 ? 1 : unit === 'K' ? 1 : 2;
    const compactNum = scaled.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    });

    return {
      prefix,
      target: scaled,
      suffix: unit,
      minDecimals: 0,
      maxDecimals,
      exactText,
      compactText: `${prefix}${compactNum}${unit}`,
    };
  }

  return {
    prefix,
    target: m.value,
    suffix,
    minDecimals: rawDecimals,
    maxDecimals: rawDecimals,
    exactText,
    compactText: exactText,
  };
}