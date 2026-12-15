import { useEffect, useRef, useState } from 'react';
import type { LiveLink } from '../types';
import { BrowserFrame } from './Shot';
import { External, Play } from './Icons';

const VIEW_W = 1600;

/**
 * Embeds a live site in a scaled desktop-size iframe.
 * - Loads only on click (keeps the page fast, avoids hitting servers needlessly).
 * - Warns when the https page can't load an http:// site (mixed content).
 * - Some sites forbid embedding (X-Frame-Options / CSP). The "Open in new tab" button is the fallback.
 */
export default function LiveEmbed({ links, autoLoad = false }: { links: LiveLink[]; autoLoad?: boolean }) {
  const [idx, setIdx] = useState(0);
  const [loaded, setLoaded] = useState(autoLoad);
  const [scale, setScale] = useState(0.5);
  const stage = useRef<HTMLDivElement>(null);
  const link = links[idx];

  useEffect(() => {
    if (!stage.current) return;
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / VIEW_W));
    ro.observe(stage.current);
    return () => ro.disconnect();
  }, [loaded]);

  const mixed = typeof window !== 'undefined' && window.location.protocol === 'https:' && link.url.startsWith('http:');

  return (
    <div className="embed">
      {links.length > 1 && (
        <div className="embed-tabs">
          {links.map((l, i) => (
            <button
              key={l.url}
              className={`chip btnlike ${i === idx ? 'on' : ''}`}
              onClick={() => {
                setIdx(i);
                setLoaded(autoLoad);
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
      )}
      <BrowserFrame url={link.url} alt={link.label}>
        <div className="embed-stage" ref={stage}>
          {loaded && !mixed ? (
            <iframe
              key={link.url}
              src={link.url}
              title={link.label}
              style={{ transform: `scale(${scale})`, height: `${(stage.current?.clientHeight ?? 560) / scale}px` }}
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="embed-cover">
              <div className="stack">
                <span className="eyebrow">{link.internal ? 'Office network system' : 'Live system'}</span>
                {mixed ? (
                  <p>
                    This page is served over HTTPS, so the browser blocks embedding the plain-HTTP site{' '}
                    <b className="mono">{link.url}</b>. Present from the office LAN with <code>npm run dev</code> /{' '}
                    <code>npm run preview</code> (HTTP) to embed it, or open it in a new tab.
                  </p>
                ) : (
                  <p>
                    {link.note ??
                      (link.internal
                        ? 'This system runs on the office network. Make sure you are connected to the LAN, then load the live view.'
                        : 'Load the live site right here inside the presentation.')}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {!mixed && (
                    <button className="btn primary" onClick={() => setLoaded(true)}>
                      <Play /> Load live view
                    </button>
                  )}
                  <a className="btn" href={link.url} target="_blank" rel="noreferrer">
                    Open in new tab <External />
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </BrowserFrame>
      <div className="embed-hint">
        {loaded && !mixed ? (
          <>
            Blank or refused? That site blocks embedding —{' '}
            <a href={link.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>
              open it in a new tab
            </a>
            .
          </>
        ) : (
          link.url
        )}
      </div>
    </div>
  );
}
