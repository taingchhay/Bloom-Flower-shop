import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { ArrowLeft, Minus, Plus, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import FlowerImage from '../../components/ui/FlowerImage';
import Price from '../../components/ui/Price';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import LoadingSpinner from '../../components/common/LoadingSpinner';

function UndoToast({ name, onUndo, closeToast }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{name} removed</span>
      <button type="button" className="font-semibold text-leaf-700 underline" onClick={() => { onUndo(); closeToast(); }}>Undo</button>
    </div>
  );
}

function CartLine({ item, busy, onQuantity, onRemove }) {
  const { flower } = item;
  const max = Math.min(flower?.stock ?? 0, 99);
  return (
    <li className="flex gap-4 py-5">
      <Link to={`/shop/${item.flowerId}`} className="w-20 shrink-0 sm:w-24">
        <FlowerImage src={flower?.image} alt={flower?.name || 'Flower'} className="rounded-control" compact />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/shop/${item.flowerId}`} className="tap font-semibold text-ink hover:underline">{flower?.name || 'Unavailable item'}</Link>
            <p className="text-sm text-gray-600"><Price amount={flower?.price} /> each</p>
            {!item.available && <p className="mt-1 text-sm font-medium text-red-700">No longer available — remove it to continue</p>}
            {item.available && item.quantity >= flower.stock && <p className="mt-1 text-sm text-amber-800">Only {flower.stock} in stock</p>}
          </div>
          <Price amount={Number(flower?.price || 0) * item.quantity} className="font-semibold" />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center rounded-control border border-gray-300 bg-white" role="group" aria-label={`Quantity of ${flower?.name}`}>
            <button type="button" onClick={() => (item.quantity <= 1 ? onRemove(item) : onQuantity(item, item.quantity - 1))}
              disabled={busy || !item.available} aria-label="Decrease quantity" className="flex h-11 w-11 items-center justify-center text-gray-700 hover:text-ink disabled:opacity-40">
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="w-9 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
            <button type="button" onClick={() => onQuantity(item, item.quantity + 1)}
              disabled={busy || !item.available || item.quantity >= max} aria-label="Increase quantity" className="flex h-11 w-11 items-center justify-center text-gray-700 hover:text-ink disabled:opacity-40">
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <button type="button" onClick={() => onRemove(item)} disabled={busy}
            className="flex min-h-11 items-center gap-1 rounded-control px-2 py-2 text-sm text-gray-600 hover:bg-red-50 hover:text-red-700">
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
          </button>
        </div>
      </div>
    </li>
  );
}

export default function Cart() {
  const { cart, loading, error, refresh, add, update, remove, clear } = useCart();
  const { config } = useStore();
  const [busyId, setBusyId] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => { refresh(); }, [refresh]);

  const changeQuantity = async (item, quantity) => {
    setBusyId(item.flowerId);
    await update(item.flowerId, quantity);
    setBusyId(null);
  };

  const removeItem = async (item) => {
    setBusyId(item.flowerId);
    const ok = await remove(item.flowerId);
    setBusyId(null);
    if (ok && item.available) {
      toast(<UndoToast name={item.flower.name} onUndo={() => add(item.flowerId, item.quantity)} />, { autoClose: 6000 });
    }
  };

  if (!cart && loading) return <LoadingSpinner label="Loading your cart…" />;
  if (!cart && error) return <EmptyState icon={RefreshCw} title="We couldn’t load your cart" message={error} action={<Button onClick={() => refresh()}>Try again</Button>} />;

  const items = cart?.items || [];
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={ShoppingBag} title="Your cart is empty" message="Find a bouquet you love in the shop."
          action={<Button to="/shop"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Continue shopping</Button>} />
      </Card>
    );
  }

  const { summary } = cart;
  const hasUnavailable = items.some((i) => !i.available);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">Your cart</h1>
        <Link to="/shop" className="link inline-flex min-h-11 items-center gap-1 text-sm"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Continue shopping</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" padded={false}>
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4 sm:px-6">
            <h2 className="font-sans text-base font-semibold">{summary.totalQuantity} {summary.totalQuantity === 1 ? 'item' : 'items'}</h2>
            <button type="button" onClick={() => setConfirmClear(true)} className="tap text-sm font-medium text-gray-600 hover:text-red-700">Clear cart</button>
          </div>
          <ul className="divide-y divide-gray-200 px-5 sm:px-6">
            {items.map((item) => (
              <CartLine key={item.flowerId} item={item} busy={busyId === item.flowerId} onQuantity={changeQuantity} onRemove={removeItem} />
            ))}
          </ul>
        </Card>

        <Card as="aside" className="h-fit lg:sticky lg:top-24" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="text-lg">Order summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-gray-700">Subtotal</dt><dd><Price amount={summary.subtotal} /></dd></div>
            <div className="flex justify-between"><dt className="text-gray-700">Delivery</dt><dd><Price amount={summary.shippingFee} /></dd></div>
            <div className="flex justify-between"><dt className="text-gray-700">Tax</dt><dd><Price amount={summary.tax} /></dd></div>
            <div className="flex justify-between border-t border-gray-200 pt-3 text-base font-semibold"><dt>Total</dt><dd><Price amount={summary.total} /></dd></div>
          </dl>
          {config?.pickupEnabled && <p className="mt-3 text-xs text-gray-600">Choosing pickup in store at checkout removes the delivery fee.</p>}
          <Button to={hasUnavailable ? undefined : '/checkout'} disabled={hasUnavailable} block size="lg" className="mt-6">
            Continue to checkout
          </Button>
        </Card>
      </div>

      <ConfirmDialog open={confirmClear} title="Clear your cart?" message="All items will be removed from your cart."
        confirmLabel="Clear cart" loading={clearing}
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => { setClearing(true); await clear(); setClearing(false); setConfirmClear(false); }} />
    </div>
  );
}
