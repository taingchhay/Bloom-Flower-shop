import { formatDateTime } from '../../lib/format';

/**
 * What happened when, from the order's own timestamps. Times are shown in
 * the store's time zone (see setDisplayTimeZone in lib/format).
 */
export default function OrderTimeline({ order, className = '' }) {
  const pickup = order.fulfillmentMethod === 'pickup';
  const events = [
    { label: 'Order placed', at: order.createdAt },
    { label: 'Payment confirmed', at: order.paidAt },
    { label: pickup ? 'Ready for pickup' : 'Out for delivery', at: order.shippedAt },
    { label: pickup ? 'Picked up' : 'Delivered', at: order.deliveredAt },
    {
      label: order.cancelledBy === 'customer' ? 'Cancelled by you' : 'Cancelled by the shop',
      at: order.cancelledAt,
      note: order.cancelReason,
      tone: 'danger',
    },
  ].filter((e) => e.at);

  return (
    <div className={className}>
      <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-gray-600">Timeline</h2>
      <ol className="mt-3 space-y-3">
        {events.map((e) => (
          <li key={e.label} className="flex gap-3">
            <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${e.tone === 'danger' ? 'bg-red-600' : 'bg-leaf-600'}`} aria-hidden="true" />
            <div className="text-sm">
              <p className="font-medium text-ink">{e.label}</p>
              <p className="text-gray-600"><time dateTime={new Date(e.at).toISOString()}>{formatDateTime(e.at)}</time></p>
              {e.note && <p className="mt-0.5 text-gray-700">Reason: {e.note}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
