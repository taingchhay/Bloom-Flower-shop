import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CreditCard, Info, PackageCheck, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { CATEGORY_LABELS } from '../../lib/constants';
import { formatDate, formatPercent, orderNumber } from '../../lib/format';
import { useStore } from '../../context/StoreContext';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import Price from '../../components/ui/Price';
import EmailDeliveryPanel from '../../components/admin/EmailDeliveryPanel';

const RANGES = [['7d', '7 days'], ['30d', '30 days'], ['90d', '90 days']];

const DEFINITIONS = {
  revenue: 'Sum of order totals where payment is completed and the order is not cancelled, placed in this period.',
  orders: 'Number of orders placed in this period, excluding cancelled orders (paid or not).',
  aov: 'Revenue ÷ number of paid, non-cancelled orders in this period.',
  newCustomers: 'Customer accounts created in this period.',
  repeat: 'All time: customers with 2+ paid orders ÷ customers with at least 1 paid order.',
};

function InfoTip({ id, text }) {
  return (
    <span className="group relative inline-flex">
      <button type="button" aria-describedby={id} aria-label="What does this mean?" className="-m-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:text-ink">
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span id={id} role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 hidden w-60 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-control bg-ink px-3 py-2 text-xs font-normal leading-snug text-white shadow-lift group-focus-within:block group-hover:block">
        {text}
      </span>
    </span>
  );
}

function Kpi({ label, value, change, tip, tipId, rangeLabel }) {
  const up = change > 0;
  return (
    <Card>
      <p className="flex items-center gap-1 text-sm font-medium text-gray-600">{label}<InfoTip id={tipId} text={tip} /></p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 flex items-center gap-1 text-xs text-gray-600">
        {change === null || change === undefined ? (
          <span>— no data for the previous {rangeLabel}</span>
        ) : (
          <>
            {up ? <TrendingUp className="h-3.5 w-3.5 text-leaf-700" aria-hidden="true" /> : change < 0 ? <TrendingDown className="h-3.5 w-3.5 text-red-700" aria-hidden="true" /> : null}
            <span className={up ? 'font-semibold text-leaf-700' : change < 0 ? 'font-semibold text-red-700' : ''}>{formatPercent(change)}</span>
            <span>vs previous {rangeLabel}</span>
          </>
        )}
      </p>
    </Card>
  );
}

/** Single-series column chart: one hue, hairline grid, hover/focus tooltip, table view. */
function DailyRevenueChart({ data, money }) {
  const [active, setActive] = useState(null);
  const max = Math.max(...data.map((d) => d.revenue), 0);
  const niceMax = max <= 0 ? 1 : (() => {
    const pow = 10 ** Math.floor(Math.log10(max));
    return Math.ceil(max / pow) * pow;
  })();
  const ticks = [niceMax, niceMax / 2, 0];
  const compact = (v) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  const labelEvery = Math.ceil(data.length / 6);

  return (
    <div>
      <div className="relative flex h-48 gap-2">
        <div className="flex w-10 flex-col justify-between text-right text-xs tabular-nums text-gray-600" aria-hidden="true">
          {ticks.map((t) => <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">{compact(t)}</span>)}
        </div>
        <div className="relative flex-1">
          {ticks.map((t, i) => (
            <div key={t} className="absolute inset-x-0 border-t border-gray-200" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }} aria-hidden="true" />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]" role="list" aria-label="Revenue per day">
            {data.map((d, i) => (
              <div key={d.date} role="listitem" tabIndex={0}
                aria-label={`${formatDate(d.date)}: ${money(d.revenue)}`}
                onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                className="relative flex h-full flex-1 items-end justify-center focus:outline-none">
                <div className={`w-full max-w-[24px] rounded-t-[4px] ${active === i ? 'bg-blush-700' : 'bg-blush-600'}`}
                  style={{ height: `${(d.revenue / niceMax) * 100}%`, minHeight: d.revenue > 0 ? 2 : 0 }} />
                {active === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-control bg-ink px-2.5 py-1.5 text-xs text-white shadow-lift">
                    <span className="block text-gray-300">{formatDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    <span className="font-semibold">{money(d.revenue)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="relative ml-12 mt-2 h-4 text-xs text-gray-600" aria-hidden="true">
        {data.map((d, i) => (i % labelEvery === 0 ? (
          <span key={d.date} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / data.length) * 100}%` }}>
            {formatDate(d.date, { month: 'short', day: 'numeric' })}
          </span>
        ) : null))}
      </div>
      <details className="mt-4 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-leaf-700">View as table</summary>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left">
            <thead><tr className="text-gray-600"><th scope="col" className="py-1">Date</th><th scope="col" className="py-1 text-right">Revenue</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((d) => <tr key={d.date}><td className="py-1">{formatDate(d.date)}</td><td className="py-1 text-right tabular-nums">{money(d.revenue)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function BarList({ rows, money }) {
  const max = Math.max(...rows.map((r) => r.value), 0) || 1;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="truncate text-gray-800">{r.label}</span>
            <span className="tabular-nums text-gray-700">{r.extra && <span className="mr-2 text-gray-600">{r.extra}</span>}{money(r.value)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-gray-100" aria-hidden="true">
            <div className="h-2 rounded-full bg-blush-600" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function AttentionItem({ icon: Icon, count, label, to, tone }) {
  const tones = { warning: 'bg-amber-50 text-amber-900 border-amber-200', info: 'bg-sky-50 text-sky-900 border-sky-200', ok: 'bg-white text-gray-700 border-gray-200' };
  return (
    <Link to={to} className={`flex items-center gap-3 rounded-card border p-4 hover-lift ${count > 0 ? tones[tone] : tones.ok}`}>
      <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-xl font-semibold tabular-nums">{count}</p>
        <p className="text-sm">{label}</p>
      </div>
    </Link>
  );
}

export default function AdminDashboard() {
  const { money } = useStore();
  const [range, setRange] = useState('30d');
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const res = await api.get('/admin/stats', { params: { range } });
      setState({ status: 'ready', data: res.data.data, error: null });
    } catch (err) {
      setState({ status: 'error', data: null, error: errorMessage(err) });
    }
  }, [range]);

  useEffect(() => { load(); }, [load]);

  const rangeLabel = RANGES.find(([v]) => v === range)[1];
  const d = state.data;
  const hasPaid = d?.kpis.paidOrders > 0;

  const categoryRows = useMemo(() => (d?.revenueByCategory || []).map((c) => ({
    key: c.category, label: CATEGORY_LABELS[c.category] || c.category, value: c.revenue,
  })), [d]);

  const topRows = useMemo(() => (d?.topSellers || []).map((t) => ({
    key: t.flowerId ?? t.name, label: t.name, value: t.revenue, extra: `${t.units} sold`,
  })), [d]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Dashboard</h1>
          <p className="mt-1 text-gray-600">What needs doing, and how the shop is performing.</p>
        </div>
        <div className="inline-flex rounded-control border border-gray-300 bg-white p-0.5" role="group" aria-label="Date range">
          {RANGES.map(([v, l]) => (
            <button key={v} type="button" aria-pressed={range === v} onClick={() => setRange(v)}
              className={`min-h-11 rounded-[6px] px-3 text-sm font-medium ${range === v ? 'bg-blush-600 text-white' : 'text-gray-700 hover:bg-gray-100'}`}>{l}</button>
          ))}
        </div>
      </header>

      {state.status === 'error' ? (
        <EmptyState icon={RefreshCw} title="Could not load stats" message={state.error} action={<Button onClick={load}>Try again</Button>} />
      ) : !d ? (
        <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-card" />)}</div>
      ) : (
        <div className={`space-y-6 ${state.status === 'loading' ? 'opacity-60' : ''}`} aria-busy={state.status === 'loading'}>
          <section aria-labelledby="attention-heading">
            <h2 id="attention-heading" className="mb-3 font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Needs attention</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <AttentionItem icon={CreditCard} tone="warning" count={d.attention.pendingPayment} label="Payments to verify" to="/admin/orders?needs=payment" />
              <AttentionItem icon={PackageCheck} tone="info" count={d.attention.awaitingFulfilment} label="Paid orders to prepare / send" to="/admin/orders?needs=fulfilment" />
              <AttentionItem icon={AlertTriangle} tone="warning" count={d.attention.lowStock.length} label={`Low stock (≤ ${d.attention.lowStockThreshold})`} to="/admin/flowers" />
            </div>
            {d.attention.lowStock.length > 0 && (
              <p className="mt-3 text-sm text-gray-700">
                Restock: {d.attention.lowStock.slice(0, 6).map((f, i) => (
                  <span key={f.id}>{i > 0 && ', '}<Link to="/admin/flowers" className="link">{f.name}</Link> ({f.stock})</span>
                ))}{d.attention.lowStock.length > 6 && ` and ${d.attention.lowStock.length - 6} more`}
              </p>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-3" aria-label="Key figures">
            <Kpi label="Revenue" value={money(d.kpis.revenue.value)} change={d.kpis.revenue.change} tip={DEFINITIONS.revenue} tipId="tip-revenue" rangeLabel={rangeLabel} />
            <Kpi label="Orders" value={d.kpis.orders.value} change={d.kpis.orders.change} tip={DEFINITIONS.orders} tipId="tip-orders" rangeLabel={rangeLabel} />
            <Kpi label="Average order value" value={d.kpis.averageOrderValue.value === null ? '—' : money(d.kpis.averageOrderValue.value)}
              change={d.kpis.averageOrderValue.change} tip={DEFINITIONS.aov} tipId="tip-aov" rangeLabel={rangeLabel} />
          </section>

          {!hasPaid ? (
            <Card><EmptyState icon={CreditCard} title="No paid orders in this period yet"
              message="Revenue, top sellers and category charts appear here once orders are marked paid." className="py-8" /></Card>
          ) : (
            <>
              <Card>
                <h2 className="text-lg">Daily revenue</h2>
                <p className="mb-4 text-sm text-gray-600">Paid, non-cancelled orders · last {rangeLabel}</p>
                <DailyRevenueChart data={d.dailyRevenue} money={money} />
              </Card>
              <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
                <Card>
                  <h2 className="text-lg">Top sellers</h2>
                  <p className="mb-4 text-sm text-gray-600">By units sold · item revenue before delivery and tax</p>
                  <BarList rows={topRows} money={money} />
                </Card>
                <Card>
                  <h2 className="text-lg">Revenue by category</h2>
                  <p className="mb-4 text-sm text-gray-600">Item revenue before delivery and tax</p>
                  <BarList rows={categoryRows} money={money} />
                </Card>
              </div>
            </>
          )}

          <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
            <Card>
              <h2 className="text-lg">Customers</h2>
              <dl className="mt-4 space-y-4">
                <div>
                  <dt className="flex items-center gap-1 text-sm text-gray-600">New customers<InfoTip id="tip-new" text={DEFINITIONS.newCustomers} /></dt>
                  <dd className="text-xl font-semibold tabular-nums">{d.customers.newCustomers}
                    <span className="ml-2 text-xs font-normal text-gray-600">{d.customers.newCustomersChange === null ? '—' : formatPercent(d.customers.newCustomersChange)} vs previous</span></dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-sm text-gray-600">Repeat-customer rate<InfoTip id="tip-repeat" text={DEFINITIONS.repeat} /></dt>
                  <dd className="text-xl font-semibold tabular-nums">{d.customers.repeatRate === null ? '—' : `${d.customers.repeatRate}%`}
                    <span className="ml-2 text-xs font-normal text-gray-600">{d.customers.repeaters} of {d.customers.buyers} buyers</span></dd>
                </div>
              </dl>
            </Card>

            <Card padded={false} className="lg:col-span-2">
              <div className="flex items-center justify-between px-5 py-4 sm:px-6">
                <h2 className="text-lg">Recent orders</h2>
                <Link to="/admin/orders" className="link tap text-sm">All orders</Link>
              </div>
              {d.recentOrders.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-gray-600">No orders yet.</p>
              ) : (
                <ul className="divide-y divide-gray-200 border-t border-gray-200">
                  {d.recentOrders.map((o) => (
                    <li key={o.id}>
                      <Link to={`/admin/orders?order=${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm hover:bg-gray-50 sm:px-6">
                        <span className="w-16 font-semibold text-blush-700">{orderNumber(o.id)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{o.User?.username}</span>
                          <span className="block truncate text-gray-600">{o.OrderItems.map((i) => `${i.quantity}× ${i.flowerName}`).join(', ')}</span>
                        </span>
                        <Price amount={o.total} className="font-medium" />
                        <span className="flex gap-1"><OrderStatusBadge status={o.orderStatus} fulfillmentMethod={o.fulfillmentMethod} /><PaymentStatusBadge status={o.paymentStatus} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <EmailDeliveryPanel />
        </div>
      )}
    </div>
  );
}
