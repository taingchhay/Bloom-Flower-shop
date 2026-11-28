import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Minus, Plus, RefreshCw, SearchX } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { CATEGORY_LABELS, OCCASION_LABELS } from '../../lib/constants';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import FlowerImage from '../../components/ui/FlowerImage';
import Price from '../../components/ui/Price';
import StockStatus from '../../components/ui/StockStatus';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';
import Badge from '../../components/ui/Badge';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { add } = useCart();
  const [state, setState] = useState({ status: 'loading', flower: null, error: null });
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setState({ status: 'loading', flower: null, error: null });
    try {
      const res = await api.get(`/flowers/${id}`);
      setState({ status: 'ready', flower: res.data.data, error: null });
      setQuantity(1);
    } catch (err) {
      setState({ status: err.response?.status === 404 ? 'missing' : 'error', flower: null, error: errorMessage(err) });
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (state.flower) document.title = `${state.flower.name} — BloomShop`;
  }, [state.flower]);

  if (state.status === 'loading') {
    return (
      <div className="grid gap-8 md:grid-cols-2" aria-busy="true">
        <Skeleton className="aspect-[4/5] w-full rounded-card" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (state.status === 'missing') {
    return <EmptyState icon={SearchX} title="This flower isn’t available" message="It may have sold out for the season or been removed."
      action={<Button to="/shop">Browse the shop</Button>} />;
  }

  if (state.status === 'error') {
    return <EmptyState icon={RefreshCw} title="We couldn’t load this flower" message={state.error} action={<Button onClick={load}>Try again</Button>} />;
  }

  const { flower } = state;
  const maxQty = Math.min(flower.stock, 99);
  const soldOut = flower.stock <= 0;
  const occasions = (flower.occasions || '').split(',').filter(Boolean);

  const details = [
    flower.stemCount && ['Stems', flower.stemCount],
    flower.colors && ['Colours', flower.colors],
    flower.size && ['Size', flower.size],
  ].filter(Boolean);

  const handleAdd = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/shop/${flower.id}` } });
      return;
    }
    setAdding(true);
    await add(flower.id, quantity, flower.name);
    setAdding(false);
  };

  return (
    <div>
      <Link to="/shop" className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-gray-700 hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back to shop
      </Link>

      <div className="grid gap-8 md:grid-cols-2 lg:gap-12">
        <FlowerImage src={flower.image} alt={flower.colors ? `${flower.name} — ${flower.colors}` : flower.name}
          eager className="rounded-card border border-gray-200" sizes="(min-width: 768px) 50vw, 100vw" />

        <div>
          <Link to={`/shop?category=${flower.category}`} className="tap min-w-11 text-sm font-medium text-leaf-700 hover:underline">
            {CATEGORY_LABELS[flower.category] || flower.category}
          </Link>
          <h1 className="mt-1 text-2xl sm:text-3xl">{flower.name}</h1>
          <Price amount={flower.price} className="mt-3 block text-xl font-semibold" />
          <StockStatus stock={flower.stock} className="mt-2" />

          {flower.description && <p className="mt-5 leading-relaxed text-gray-700">{flower.description}</p>}

          {details.length > 0 && (
            <dl className="mt-6 grid grid-cols-3 gap-3 rounded-card border border-gray-200 bg-white p-4">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-600">{label}</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {occasions.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Good for">
              {occasions.map((o) => <Badge key={o} tone="success">{OCCASION_LABELS[o] || o}</Badge>)}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {!soldOut && (
              <div className="flex items-center rounded-control border border-gray-300 bg-white" role="group" aria-label="Quantity">
                <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1}
                  aria-label="Decrease quantity" className="flex h-11 w-11 items-center justify-center text-gray-700 hover:text-ink disabled:opacity-40">
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="w-10 text-center font-semibold tabular-nums" aria-live="polite">{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))} disabled={quantity >= maxQty}
                  aria-label="Increase quantity" className="flex h-11 w-11 items-center justify-center text-gray-700 hover:text-ink disabled:opacity-40">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            <Button size="lg" onClick={handleAdd} loading={adding} disabled={soldOut} className="flex-1 sm:flex-none">
              {soldOut ? 'Out of stock' : 'Add to cart'}
            </Button>
          </div>

          {flower.careInstructions && (
            <section className="mt-10 border-t border-gray-200 pt-6">
              <h2 className="text-lg">Care instructions</h2>
              <p className="mt-2 leading-relaxed text-gray-700">{flower.careInstructions}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
