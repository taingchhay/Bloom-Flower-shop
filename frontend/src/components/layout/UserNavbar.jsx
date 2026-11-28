import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Flower2, Home, LayoutDashboard, LogOut, Menu, ShoppingBag, Store, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';

const navLinkClass = ({ isActive }) =>
  `inline-flex min-h-11 items-center rounded-control px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'text-blush-700' : 'text-gray-700 hover:text-ink'}`;

function CartLink({ count, className = '' }) {
  return (
    <Link to="/cart" className={`relative inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-700 hover:bg-gray-100 hover:text-ink ${className}`}
      aria-label={count > 0 ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart, empty'}>
      <ShoppingBag className="h-6 w-6" aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blush-600 px-1 text-xs font-semibold text-white" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}

function ProfileMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass = 'block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 hover:text-ink';

  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu"
        className="flex min-h-11 items-center gap-2 rounded-control px-2 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-ink">
        <User className="h-5 w-5" aria-hidden="true" />
        <span className="max-w-32 truncate">{user.username || 'Account'}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-52 rounded-card border border-gray-200 bg-white py-2 shadow-lift">
          {user.role === 'admin' && <Link role="menuitem" to="/admin" className={itemClass}>Admin</Link>}
          <Link role="menuitem" to="/dashboard" className={itemClass}>Dashboard</Link>
          <Link role="menuitem" to="/orders" className={itemClass}>My orders</Link>
          <Link role="menuitem" to="/shipping-address" className={itemClass}>Addresses</Link>
          <Link role="menuitem" to="/account" className={itemClass}>Account settings</Link>
          <hr className="my-2 border-gray-200" />
          <button role="menuitem" type="button" onClick={onLogout} className={`${itemClass} flex items-center gap-2 text-red-700`}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function UserNavbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const { count } = useCart();
  const { storeName } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const tabClass = ({ isActive }) =>
    `flex flex-1 flex-col items-center gap-0.5 py-2 text-xs font-medium ${isActive ? 'text-blush-700' : 'text-gray-600'}`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur">
        <nav className="container-page flex h-16 items-center justify-between" aria-label="Main">
          <Link to="/" className="flex min-h-11 items-center gap-2" aria-label={`${storeName} home`}>
            <Flower2 className="h-7 w-7 text-blush-600" aria-hidden="true" />
            <span className="font-display text-xl font-semibold text-ink">{storeName}</span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>Home</NavLink>
            <NavLink to="/shop" className={navLinkClass}>Shop</NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>Dashboard</NavLink>
                <CartLink count={count} className="ml-2" />
                <ProfileMenu user={user} onLogout={handleLogout} />
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLinkClass}>Log in</NavLink>
                <Link to="/register" className="ml-2 inline-flex min-h-11 items-center rounded-control bg-blush-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blush-700">
                  Sign up
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 md:hidden">
            {isAuthenticated && <CartLink count={count} />}
            <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-controls="mobile-menu"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'} className="inline-flex h-11 w-11 items-center justify-center rounded-control text-gray-700 hover:bg-gray-100">
              {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
            </button>
          </div>
        </nav>

        {menuOpen && (
          <div id="mobile-menu" className="border-t border-gray-200 bg-white md:hidden">
            <div className="container-page flex flex-col py-2">
              {isAuthenticated ? (
                <>
                  {user.role === 'admin' && <Link to="/admin" className="py-3 text-gray-800">Admin</Link>}
                  <Link to="/orders" className="py-3 text-gray-800">My orders</Link>
                  <Link to="/shipping-address" className="py-3 text-gray-800">Addresses</Link>
                  <Link to="/account" className="py-3 text-gray-800">Account settings</Link>
                  <button type="button" onClick={handleLogout} className="flex items-center gap-2 py-3 text-left text-red-700">
                    <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="py-3 text-gray-800">Log in</Link>
                  <Link to="/register" className="py-3 font-semibold text-blush-700">Sign up</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Thumb-friendly bottom bar on mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Quick">
        <NavLink to="/" end className={tabClass}><Home className="h-5 w-5" aria-hidden="true" />Home</NavLink>
        <NavLink to="/shop" className={tabClass}><Store className="h-5 w-5" aria-hidden="true" />Shop</NavLink>
        <NavLink to="/cart" className={tabClass}>
          <span className="relative">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {count > 0 && <span className="absolute -right-2 -top-1.5 rounded-full bg-blush-600 px-1 text-[10px] font-semibold leading-4 text-white">{count}</span>}
          </span>
          Cart
        </NavLink>
        <NavLink to={isAuthenticated ? '/dashboard' : '/login'} className={tabClass}>
          <LayoutDashboard className="h-5 w-5" aria-hidden="true" />{isAuthenticated ? 'Account' : 'Log in'}
        </NavLink>
      </nav>
    </>
  );
}
