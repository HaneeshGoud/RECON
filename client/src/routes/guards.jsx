import { Navigate, Outlet } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

function FullPageLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted">
      <LoaderCircle size={18} className="animate-spin" /> Loading RECON
    </div>
  );
}

export function ProtectedRoute() {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <FullPageLoading />;
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" replace />;
}

export function PublicRoute() {
  const { loading, isAuthenticated } = useAuth();
  if (loading) return <FullPageLoading />;
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <Outlet />;
}
