import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { isApiReachable, onConnectionChange } from '../../lib/api';

/**
 * Shown when the API can't be reached at all (server stopped, no network),
 * so the shop never looks blank or silently broken.
 */
export default function ServerStatusBanner() {
  const [reachable, setReachable] = useState(isApiReachable);

  useEffect(() => onConnectionChange(setReachable), []);

  if (reachable) return null;
  return (
    <div role="alert" className="border-b border-amber-300 bg-amber-50 text-amber-950">
      <div className="container-page flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="flex-1">
          <strong>We can’t reach the shop’s server right now.</strong> Check your connection and try again in a moment.
        </p>
        <button type="button" onClick={() => window.location.reload()} className="tap font-semibold underline underline-offset-2">
          Try again
        </button>
      </div>
    </div>
  );
}
