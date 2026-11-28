import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-16 text-gray-600 ${className}`} role="status">
      <Loader2 className="h-5 w-5 animate-spin text-blush-600" aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
