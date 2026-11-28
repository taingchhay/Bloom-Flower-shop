import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import FlowerImage from '../ui/FlowerImage';
import Price from '../ui/Price';
import StockStatus from '../ui/StockStatus';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

/** Product card: the main click opens the product page; "Add" is a quick add of one. */
export default function FlowerCard({ flower, eager = false }) {
  const { isAuthenticated } = useAuth();
  const { add } = useCart();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const soldOut = flower.stock <= 0;
  const alt = flower.colors ? `${flower.name} — ${flower.colors}` : flower.name;

  const quickAdd = async () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/shop/${flower.id}` } });
      return;
    }
    setAdding(true);
    await add(flower.id, 1, flower.name);
    setAdding(false);
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card border border-gray-200 bg-white shadow-soft hover-lift">
      <FlowerImage src={flower.image} alt={alt} eager={eager} sizes="(min-width: 1024px) 25vw, 50vw" />
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <h3 className="font-sans text-sm font-semibold leading-snug sm:text-base">
          <Link to={`/shop/${flower.id}`} className="after:absolute after:inset-0 focus:outline-none">
            {flower.name}
          </Link>
        </h3>
        <StockStatus stock={flower.stock} className="text-xs sm:text-sm" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <Price amount={flower.price} className="font-semibold text-ink" />
          <button
            type="button"
            onClick={quickAdd}
            disabled={soldOut || adding}
            aria-label={soldOut ? `${flower.name} is out of stock` : `Add ${flower.name} to cart`}
            className="relative z-10 inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-control bg-blush-600 px-3 text-sm font-semibold text-white hover:bg-blush-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{soldOut ? 'Sold out' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
