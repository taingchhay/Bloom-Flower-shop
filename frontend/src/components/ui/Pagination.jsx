import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, pages, total, onChange, label = 'results' }) {
  if (!pages || pages <= 1) {
    return total !== undefined ? <p className="text-sm text-gray-600">{total} {label}</p> : null;
  }
  return (
    <nav className="flex items-center justify-between gap-4" aria-label="Pagination">
      <p className="text-sm text-gray-600">Page {page} of {pages}{total !== undefined && ` · ${total} ${label}`}</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Previous page"
          className="rounded-control border border-gray-300 bg-white p-2 hover:bg-gray-50 disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label="Next page"
          className="rounded-control border border-gray-300 bg-white p-2 hover:bg-gray-50 disabled:opacity-40">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
