import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Search, SearchX } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { CATEGORY_LABELS } from '../../lib/constants';
import { useStore } from '../../context/StoreContext';
import FlowerCard from '../../components/user/FlowerCard';
import { ProductCardSkeleton } from '../../components/ui/Skeleton';
import EmptyState from '../../components/ui/EmptyState';
import Button from '../../components/ui/Button';
import Pagination from '../../components/ui/Pagination';

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name' },
];

/** Filters live in the URL so results are shareable and Back works. */
export default function Shop() {
  const { config } = useStore();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const search = params.get('search') || '';
  const page = Number(params.get('page')) || 1;

  const [searchInput, setSearchInput] = useState(search);
  const [state, setState] = useState({ status: 'loading', flowers: [], pagination: null, error: null });

  const updateParams = useCallback((changes) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
      if (!('page' in changes)) next.delete('page');
      return next;
    });
  }, [setParams]);

  // Debounce the search box
  useEffect(() => {
    if (searchInput === search) return undefined;
    const timer = setTimeout(() => updateParams({ search: searchInput.trim() }), 350);
    return () => clearTimeout(timer);
  }, [searchInput, search, updateParams]);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const res = await api.get('/flowers', { params: { category: category || undefined, sort, search: search || undefined, page, limit: 24 } });
      setState({ status: 'ready', flowers: res.data.data, pagination: res.data.pagination, error: null });
    } catch (err) {
      setState({ status: 'error', flowers: [], pagination: null, error: errorMessage(err, 'Could not load flowers') });
    }
  }, [category, sort, search, page]);

  useEffect(() => { load(); }, [load]);

  const categories = config?.categories || Object.keys(CATEGORY_LABELS);
  const chipClass = (active) =>
    `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors ${
      active ? 'border-blush-600 bg-blush-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
    }`;

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl sm:text-3xl">Shop flowers</h1>
        <p className="mt-2 text-gray-600">Bouquets, orchids and arrangements, prepared fresh.</p>
      </header>

      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-gray-200 bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Category">
            <button type="button" className={chipClass(!category)} aria-pressed={!category} onClick={() => updateParams({ category: '' })}>All</button>
            {categories.map((slug) => (
              <button key={slug} type="button" className={chipClass(category === slug)} aria-pressed={category === slug}
                onClick={() => updateParams({ category: slug })}>
                {CATEGORY_LABELS[slug] || slug}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1 lg:w-64">
              <label htmlFor="shop-search" className="sr-only">Search flowers</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
              <input id="shop-search" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name or colour"
                className="h-11 w-full rounded-control border border-gray-300 bg-white pl-9 pr-3 text-sm focus:border-blush-600 focus:outline-none focus:ring-2 focus:ring-blush-600/40" />
            </div>
            <label htmlFor="shop-sort" className="sr-only">Sort by</label>
            <select id="shop-sort" value={sort} onChange={(e) => updateParams({ sort: e.target.value === 'newest' ? '' : e.target.value })}
              className="h-11 rounded-control border border-gray-300 bg-white px-3 text-sm focus:border-blush-600 focus:outline-none focus:ring-2 focus:ring-blush-600/40">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {state.status === 'ready' && (
        <p className="mb-4 text-sm text-gray-600" aria-live="polite">
          {state.pagination.total} {state.pagination.total === 1 ? 'product' : 'products'}
          {category && ` in ${CATEGORY_LABELS[category] || category}`}
          {search && ` matching “${search}”`}
        </p>
      )}

      {state.status === 'error' ? (
        <EmptyState icon={RefreshCw} title="We couldn’t load the shop" message={state.error}
          action={<Button onClick={load}>Try again</Button>} />
      ) : state.status === 'loading' ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      ) : state.flowers.length === 0 ? (
        <EmptyState icon={SearchX} title="No flowers match" message="Try another category or search term."
          action={<Button variant="secondary" onClick={() => { setSearchInput(''); setParams({}); }}>Clear filters</Button>} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {state.flowers.map((flower, i) => <FlowerCard key={flower.id} flower={flower} eager={i < 4} />)}
          </div>
          <div className="mt-8">
            <Pagination page={state.pagination.page} pages={state.pagination.pages}
              onChange={(p) => { updateParams({ page: String(p) }); window.scrollTo({ top: 0 }); }} />
          </div>
        </>
      )}
    </div>
  );
}
