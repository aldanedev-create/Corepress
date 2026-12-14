import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { hasRoleOrHigher, type UserRole } from '../types/user.types';

interface RequireRoleProps {
  /** Lowest role allowed to render the nested routes. */
  minRole: UserRole;
}

/**
 * Route guard for sections the current role cannot use.
 *
 * The API is the real authority — this only stops a lower-privileged user from
 * landing on a page whose first request would 403 and render an empty shell.
 * Users are sent back to the dashboard rather than to /login, because they are
 * authenticated, just not authorised.
 */
export const RequireRole: React.FC<RequireRoleProps> = ({ minRole }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (!user || !hasRoleOrHigher(user.role, minRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
};

export default RequireRole;
