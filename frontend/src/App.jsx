import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { CartProvider } from './context/CartContext';
import CustomerLayout from './components/layout/CustomerLayout';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoadingSpinner from './components/common/LoadingSpinner';

import Home from './pages/Home';
import Shop from './pages/client/Shop';
import ProductDetail from './pages/client/ProductDetail';
import Login from './pages/client/Login';
import Register from './pages/client/Register';
import ForgotPassword from './pages/client/ForgotPassword';
import ResetPassword from './pages/client/ResetPassword';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';
import Unauthorized from './pages/client/Unauthorized';

// Signed-in and admin pages are loaded on demand
const Dashboard = lazy(() => import('./pages/client/Dashboard'));
const Cart = lazy(() => import('./pages/client/Cart'));
const Checkout = lazy(() => import('./pages/client/CheckOut'));
const OrderConfirmation = lazy(() => import('./pages/client/OrderConfirmation'));
const Orders = lazy(() => import('./pages/client/Orders'));
const ShippingAddress = lazy(() => import('./pages/client/ShippingAddress'));
const AccountSettings = lazy(() => import('./pages/client/AccountSettings'));
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminFlowers = lazy(() => import('./pages/admin/AdminFlowers'));
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));

/** When the API rejects the token (expired/invalid), explain and send to login. */
function SessionWatcher() {
  const { sessionExpired, clearSessionExpired } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!sessionExpired) return;
    clearSessionExpired();
    toast.info('Your session has ended. Please log in again.');
    navigate('/login', { replace: true });
  }, [sessionExpired, clearSessionExpired, navigate]);
  return null;
}

const protect = (element, requiredRole) => <ProtectedRoute requiredRole={requiredRole}>{element}</ProtectedRoute>;

function App() {
  return (
    <Router>
      <AuthProvider>
        <StoreProvider>
          <CartProvider>
            <ToastContainer position="top-right" autoClose={3500} newestOnTop />
            <SessionWatcher />
            <Suspense fallback={<LoadingSpinner />}>
              <Routes>
                <Route element={<CustomerLayout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/shop/:id" element={<ProductDetail />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route path="/unauthorized" element={<Unauthorized />} />

                  <Route path="/dashboard" element={protect(<Dashboard />)} />
                  <Route path="/cart" element={protect(<Cart />)} />
                  <Route path="/checkout" element={protect(<Checkout />)} />
                  <Route path="/orders" element={protect(<Orders />)} />
                  <Route path="/orders/:id" element={protect(<OrderConfirmation />)} />
                  <Route path="/shipping-address" element={protect(<ShippingAddress />)} />
                  <Route path="/account" element={protect(<AccountSettings />)} />

                  <Route path="*" element={<NotFound />} />
                </Route>

                <Route path="/admin" element={protect(<AdminLayout />, 'admin')}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="flowers" element={<AdminFlowers />} />
                  <Route path="users" element={<AdminUsers />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
          </CartProvider>
        </StoreProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
