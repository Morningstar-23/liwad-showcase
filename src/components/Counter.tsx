import { useRef } from 'react';
import { resolveMetric } from '../lib/format';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import type { Metric } from '../types';

export default function Counter({ metric, trigger = true }: { metric: Metric; trigger?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const resolved = resolveMetric(metric);
  const isNum = typeof resolved.target === 'number';

  const fmt = (n: number) =>
    n.toLocaleString('en-US', {
      minimumFractionDigits: resolved.minDecimals,
      maximumFractionDigits: resolved.maxDecimals,
    });

  useGSAP(
    () => {
      if (!isNum || !ref.current) return;
      const el = ref.current;
      const obj = { v: 0 };
      const render = () => (el.textContent = `${resolved.prefix}${fmt(obj.v)}${resolved.suffix}`);
      render();
      const tween = gsap.to(obj, {
        v: resolved.target as number,
        duration: 1.8,
        ease: 'power3.out',
        paused: true,
        onUpdate: render,
        onComplete: () => {
          el.textContent = resolved.compactText;
        },
      });
      if (trigger) {
        ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => tween.play() });
      } else {
        tween.play();
      }
    },
    { scope: ref, dependencies: [metric.value, metric.prefix, metric.suffix, metric.decimals] },
  );

  return (
    <span ref={ref} title={resolved.exactText !== resolved.compactText ? resolved.exactText : undefined}>
      {isNum ? `${resolved.prefix}${fmt(0)}${resolved.suffix}` : resolved.compactText}
    </span>
  );
}