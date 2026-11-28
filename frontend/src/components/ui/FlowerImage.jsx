import { useState } from 'react';
import { getImageUrl } from '../../lib/images';

/** Neutral line-drawn botanical, clearly a placeholder (never a stand-in photo). */
function BotanicalPlaceholder({ compact }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gray-100 text-gray-500">
      <svg viewBox="0 0 64 64" className={compact ? 'h-8 w-8' : 'h-14 w-14'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M32 58V30" />
        <path d="M32 44c-7 0-12-4-14-10 7 0 12 4 14 10z" />
        <path d="M32 38c6 0 10-3 12-8-6 0-10 3-12 8z" />
        <circle cx="32" cy="18" r="5" />
        <path d="M32 13c0-5 3-8 3-8s3 3 0 8M37 18c5 0 8 3 8 3s-3 3-8 0M27 18c-5 0-8 3-8 3s3 3 8 0M32 23c0 5-3 8-3 8s-3-3 0-8" />
      </svg>
      {!compact && <span className="text-xs font-medium">Photo coming soon</span>}
    </div>
  );
}

/**
 * Product photo with consistent aspect ratio, lazy loading and an honest
 * placeholder when there is no image or it fails to load.
 */
export default function FlowerImage({ src, alt, aspect = 'aspect-[4/5]', className = '', compact = false, eager = false, sizes }) {
  const url = getImageUrl(src);
  // Remember WHICH url failed, so a new url (e.g. after an upload) is tried again
  const [failedUrl, setFailedUrl] = useState(null);
  const failed = url !== null && failedUrl === url;

  return (
    <div className={`relative overflow-hidden bg-gray-100 ${aspect} ${className}`}>
      {url && !failed ? (
        <img
          src={url}
          alt={alt}
          width="960"
          height="1200"
          sizes={sizes}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            console.warn(`[image] could not load ${url}`);
            setFailedUrl(url);
          }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0" role="img" aria-label={`${alt} — photo coming soon`}>
          <BotanicalPlaceholder compact={compact} />
        </div>
      )}
    </div>
  );
}
