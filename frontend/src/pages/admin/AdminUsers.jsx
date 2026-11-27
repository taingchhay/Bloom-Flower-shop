import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, Users } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import Price from '../../components/ui/Price';
import Skeleton from '../../components/ui/Skeleton';

/** Read-only customer list with real order totals. */
export default function AdminUsers() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ status: 'loading', users: [], pagination: null, error: null });

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const res = await api.get('/admin/users', { params: { search: query || undefined, page, limit: 20 } });
      setState({ status: 'ready', users: res.data.data, pagination: res.data.pagination, error: null });
    } catch (err) {
      setState({ status: 'error', users: [], pagination: null, error: errorMessage(err) });
    }
  }, [query, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">Customers</h1>
        <p className="mt-1 text-gray-600">Who buys from you. Totals count paid, non-cancelled orders.</p>
      </header>

      <div className="relative max-w-sm">
        <label htmlFor="user-search" className="sr-only">Search customers</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
        <input id="user-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or phone"
          className="h-11 w-full rounded-control border border-gray-300 bg-white pl-9 pr-3 text-sm focus:border-blush-600 focus:outline-none focus:ring-2 focus:ring-blush-600/40" />
      </div>

      {state.status === 'error' ? (
        <EmptyState icon={RefreshCw} title="Could not load customers" message={state.error} action={<Button onClick={load}>Try again</Button>} />
      ) : state.status === 'loading' && !state.pagination ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : state.users.length === 0 ? (
        <Card><EmptyState icon={Users} title={query ? 'No customers match' : 'No customers yet'} /></Card>
      ) : (
        <>
          <Card padded={false} className="hidden overflow-hidden md:block">
            <div className="max-h-[70vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-gray-50 text-gray-700 shadow-[inset_0_-1px_0] shadow-gray-200">
                  <tr>
                    {['Customer', 'Phone', 'Joined', 'Orders', 'Total spent', 'Last order'].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {state.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3"><p className="font-medium">{u.username}</p><a href={`mailto:${u.email}`} className="tap text-gray-600 hover:underline">{u.email}</a></td>
                      <td className="px-4 py-3 text-gray-700">{u.phone || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3 tabular-nums">{u.orderCount}</td>
                      <td className="px-4 py-3"><Price amount={u.totalSpent} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">{u.lastOrderAt ? formatDate(u.lastOrderAt) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <ul className="space-y-3 md:hidden">
            {state.users.map((u) => (
              <Card as="li" key={u.id} className="text-sm">
                <p className="truncate font-semibold">{u.username}</p>
                <p className="text-gray-600">{u.email}{u.phone && ` · ${u.phone}`}</p>
                <p className="mt-2 text-gray-700">{u.orderCount} orders · <Price amount={u.totalSpent} /> · joined {formatDate(u.createdAt)}</p>
              </Card>
            ))}
          </ul>
          <Pagination page={state.pagination.page} pages={state.pagination.pages} total={state.pagination.total} label="customers" onChange={setPage} />
        </>
      )}
    </div>
  );
}
