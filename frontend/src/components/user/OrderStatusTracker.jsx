import { Check, X } from 'lucide-react';
import { ORDER_FLOW, orderStatusLabel } from '../../lib/constants';

/** Placed → Payment confirmed → Preparing → Out for delivery / Ready → Delivered. */
export default function OrderStatusTracker({ status, fulfillmentMethod }) {
  if (status === 'cancelled') {
    return (
      <p className="flex items-center gap-2 rounded-control bg-red-50 p-3 text-sm font-medium text-red-800">
        <X className="h-4 w-4" aria-hidden="true" /> This order was cancelled.
      </p>
    );
  }
  const current = ORDER_FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Order progress">
      {ORDER_FLOW.map((step, i) => {
        const done = i < current || status === 'delivered';
        const active = i === current && status !== 'delivered';
        return (
          <li key={step} className="flex flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? 'invisible' : i <= current ? 'bg-leaf-500' : 'bg-gray-200'}`} aria-hidden="true" />
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                done ? 'bg-leaf-600 text-white' : active ? 'bg-blush-600 text-white ring-4 ring-blush-100' : 'bg-gray-200 text-gray-600'}`}>
                {done ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
              </span>
              <span className={`h-0.5 flex-1 ${i === ORDER_FLOW.length - 1 ? 'invisible' : i < current ? 'bg-leaf-500' : 'bg-gray-200'}`} aria-hidden="true" />
            </div>
            <span className={`mt-2 text-xs leading-tight ${active ? 'font-semibold text-ink' : 'text-gray-600'}`}>
              {orderStatusLabel(step, fulfillmentMethod)}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
