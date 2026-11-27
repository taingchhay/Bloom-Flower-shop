import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

/**
 * requiredRole — omit to require any signed-in user; 'admin' for admins.
 * Not signed in → /login (returns here afterwards). Wrong role → /unauthorized.
 * The API enforces the same rules; this only keeps the UI consistent.
 */
export default function ProtectedRoute({ children, requiredRole }) {
  const { isAuthenticated, user, ready } = useAuth();
  const location = useLocation();

  // Wait for GET /api/auth/me before deciding
  if (!ready) return <LoadingSpinner label="Checking your session…" />;

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to="/unauthorized" replace />;
  }
  return children;
}
