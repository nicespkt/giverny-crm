import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { Permission } from '../types';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedPermissions?: Permission[];
}

export const ProtectedRoute = ({ children, allowedPermissions }: ProtectedRouteProps) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedPermissions && !allowedPermissions.some(p => user.permissions.includes(p))) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
};
