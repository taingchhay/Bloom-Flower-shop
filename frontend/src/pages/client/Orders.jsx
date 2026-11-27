import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Package, RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { formatDate, formatSlot, orderNumber, pluralize } from '../../lib/format';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/ui/Badge';
import FlowerImage from '../../components/ui/FlowerImage';
import Price from '../../components/ui/Price';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function Orders() {
  const navigate = useNavigate();
  const { refresh } = useCart();
  const { config } = useStore();
  const [state, setState] = useState({ status: 'loading', orders: [], error: null });
  const [reordering, setReordering] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/orders');
      setState({ status: 'ready', orders: res.data.data, error: null });
    } catch (err) {
      setState({ status: 'error', orders: [], error: errorMessage(err) });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const reorder = async (order) => {
    setReordering(order.id);
    try {
      const res = await api.post(`/orders/${order.id}/reorder`);
      const { added, skipped } = res.data.data;
      await refresh();
      if (skipped.length) toast.info(`Not available any more: ${skipped.join(', ')}`);
      if (added.length) {
        toast.success(`${pluralize(added.length, 'item')} added to your cart`);
        navigate('/cart');
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setReordering(null);
    }
  };

  if (state.status === 'loading') return <LoadingSpinner label="Loading your orders…" />;
  if (state.status === 'error') return <EmptyState icon={RefreshCw} title="We couldn’t load your orders" message={state.error} action={<Button onClick={load}>Try again</Button>} />;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">My orders</h1>
          <p className="mt-1 text-gray-600">Track and reorder your flowers.</p>
        </div>
        {config?.contactEmail && <a href={`mailto:${config.contactEmail}`} className="link tap text-sm">Contact support</a>}
      </div>

      {state.orders.length === 0 ? (
        <Card><EmptyState icon={Package} title="No orders yet" message="When you place an order it will appear here." action={<Button to="/shop">Start shopping</Button>} /></Card>
      ) : (
        <ul className="space-y-4">
          {state.orders.map((order) => {
            const items = order.OrderItems || [];
            return (
              <Card as="li" key={order.id} padded={false}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-4 sm:px-6">
                  <div>
                    <Link to={`/orders/${order.id}`} className="tap font-semibold text-ink hover:underline">Order {orderNumber(order.id)}</Link>
                    <p className="text-sm text-gray-600">
                      Placed {formatDate(order.createdAt)} · {order.fulfillmentMethod === 'pickup' ? 'Pickup' : 'Delivery'} {formatDate(order.deliveryDate)}{order.deliverySlot && `, ${formatSlot(order.deliverySlot)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <OrderStatusBadge status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} />
                    {order.orderStatus !== 'cancelled' && <PaymentStatusBadge status={order.paymentStatus} />}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
                  <div className="flex -space-x-3">
                    {items.slice(0, 4).map((item) => (
                      <FlowerImage key={item.id} src={item.flowerImage || item.Flower?.image} alt={item.flowerName || 'Flower'}
                        className="w-12 rounded-control border-2 border-white" compact />
                    ))}
                  </div>
                  <p className="min-w-0 flex-1 text-sm text-gray-700">
                    {items.map((i) => `${i.quantity}× ${i.flowerName || i.Flower?.name || 'Item'}`).join(', ')}
                  </p>
                  <Price amount={order.total} className="font-semibold" />
                  <div className="flex w-full gap-2 sm:w-auto">
                    <Button variant="secondary" size="sm" to={`/orders/${order.id}`}>Details</Button>
                    {['delivered', 'cancelled'].includes(order.orderStatus) && (
                      <Button size="sm" loading={reordering === order.id} onClick={() => reorder(order)}>Reorder</Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </ul>
      )}
    </div>
  );
}
