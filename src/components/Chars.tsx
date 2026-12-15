import { Fragment } from 'react';

/** Splits text into words > chars so GSAP can animate each letter inside a mask. */
export default function Chars({ text, className = '' }: { text: string; className?: string }) {
  return (
    <span className={className} aria-label={text}>
      {text.split(' ').map((w, i, arr) => (
        <Fragment key={i}>
          <span className="word" aria-hidden>
            {[...w].map((c, j) => (
              <span className="char" key={j}>
                {c}
              </span>
            ))}
          </span>
          {i < arr.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </span>
  );
}
