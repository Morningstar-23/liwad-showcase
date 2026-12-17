import { useEffect, useRef, useState, type RefObject } from 'react';
import { getLenis } from '../lib/smooth';
import '../styles/gallery.css';

/** pinned sections sit inside a GSAP spacer, which is what holds their real place on the page */
const anchorOf = (el: HTMLElement) => (el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el);
const labelOf = (el: HTMLElement) => el.dataset.nav ?? 'Gallery';

/** Floating bar that jumps between the sections of a system page and marks the one in view. */
export default function SectionNav({ root }: { root: RefObject<HTMLElement | null> }) {
  const [items, setItems] = useState<string[]>([]);
  const [active, setActive] = useState('');
  const [shown, setShown] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  const sections = () => Array.from(root.current?.querySelectorAll<HTMLElement>('[data-nav], #explore') ?? []);

  useEffect(() => {
    const update = () => {
      const list = sections();
      setItems((old) => {
        const next = list.map(labelOf);
        return next.join() === old.join() ? old : next;
      });
      let current = list[0];
      list.forEach((el) => {
        if (anchorOf(el).getBoundingClientRect().top <= window.innerHeight * 0.4) current = el;
      });
      if (current) setActive(labelOf(current));
      setShown(window.scrollY > window.innerHeight * 0.4);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  /* slide the highlight under the active button and keep it in view on narrow screens */
  useEffect(() => {
    const nav = bar.current;
    const on = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!nav || !on || !pill.current) return;
    pill.current.style.width = `${on.offsetWidth}px`;
    pill.current.style.transform = `translateX(${on.offsetLeft}px)`;
    nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [active, items]);

  const jump = (label: string) => {
    const el = sections().find((s) => labelOf(s) === label);
    if (!el) return;
    const target = anchorOf(el);
    const offset = target === el ? -70 : 0;
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.2 });
    else window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + offset, behavior: 'smooth' });
  };

  return (
    <nav ref={bar} className={`secnav ${shown ? 'in' : ''}`} aria-label="Sections on this page">
      <span ref={pill} className="secnav-pill" aria-hidden="true" />
      {items.map((label) => (
        <button key={label} type="button" aria-current={label === active ? 'true' : undefined} onClick={() => jump(label)}>
          {label}
        </button>
      ))}
    </nav>
  );
}