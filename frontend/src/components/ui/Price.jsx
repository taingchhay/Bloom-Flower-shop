import { useStore } from '../../context/StoreContext';

export default function Price({ amount, className = '' }) {
  const { money } = useStore();
  return <span className={`tabular-nums ${className}`}>{money(amount)}</span>;
}
