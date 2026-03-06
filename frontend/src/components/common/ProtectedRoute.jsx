import React from 'react';
import { Navigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';

/**
 * ProtectedRoute
 *
 * Props:
 *   requiredRole  — if omitted, only checks the user is authenticated.
 *                   Pass 'admin' to restrict to admins.
 *
 * Redirects:
 *   Not logged in / bad token  → /login
 *   Logged in but wrong role   → /unauthorized
 */
const ProtectedRoute = ({ children, requiredRole }) => {
  try {
    const token = localStorage.getItem('accessToken');

    if (!token) {
      return <Navigate to="/login" replace />;
    }

    const decoded = jwtDecode(token);

    // Treat expired tokens as logged-out
    if (decoded.exp && decoded.exp * 1000 < Date.now()) {
      localStorage.removeItem('accessToken');
      return <Navigate to="/login" replace />;
    }

    // If a specific role is required, enforce it
    if (requiredRole && decoded.role !== requiredRole) {
      return <Navigate to="/unauthorized" replace />;
    }

    return children;
  } catch {
    localStorage.removeItem('accessToken');
    return <Navigate to="/login" replace />;
  }
};

export default ProtectedRoute;