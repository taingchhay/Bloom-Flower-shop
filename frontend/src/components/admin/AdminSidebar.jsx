import { NavLink } from 'react-router-dom';
import { Flower, LayoutDashboard, ShoppingBag, Users } from 'lucide-react';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/flowers', label: 'Flowers', icon: Flower },
  { to: '/admin/users', label: 'Customers', icon: Users },
];

export default function AdminSidebar({ onNavigate }) {
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1 p-3">
      {LINKS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex min-h-11 items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive ? 'bg-blush-50 text-blush-800' : 'text-gray-700 hover:bg-gray-100 hover:text-ink'
            }`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
