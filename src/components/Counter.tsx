import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import type { Metric } from '../types';

export default function Counter({ metric, trigger = true }: { metric: Metric; trigger?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const isNum = typeof metric.value === 'number';
  const d = metric.decimals ?? 0;
  const fmt = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

  useGSAP(
    () => {
      if (!isNum || !ref.current) return;
      const el = ref.current;
      const obj = { v: 0 };
      const render = () => (el.textContent = `${metric.prefix ?? ''}${fmt(obj.v)}${metric.suffix ?? ''}`);
      render();
      const tween = gsap.to(obj, {
        v: metric.value as number,
        duration: 1.8,
        ease: 'power3.out',
        paused: true,
        onUpdate: render,
      });
      if (trigger) {
        ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => tween.play() });
      } else {
        tween.play();
      }
    },
    { scope: ref, dependencies: [metric.value] },
  );

  return (
    <span ref={ref}>
      {metric.prefix ?? ''}
      {isNum ? fmt(0) : metric.value}
      {metric.suffix ?? ''}
    </span>
  );
}
