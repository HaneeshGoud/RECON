import { useNavigate } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Button } from '../common/forms.jsx';

export function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      show(error.message, 'error');
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
      <button type="button" className="text-muted lg:hidden" onClick={onMenu} aria-label="Open navigation">
        <Menu size={20} />
      </button>
      <div className="ml-auto flex items-center gap-4">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium text-ink">{user?.name}</p>
          <p className="text-xs text-muted">{user?.email}</p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy text-sm font-semibold text-white">
          {(user?.name || 'U').slice(0, 1).toUpperCase()}
        </div>
        <Button variant="secondary" size="sm" onClick={handleLogout}>
          <LogOut size={14} /> Logout
        </Button>
      </div>
    </header>
  );
}
