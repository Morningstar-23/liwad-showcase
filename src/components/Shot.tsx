import { useState } from 'react';
import { assetUrl, hostOf } from '../lib/format';

export function Shot({ src, alt, hint }: { src?: string; alt: string; hint?: string }) {
  const [err, setErr] = useState(false);
  const resolved = assetUrl(src);
  if (!resolved || err)
    return (
      <div className="ph">
        <div>
          <b>Screenshot missing</b>
          {hint ?? src ?? 'Add an image under /public/projects/<slug>/'}
        </div>
      </div>
    );
  return <img src={resolved} alt={alt} loading="lazy" draggable={false} onError={() => setErr(true)} />;
}

export function BrowserFrame({
  src,
  alt,
  url,
  children,
  className = '',
}: {
  src?: string;
  alt: string;
  url?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`frame ${className}`}>
      <div className="frame-bar">
        <div className="dots">
          <i />
          <i />
          <i />
        </div>
        <div className="frame-url">{url ? hostOf(url) : 'liwad.local'}</div>
        <div style={{ width: 46 }} />
      </div>
      {children ?? (
        <div className="frame-body">
          <Shot src={src} alt={alt} />
        </div>
      )}
    </div>
  );
}