import { useStore } from '../../context/StoreContext';

/** Honest stock line: "Out of stock", "Only N left" (≤ threshold) or "In stock". */
export default function StockStatus({ stock, className = '' }) {
  const { config } = useStore();
  const threshold = config?.lowStockThreshold ?? 5;
  if (stock <= 0) return <p className={`text-sm font-semibold text-red-700 ${className}`}>Out of stock</p>;
  if (stock <= threshold) return <p className={`text-sm font-semibold text-amber-800 ${className}`}>Only {stock} left</p>;
  return <p className={`text-sm text-leaf-700 ${className}`}>In stock</p>;
}
