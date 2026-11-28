import { Link } from 'react-router-dom';
import { Flower2, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

/** Contact details come from store config; anything not set is hidden. */
export default function Footer() {
  const { config, storeName } = useStore();

  return (
    <footer className="mt-16 border-t border-gray-200 bg-white">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-3">
        <div>
          <Link to="/" className="flex min-h-11 items-center gap-2">
            <Flower2 className="h-6 w-6 text-blush-600" aria-hidden="true" />
            <span className="font-display text-lg font-semibold">{storeName}</span>
          </Link>
          <p className="mt-3 text-sm text-gray-600">Fresh bouquets, orchids and arrangements.</p>
        </div>

        <nav aria-label="Footer">
          <h2 className="text-sm font-semibold font-sans">Shop</h2>
          <ul className="mt-2 text-sm">
            <li><Link to="/shop" className="tap text-gray-700 hover:text-ink">All flowers</Link></li>
            <li><Link to="/orders" className="tap text-gray-700 hover:text-ink">My orders</Link></li>
            <li><Link to="/contact" className="tap text-gray-700 hover:text-ink">Contact & delivery</Link></li>
          </ul>
        </nav>

        {(config?.contactEmail || config?.phone || config?.address) && (
          <div>
            <h2 className="text-sm font-semibold font-sans">Contact</h2>
            <ul className="mt-2 text-sm text-gray-700">
              {config.contactEmail && (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                  <a href={`mailto:${config.contactEmail}`} className="tap hover:text-ink">{config.contactEmail}</a>
                </li>
              )}
              {config.phone && (
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-leaf-600" aria-hidden="true" />
                  <a href={`tel:${config.phone.replace(/\s/g, '')}`} className="tap hover:text-ink">{config.phone}</a>
                </li>
              )}
              {config.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 text-leaf-600" aria-hidden="true" />
                  <span>{config.address}</span>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-gray-200 py-4 text-center text-xs text-gray-600">
        © {new Date().getFullYear()} {storeName}
      </div>
    </footer>
  );
}
