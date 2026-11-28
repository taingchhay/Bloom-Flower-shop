import { Clock, Mail, MapPin, Phone, Store } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatSlot } from '../lib/format';
import Card from '../components/ui/Card';
import LoadingSpinner from '../components/common/LoadingSpinner';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Contact and delivery information, built only from store config. */
export default function Contact() {
  const { config, storeName, money } = useStore();
  if (!config) return <LoadingSpinner />;

  const hasContact = config.contactEmail || config.phone || config.address;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl sm:text-3xl">Contact & delivery</h1>
        <p className="mt-2 text-gray-600">How to reach {storeName} and how delivery works.</p>
      </header>

      {hasContact && (
        <Card>
          <h2 className="text-lg">Get in touch</h2>
          <ul className="mt-4 space-y-3 text-gray-700">
            {config.contactEmail && <li className="flex items-center gap-3"><Mail className="h-5 w-5 text-leaf-600" aria-hidden="true" /><a href={`mailto:${config.contactEmail}`} className="link tap">{config.contactEmail}</a></li>}
            {config.phone && <li className="flex items-center gap-3"><Phone className="h-5 w-5 text-leaf-600" aria-hidden="true" /><a href={`tel:${config.phone.replace(/\s/g, '')}`} className="link tap">{config.phone}</a></li>}
            {config.address && <li className="flex items-start gap-3"><MapPin className="mt-0.5 h-5 w-5 text-leaf-600" aria-hidden="true" />{config.address}</li>}
          </ul>
        </Card>
      )}

      <Card>
        <h2 className="text-lg">Delivery</h2>
        <ul className="mt-4 space-y-3 text-gray-700">
          <li className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 text-leaf-600" aria-hidden="true" />
            <span>Same-day delivery for orders placed before {config.sameDayCutoff}; later orders go out the next day.
              Time slots: {config.deliverySlots.map(formatSlot).join(', ')}.
              {config.closedDays.length > 0 && ` No deliveries on ${config.closedDays.map((d) => WEEKDAYS[d]).join(', ')}.`}</span>
          </li>
          <li className="flex items-start gap-3">
            <MapPin className="mt-0.5 h-5 w-5 text-leaf-600" aria-hidden="true" />
            <span>Delivery fee: {money(config.shippingFee)}{config.freeShippingThreshold ? `, free on orders over ${money(config.freeShippingThreshold)}` : ''}.</span>
          </li>
          {config.pickupEnabled && (
            <li className="flex items-start gap-3">
              <Store className="mt-0.5 h-5 w-5 text-leaf-600" aria-hidden="true" />
              <span>Prefer to collect? Choose “Pickup in store” at checkout — no delivery fee.</span>
            </li>
          )}
        </ul>
      </Card>
    </div>
  );
}
