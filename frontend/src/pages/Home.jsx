import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import api from '../lib/api';
import { getImageUrl } from '../lib/images';
import { CATEGORY_LABELS } from '../lib/constants';
import { useStore } from '../context/StoreContext';
import FlowerCard from '../components/user/FlowerCard';
import { ProductCardSkeleton } from '../components/ui/Skeleton';
import Button from '../components/ui/Button';

// One real photo per category (each a product photo from the catalog)
const CATEGORY_IMAGES = {
  roses: '/images/flowers/red-rose-bouquet.webp',
  tulips: '/images/flowers/tulip-trio.webp',
  sunflowers: '/images/flowers/sunflower-bouquet.webp',
  lilies: '/images/flowers/pink-lilies.webp',
  orchids: '/images/flowers/potted-moth-orchid.webp',
  mixed: '/images/flowers/peony-carnation-wrap.webp',
};

export default function Home() {
  const { config, storeName, money } = useStore();
  const [featured, setFeatured] = useState({ status: 'loading', items: [] });

  useEffect(() => {
    api.get('/flowers', { params: { featured: 'true', limit: 6 } })
      .then((res) => setFeatured({ status: 'ready', items: res.data.data }))
      .catch(() => setFeatured({ status: 'error', items: [] }));
  }, []);

  return (
    <div className="space-y-16">
      <section className="relative -mx-4 overflow-hidden sm:mx-0 sm:rounded-card">
        <img src={getImageUrl('/images/flowers/hero-pink-roses-stock.webp')} alt="Pale pink roses with white stock flowers"
          width="1400" height="800" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-hero-fade" aria-hidden="true" />
        <div className="relative max-w-xl px-6 py-16 sm:px-10 sm:py-24">
          <h1 className="text-2xl sm:text-3xl">Fresh flowers for every moment</h1>
          <p className="mt-4 text-base text-gray-700">
            Hand-tied bouquets, potted orchids and seasonal arrangements from {storeName}.
            {config?.pickupEnabled ? ' Choose delivery or pick up in store.' : ''}
          </p>
          {config?.freeShippingThreshold && (
            <p className="mt-2 text-sm font-medium text-leaf-700">Free delivery on orders over {money(config.freeShippingThreshold)}</p>
          )}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/shop" size="lg">Shop flowers <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="featured-heading">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 id="featured-heading" className="text-xl sm:text-2xl">Featured</h2>
          <Link to="/shop" className="link tap text-sm">View all</Link>
        </div>
        {featured.status === 'loading' ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : featured.items.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {featured.items.map((flower) => <FlowerCard key={flower.id} flower={flower} />)}
          </div>
        ) : (
          <p className="text-gray-600">
            {featured.status === 'error' ? 'Featured flowers could not be loaded right now.' : 'New flowers are on their way.'}{' '}
            <Link to="/shop" className="link">Browse the shop</Link>
          </p>
        )}
      </section>

      <section aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="mb-6 text-xl sm:text-2xl">Shop by flower</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-6 lg:grid-cols-6">
          {Object.entries(CATEGORY_IMAGES).map(([slug, src]) => (
            <Link key={slug} to={`/shop?category=${slug}`} className="group relative overflow-hidden rounded-card hover-lift">
              <img src={getImageUrl(src)} alt="" loading="lazy" width="960" height="1200" className="aspect-[4/5] w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent px-3 pb-3 pt-8 font-semibold text-white">
                {CATEGORY_LABELS[slug]}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
