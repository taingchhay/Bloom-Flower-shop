import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, RefreshCw, ShoppingBag, Truck, Wallet } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { formatDate, orderNumber, pluralize } from '../../lib/format';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/ui/Badge';
import OrderStatusTracker from '../../components/user/OrderStatusTracker';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Price from '../../components/ui/Price';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';

function StatCard({ icon: Icon, label, value }) {
  return (
    <Card className="flex items-center gap-4">
      <div className="rounded-full bg-blush-50 p-3"><Icon className="h-5 w-5 text-blush-700" aria-hidden="true" /></div>
      <div>
        <p className="text-sm text-gray-600">{label}</p>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { money } = useStore();
  const [state, setState] = useState({ status: 'loading', summary: null, orders: [], error: null });

  const load = useCallback(async () => {
    try {
      const [summary, recent] = await Promise.all([api.get('/me/summary'), api.get('/orders/recent')]);
      setState({ status: 'ready', summary: summary.data.data, orders: recent.data.data, error: null });
    } catch (err) {
      setState({ status: 'error', summary: null, orders: [], error: errorMessage(err) });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (state.status === 'error') {
    return <EmptyState icon={RefreshCw} title="We couldn’t load your dashboard" message={state.error} action={<Button onClick={load}>Try again</Button>} />;
  }

  const s = state.summary;
  const latest = s?.latestActiveOrder;
  const name = s?.username || user?.username;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="break-words text-2xl sm:text-3xl">{name ? `Hello, ${name}` : 'Your account'}</h1>
        <p className="mt-1 text-gray-600">
          Your cart, orders and deliveries at a glance. <Link to="/account" className="link">Account settings</Link>
        </p>
      </header>

      {state.status === 'loading' ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 rounded-card" />)}</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={ShoppingBag} label="Items in cart" value={s.cartItemCount} />
          <StatCard icon={Wallet} label="Cart value" value={money(s.cartValue)} />
          <StatCard icon={Truck} label="Active orders" value={s.activeOrders} />
          <StatCard icon={Package} label="Total spent" value={money(s.totalSpent)} />
        </div>
      )}

      {state.status === 'ready' && (
        <Card>
          <h2 className="text-lg">Your latest order</h2>
          {latest ? (
            <div className="mt-4 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link to={`/orders/${latest.id}`} className="tap font-semibold hover:underline">Order {orderNumber(latest.id)}</Link>
                  <p className="text-sm text-gray-600">
                    {pluralize(latest.OrderItems.length, 'item')} · {latest.fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery'} {formatDate(latest.deliveryDate)}
                  </p>
                </div>
                <PaymentStatusBadge status={latest.paymentStatus} />
              </div>
              <OrderStatusTracker status={latest.orderStatus} fulfillmentMethod={latest.fulfillmentMethod} />
            </div>
          ) : (
            <EmptyState icon={Truck} title="No active orders" message="Ready to send someone flowers?" action={<Button to="/shop">Shop flowers</Button>} className="py-8" />
          )}
        </Card>
      )}

      {state.status === 'ready' && state.orders.length > 0 && (
        <Card padded={false}>
          <div className="flex items-center justify-between px-5 py-4 sm:px-6">
            <h2 className="text-lg">Recent orders</h2>
            <Link to="/orders" className="link tap text-sm">View all</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-y border-gray-200 bg-gray-50 text-gray-700">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold sm:px-6">Order</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Date</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Items</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Total</th>
                  <th scope="col" className="px-5 py-3 font-semibold sm:px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {state.orders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-5 py-3 sm:px-6"><Link to={`/orders/${order.id}`} className="tap font-medium text-ink hover:underline">{orderNumber(order.id)}</Link></td>
                    <td className="whitespace-nowrap px-3 py-3 text-gray-700">{formatDate(order.createdAt)}</td>
                    <td className="px-3 py-3 text-gray-700">{pluralize(order.OrderItems?.length || 0, 'item')}</td>
                    <td className="px-3 py-3"><Price amount={order.total} /></td>
                    <td className="px-5 py-3 sm:px-6"><OrderStatusBadge status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
