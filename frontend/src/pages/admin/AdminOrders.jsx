import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowUpDown, Package, RefreshCw, Search } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { ORDER_FLOW, orderStatusLabel, PAYMENT_STATUS_LABELS } from '../../lib/constants';
import { formatAddress, formatDate, formatDateTime, formatSlot, orderNumber, pluralize } from '../../lib/format';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import Price from '../../components/ui/Price';
import Skeleton from '../../components/ui/Skeleton';
import { Textarea } from '../../components/ui/Field';

const STATUS_CHIPS = [{ value: '', label: 'All' }, ...[...ORDER_FLOW, 'cancelled'].map((s) => ({ value: s, label: orderStatusLabel(s) }))];
const NEEDS = { payment: 'Awaiting payment verification', fulfilment: 'Paid, not yet out' };

function itemSummary(order) {
  return (order.OrderItems || []).map((i) => `${i.quantity}× ${i.flowerName || i.Flower?.name || 'Item'}`).join(', ');
}

function OrderDrawer({ order, onClose, onUpdated }) {
  const [busy, setBusy] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  if (!order) return null;

  const isPickup = order.fulfillmentMethod === 'pickup';
  const address = order.addressSnapshot;
  const nextStatus = ORDER_FLOW[ORDER_FLOW.indexOf(order.orderStatus) + 1];
  const final = ['delivered', 'cancelled'].includes(order.orderStatus);

  const run = async (key, request, message) => {
    setBusy(key);
    try {
      const res = await request();
      toast.success(message);
      onUpdated(res.data.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const setStatus = (status, reason) => run(status, () => api.patch(`/admin/orders/${order.id}/status`, { status, reason }), `Order marked “${orderStatusLabel(status, order.fulfillmentMethod)}”`);
  const setPayment = (paymentStatus) => run(paymentStatus, () => api.patch(`/admin/orders/${order.id}/payment-status`, { paymentStatus }), `Payment marked ${PAYMENT_STATUS_LABELS[paymentStatus].toLowerCase()}`);

  return (
    <>
      <Modal open onClose={onClose} variant="drawer" size="lg" title={`Order ${orderNumber(order.id)}`}
        description={`Placed ${formatDateTime(order.createdAt)}`}
        footer={!final && (
          <>
            <Button variant="ghost" className="mr-auto text-red-700" onClick={() => setConfirmCancel(true)}>Cancel order</Button>
            {order.paymentStatus !== 'completed' && (
              <Button variant="success" loading={busy === 'completed'} onClick={() => setPayment('completed')}>Mark paid</Button>
            )}
            {nextStatus && (order.paymentStatus === 'completed' || nextStatus !== 'confirmed') && (
              <Button loading={busy === nextStatus} onClick={() => setStatus(nextStatus)}>
                Mark “{orderStatusLabel(nextStatus, order.fulfillmentMethod)}”
              </Button>
            )}
          </>
        )}>
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap gap-2">
            <OrderStatusBadge status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>

          <section>
            <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Items</h3>
            <table className="mt-2 w-full">
              <tbody className="divide-y divide-gray-200">
                {order.OrderItems.map((i) => (
                  <tr key={i.id}>
                    <td className="py-2">{i.flowerName || i.Flower?.name}</td>
                    <td className="py-2 text-right text-gray-600">{i.quantity} × <Price amount={i.unitPrice} /></td>
                    <td className="py-2 text-right font-medium"><Price amount={i.totalPrice} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-3 space-y-1 border-t border-gray-200 pt-3">
              <div className="flex justify-between"><dt className="text-gray-600">Subtotal</dt><dd><Price amount={order.subtotal} /></dd></div>
              <div className="flex justify-between"><dt className="text-gray-600">{isPickup ? 'Pickup' : 'Delivery'}</dt><dd><Price amount={order.shippingFee} /></dd></div>
              <div className="flex justify-between"><dt className="text-gray-600">Tax</dt><dd><Price amount={order.tax} /></dd></div>
              <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd><Price amount={order.total} /></dd></div>
            </dl>
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">{isPickup ? 'Pickup' : 'Delivery'}</h3>
              <p className="mt-1">{formatDate(order.deliveryDate, { dateStyle: 'full' })}<br />{formatSlot(order.deliverySlot)}</p>
              {isPickup ? <p className="mt-1 text-gray-700">Pickup in store</p> : address && (
                <p className="mt-1 text-gray-700">
                  {address.recipientName && <><strong>{address.recipientName}</strong>{address.recipientPhone && ` · ${address.recipientPhone}`}<br /></>}
                  {formatAddress(address)}
                </p>
              )}
            </div>
            <div>
              <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Customer</h3>
              <p className="mt-1">{order.User?.username}<br /><a className="link" href={`mailto:${order.User?.email}`}>{order.User?.email}</a>{order.User?.phone && <><br />{order.User.phone}</>}</p>
            </div>
          </section>

          <section>
            <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Payment</h3>
            <p className="mt-1">QR bank transfer · reference: {order.paymentReference ? <span className="font-mono">{order.paymentReference}</span> : <span className="text-gray-600">none given</span>}</p>
            {order.paidAt && <p className="text-gray-700">Paid {formatDateTime(order.paidAt)}</p>}
            {order.paymentStatus === 'pending' && !final && (
              <button type="button" className="mt-2 text-sm font-medium text-red-700 hover:underline" onClick={() => setPayment('failed')}>Mark payment as failed</button>
            )}
          </section>

          {order.cardMessage && (
            <section>
              <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Card message (print)</h3>
              <blockquote className="mt-2 whitespace-pre-wrap rounded-control border border-blush-200 bg-blush-50 p-4 font-display text-base">{order.cardMessage}</blockquote>
            </section>
          )}

          <section>
            <h3 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Timeline</h3>
            <ul className="mt-1 space-y-0.5 text-gray-700">
              <li>Placed: {formatDateTime(order.createdAt)}</li>
              {order.paidAt && <li>Paid: {formatDateTime(order.paidAt)}</li>}
              {order.shippedAt && <li>{isPickup ? 'Ready' : 'Out for delivery'}: {formatDateTime(order.shippedAt)}</li>}
              {order.deliveredAt && <li>{isPickup ? 'Picked up' : 'Delivered'}: {formatDateTime(order.deliveredAt)}</li>}
              {order.cancelledAt && <li>Cancelled: {formatDateTime(order.cancelledAt)}{order.cancelledBy && ` by ${order.cancelledBy}`}{order.cancelReason && ` — “${order.cancelReason}”`}</li>}
            </ul>
          </section>
        </div>
      </Modal>
      <ConfirmDialog open={confirmCancel} title={`Cancel order ${orderNumber(order.id)}?`}
        message="The order will be cancelled, its items returned to stock, and the customer emailed. This cannot be undone."
        confirmLabel="Cancel order" cancelLabel="Keep order" loading={busy === 'cancelled'}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={async () => { await setStatus('cancelled', cancelReason.trim() || undefined); setConfirmCancel(false); }}>
        <Textarea label="Reason (optional, included in the customer’s email)" rows={2} maxLength={255}
          value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}

export default function AdminOrders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const paymentStatus = params.get('paymentStatus') || '';
  const needs = params.get('needs') || '';
  const search = params.get('search') || '';
  const page = Number(params.get('page')) || 1;
  const openId = Number(params.get('order')) || null;

  const [searchInput, setSearchInput] = useState(search);
  const [state, setState] = useState({ status: 'loading', orders: [], pagination: null, error: null });
  const [selected, setSelected] = useState(null);
  const [sortBy, setSortBy] = useState({ key: 'date', dir: 'desc' });

  const update = useCallback((changes) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      if (!('page' in changes) && !('order' in changes)) next.delete('page');
      return next;
    });
  }, [setParams]);

  useEffect(() => {
    if (searchInput === search) return undefined;
    const t = setTimeout(() => update({ search: searchInput.trim() }), 350);
    return () => clearTimeout(t);
  }, [searchInput, search, update]);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const res = await api.get('/admin/orders', { params: { status: status || undefined, paymentStatus: paymentStatus || undefined, needs: needs || undefined, search: search || undefined, page, limit: 20 } });
      setState({ status: 'ready', orders: res.data.data, pagination: res.data.pagination, error: null });
    } catch (err) {
      setState({ status: 'error', orders: [], pagination: null, error: errorMessage(err) });
    }
  }, [status, paymentStatus, needs, search, page]);

  useEffect(() => { load(); }, [load]);

  // Deep link from the dashboard: /admin/orders?order=123
  useEffect(() => {
    if (!openId) { setSelected(null); return; }
    const found = state.orders.find((o) => o.id === openId);
    if (found) setSelected(found);
    else api.get(`/admin/orders/${openId}`).then((res) => setSelected(res.data.data)).catch(() => toast.error('Order not found'));
  }, [openId, state.orders]);

  const sorted = useMemo(() => {
    const list = [...state.orders];
    const val = (o) => (sortBy.key === 'total' ? Number(o.total) : sortBy.key === 'delivery' ? o.deliveryDate || '' : o.createdAt);
    list.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * (sortBy.dir === 'asc' ? 1 : -1));
    return list;
  }, [state.orders, sortBy]);

  const toggleSort = (key) => setSortBy((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));
  const SortHeader = ({ k, children }) => (
    <th scope="col" className="px-3 py-3 font-semibold" aria-sort={sortBy.key === k ? (sortBy.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => toggleSort(k)} className="inline-flex min-h-11 items-center gap-1 hover:text-ink">{children}<ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" /></button>
    </th>
  );

  const open = (order) => update({ order: String(order.id) });
  const chip = (active) => `inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-3 text-sm font-medium ${active ? 'border-blush-600 bg-blush-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'}`;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl">Orders</h1>
        <p className="mt-1 text-gray-600">Verify payments and move orders through preparation and delivery.</p>
      </header>

      {needs && (
        <div className="flex items-center justify-between rounded-control bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Showing: {NEEDS[needs]}
          <button type="button" className="font-semibold underline" onClick={() => update({ needs: '' })}>Show all</button>
        </div>
      )}

      <Card className="space-y-4">
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Order status">
          {STATUS_CHIPS.map((c) => (
            <button key={c.value} type="button" className={chip(status === c.value)} aria-pressed={status === c.value} onClick={() => update({ status: c.value })}>{c.label}</button>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="order-search" className="sr-only">Search orders</label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input id="order-search" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Order #, customer name or email"
              className="h-11 w-full rounded-control border border-gray-300 pl-9 pr-3 text-sm focus:border-blush-600 focus:outline-none focus:ring-2 focus:ring-blush-600/40" />
          </div>
          <label htmlFor="payment-filter" className="sr-only">Payment status</label>
          <select id="payment-filter" value={paymentStatus} onChange={(e) => update({ paymentStatus: e.target.value })}
            className="h-11 rounded-control border border-gray-300 bg-white px-3 text-sm">
            <option value="">All payments</option>
            {Object.entries(PAYMENT_STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </Card>

      {state.status === 'error' ? (
        <EmptyState icon={RefreshCw} title="Could not load orders" message={state.error} action={<Button onClick={load}>Try again</Button>} />
      ) : state.status === 'loading' && !state.pagination ? (
        <div className="space-y-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : sorted.length === 0 ? (
        <Card><EmptyState icon={Package} title="No orders found" message="Try a different filter or search." /></Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card padded={false} className="hidden overflow-hidden md:block">
            <div className="max-h-[70vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 bg-gray-50 text-gray-700 shadow-[inset_0_-1px_0] shadow-gray-200">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Order</th>
                    <th scope="col" className="px-3 py-3 font-semibold">Customer</th>
                    <SortHeader k="date">Placed</SortHeader>
                    <SortHeader k="delivery">Delivery</SortHeader>
                    <th scope="col" className="px-3 py-3 font-semibold">Items</th>
                    <SortHeader k="total">Total</SortHeader>
                    <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {sorted.map((order) => (
                    <tr key={order.id} onClick={() => open(order)} className="cursor-pointer hover:bg-blush-50/50">
                      <td className="px-4 py-3">
                        <button type="button" onClick={(e) => { e.stopPropagation(); open(order); }} className="tap font-semibold text-blush-700 hover:underline">{orderNumber(order.id)}</button>
                      </td>
                      <td className="px-3 py-3"><p className="font-medium">{order.User?.username}</p><p className="text-gray-600">{order.User?.email}</p></td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-700">{formatDate(order.createdAt)}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-gray-700">{formatDate(order.deliveryDate)}<br /><span className="text-xs">{order.fulfillmentMethod === 'pickup' ? 'Pickup' : formatSlot(order.deliverySlot)}</span></td>
                      <td className="max-w-xs px-3 py-3 text-gray-700"><p className="truncate" title={itemSummary(order)}>{itemSummary(order)}</p></td>
                      <td className="px-3 py-3 font-medium"><Price amount={order.total} /></td>
                      <td className="px-3 py-3"><OrderStatusBadge status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} /></td>
                      <td className="px-4 py-3"><PaymentStatusBadge status={order.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {sorted.map((order) => (
              <li key={order.id}>
                <button type="button" onClick={() => open(order)} className="w-full rounded-card border border-gray-200 bg-white p-4 text-left shadow-soft">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{orderNumber(order.id)}</span>
                    <Price amount={order.total} className="font-semibold" />
                  </div>
                  <p className="mt-1 truncate text-sm text-gray-700">{order.User?.username} · {pluralize(order.OrderItems?.length || 0, 'item')}</p>
                  <p className="text-sm text-gray-600">Delivery {formatDate(order.deliveryDate)}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <OrderStatusBadge status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} />
                    <PaymentStatusBadge status={order.paymentStatus} />
                  </div>
                </button>
              </li>
            ))}
          </ul>

          <Pagination page={state.pagination.page} pages={state.pagination.pages} total={state.pagination.total} label="orders"
            onChange={(p) => update({ page: String(p) })} />
        </>
      )}

      {selected && (
        <OrderDrawer key={selected.id} order={selected}
          onClose={() => update({ order: '' })}
          onUpdated={(updated) => {
            setSelected(updated);
            setState((s) => ({ ...s, orders: s.orders.map((o) => (o.id === updated.id ? updated : o)) }));
          }} />
      )}
    </div>
  );
}
