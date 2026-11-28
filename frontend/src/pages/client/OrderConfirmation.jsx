import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowLeft, CheckCircle2, RefreshCw, SearchX } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import api, { errorMessage } from '../../lib/api';
import { formatAddress, formatDate, formatDateTime, formatSlot, orderNumber } from '../../lib/format';
import { useStore } from '../../context/StoreContext';
import { OrderStatusBadge, PaymentStatusBadge } from '../../components/ui/Badge';
import OrderStatusTracker from '../../components/user/OrderStatusTracker';
import FlowerImage from '../../components/ui/FlowerImage';
import Price from '../../components/ui/Price';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { Input } from '../../components/ui/Field';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import OrderTimeline from '../../components/user/OrderTimeline';

/** Order confirmation (after checkout, ?placed=1) and order detail page. */
export default function OrderConfirmation() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const justPlaced = params.get('placed') === '1';
  const { config } = useStore();
  const [state, setState] = useState({ status: 'loading', order: null, error: null });
  const [reference, setReference] = useState('');
  const [savingRef, setSavingRef] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { refresh: refreshCart } = useCart();

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/orders/${id}`);
      setState({ status: 'ready', order: res.data.data, error: null });
    } catch (err) {
      setState({ status: err.response?.status === 404 ? 'missing' : 'error', order: null, error: errorMessage(err) });
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (state.status === 'loading') return <LoadingSpinner />;
  if (state.status === 'missing') return <EmptyState icon={SearchX} title="Order not found" action={<Button to="/orders">Your orders</Button>} />;
  if (state.status === 'error') return <EmptyState icon={RefreshCw} title="We couldn’t load this order" message={state.error} action={<Button onClick={load}>Try again</Button>} />;

  const { order } = state;
  const address = order.addressSnapshot;
  const isPickup = order.fulfillmentMethod === 'pickup';

  // Mirrors the server rule: unpaid and not yet being prepared
  const canCancel = order.paymentStatus === 'pending' && ['placed', 'confirmed'].includes(order.orderStatus);

  const cancelOrder = async () => {
    setCancelling(true);
    try {
      const res = await api.post(`/orders/${order.id}/cancel`);
      setState((s) => ({ ...s, order: res.data.data }));
      toast.success('Your order has been cancelled');
      refreshCart();
      setConfirmCancel(false);
    } catch (err) {
      toast.error(errorMessage(err));
      load();
    } finally {
      setCancelling(false);
    }
  };

  const saveReference = async (e) => {
    e.preventDefault();
    setSavingRef(true);
    try {
      const res = await api.patch(`/orders/${order.id}/payment-reference`, { paymentReference: reference });
      setState((s) => ({ ...s, order: { ...s.order, paymentReference: res.data.data.paymentReference } }));
      toast.success('Reference saved');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingRef(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/orders" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-gray-700 hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All orders
      </Link>

      {justPlaced && order.orderStatus !== 'cancelled' && (
        <Card className="border-leaf-200 bg-leaf-50">
          <div className="flex gap-3">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-leaf-700" aria-hidden="true" />
            <div>
              <h1 className="text-xl">Thank you — your order is placed</h1>
              <p className="mt-1 text-sm text-leaf-900">
                Order {orderNumber(order.id)} is <strong>awaiting payment verification</strong>. We’ll check your transfer and confirm the order.
              </p>
              <h2 className="mt-4 font-sans text-sm font-semibold text-leaf-900">What happens next</h2>
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-leaf-900">
                <li>We verify your payment and confirm the order.</li>
                <li>Our florists prepare your flowers{order.cardMessage ? ' and print your card' : ''}.</li>
                <li>{isPickup ? 'Collect them in store' : 'We deliver them'} on {formatDate(order.deliveryDate, { dateStyle: 'full' })}, {formatSlot(order.deliverySlot)}.</li>
              </ol>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {justPlaced && order.orderStatus !== 'cancelled'
              ? <h2 className="text-xl">Order {orderNumber(order.id)}</h2>
              : <h1 className="text-xl">Order {orderNumber(order.id)}</h1>}
            <p className="text-sm text-gray-600">Placed {formatDateTime(order.createdAt)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <OrderStatusBadge status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} />
            {!(order.orderStatus === 'cancelled' && order.paymentStatus === 'pending') && <PaymentStatusBadge status={order.paymentStatus} />}
          </div>
        </div>
        <div className="mt-6"><OrderStatusTracker status={order.orderStatus} fulfillmentMethod={order.fulfillmentMethod} /></div>
        <OrderTimeline order={order} className="mt-6 border-t border-gray-200 pt-4" />
        {canCancel && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4">
            <p className="text-sm text-gray-600">You can cancel until your payment is confirmed.</p>
            <Button variant="secondary" onClick={() => setConfirmCancel(true)}>Cancel order</Button>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-lg">Items</h2>
        <ul className="mt-3 divide-y divide-gray-200">
          {order.OrderItems.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3">
              <FlowerImage src={item.flowerImage || item.Flower?.image} alt={item.flowerName || item.Flower?.name || 'Flower'} className="w-14 shrink-0 rounded-control" compact />
              <div className="flex-1 text-sm">
                <p className="font-semibold">{item.flowerName || item.Flower?.name || 'Item'}</p>
                <p className="text-gray-600">{item.quantity} × <Price amount={item.unitPrice} /></p>
              </div>
              <Price amount={item.totalPrice} className="text-sm font-semibold" />
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-gray-200 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-gray-700">Subtotal</dt><dd><Price amount={order.subtotal} /></dd></div>
          <div className="flex justify-between"><dt className="text-gray-700">{isPickup ? 'Pickup' : 'Delivery'}</dt><dd><Price amount={order.shippingFee} /></dd></div>
          <div className="flex justify-between"><dt className="text-gray-700">Tax</dt><dd><Price amount={order.tax} /></dd></div>
          <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd><Price amount={order.total} /></dd></div>
        </dl>
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        <Card>
          <h2 className="text-lg">{isPickup ? 'Pickup' : 'Delivery'}</h2>
          <p className="mt-2 text-sm text-gray-700">{formatDate(order.deliveryDate, { dateStyle: 'full' })}<br />{formatSlot(order.deliverySlot)}</p>
          {isPickup ? (
            <p className="mt-2 text-sm text-gray-700">Pickup in store{config?.address && ` — ${config.address}`}</p>
          ) : address && (
            <p className="mt-2 text-sm text-gray-700">
              {address.recipientName && <>For {address.recipientName}{address.recipientPhone && ` · ${address.recipientPhone}`}<br /></>}
              {formatAddress(address)}
            </p>
          )}
          {order.cardMessage && (
            <blockquote className="mt-4 border-l-2 border-blush-300 pl-3 text-sm italic text-gray-700">“{order.cardMessage}”</blockquote>
          )}
        </Card>
        <Card>
          <h2 className="text-lg">Payment</h2>
          <p className="mt-2 text-sm text-gray-700">QR bank transfer · <PaymentStatusBadge status={order.paymentStatus} /></p>
          {order.paymentReference && <p className="mt-2 text-sm text-gray-700">Reference: <span className="font-mono">{order.paymentReference}</span></p>}
          {order.paymentStatus === 'pending' && order.orderStatus !== 'cancelled' && !order.paymentReference && (
            <form onSubmit={saveReference} className="mt-4 space-y-3">
              <Input label="Add a transaction reference" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} required />
              <Button type="submit" size="sm" variant="secondary" loading={savingRef}>Save reference</Button>
            </form>
          )}
          {config?.contactEmail && (
            <p className="mt-4 text-sm text-gray-600">Questions? <a className="link" href={`mailto:${config.contactEmail}?subject=Order ${orderNumber(order.id)}`}>Email us</a></p>
          )}
        </Card>
      </div>

      <ConfirmDialog open={confirmCancel} title={`Cancel order ${orderNumber(order.id)}?`}
        message="Your order will be cancelled and you’ll get a confirmation email. If you already sent a payment, contact us and we’ll refund it."
        confirmLabel="Cancel order" cancelLabel="Keep order" loading={cancelling}
        onCancel={() => setConfirmCancel(false)} onConfirm={cancelOrder} />
    </div>
  );
}
