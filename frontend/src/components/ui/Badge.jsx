import { STATUS_TONES, orderStatusLabel, PAYMENT_STATUS_LABELS } from '../../lib/constants';

const TONES = {
  neutral: 'bg-gray-100 text-gray-700 ring-gray-200',
  brand: 'bg-blush-50 text-blush-800 ring-blush-200',
  success: 'bg-leaf-50 text-leaf-800 ring-leaf-200',
  warning: 'bg-amber-50 text-amber-900 ring-amber-200',
  info: 'bg-sky-50 text-sky-900 ring-sky-200',
  danger: 'bg-red-50 text-red-800 ring-red-200',
};

export default function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function OrderStatusBadge({ status, fulfillmentMethod }) {
  return <Badge tone={STATUS_TONES[status]}>{orderStatusLabel(status, fulfillmentMethod)}</Badge>;
}

export function PaymentStatusBadge({ status }) {
  return <Badge tone={STATUS_TONES[status]}>{PAYMENT_STATUS_LABELS[status] || status}</Badge>;
}
