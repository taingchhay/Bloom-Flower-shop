import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, Flower2, LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';

/** Admin top bar: shop name, link to storefront, admin identity, logout. */
export default function AdminNavbar({ onToggleSidebar, sidebarOpen }) {
  const { user, logout } = useAuth();
  const { storeName } = useStore();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-gray-200 bg-white px-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onToggleSidebar} aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={sidebarOpen} className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-700 hover:bg-gray-100 lg:hidden">
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <Link to="/admin" className="flex min-h-11 items-center gap-2">
          <Flower2 className="h-6 w-6 text-blush-600" aria-hidden="true" />
          <span className="font-display text-lg font-semibold">{storeName}</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">Admin</span>
        </Link>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <Link to="/" className="hidden min-h-11 items-center gap-1 rounded-control px-3 py-2 text-gray-700 hover:bg-gray-100 sm:flex">
          View shop <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>
        <span className="hidden px-2 text-gray-600 md:inline">{user?.email}</span>
        <button type="button" onClick={async () => { await logout(); navigate('/login'); }}
          className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-control px-3 py-2 text-gray-700 hover:bg-gray-100">
          <LogOut className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
}
