import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import { useAuth } from '../../context/AuthContext';

vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));

function LoginPage() {
  const location = useLocation();
  return <p>Login page (from {location.state?.from})</p>;
}

const renderAt = (path, requiredRole) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<p>No access</p>} />
      <Route path="*" element={<ProtectedRoute requiredRole={requiredRole}><p>Secret page</p></ProtectedRoute>} />
    </Routes>
  </MemoryRouter>
);

describe('ProtectedRoute', () => {
  beforeEach(() => vi.mocked(useAuth).mockReset());

  it('redirects to login when logged out, remembering where to return', () => {
    vi.mocked(useAuth).mockReturnValue({ ready: true, isAuthenticated: false, user: null });
    renderAt('/orders?tab=1');
    expect(screen.getByText('Login page (from /orders?tab=1)')).toBeInTheDocument();
    expect(screen.queryByText('Secret page')).not.toBeInTheDocument();
  });

  it('waits for the session check instead of redirecting too early', () => {
    vi.mocked(useAuth).mockReturnValue({ ready: false, isAuthenticated: false, user: null });
    renderAt('/orders');
    expect(screen.getByRole('status')).toHaveTextContent('Checking your session');
    expect(screen.queryByText(/Login page/)).not.toBeInTheDocument();
  });

  it('shows the page to a signed-in user and blocks non-admins from admin pages', () => {
    vi.mocked(useAuth).mockReturnValue({ ready: true, isAuthenticated: true, user: { role: 'customer' } });
    renderAt('/orders');
    expect(screen.getByText('Secret page')).toBeInTheDocument();
    renderAt('/admin', 'admin');
    expect(screen.getByText('No access')).toBeInTheDocument();
  });
});
