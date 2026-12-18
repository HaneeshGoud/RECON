import { NavLink } from 'react-router-dom';
import {
  Activity,
  ClipboardList,
  FileText,
  LayoutDashboard,
  PackageCheck,
  TriangleAlert,
  Truck,
  Users,
} from 'lucide-react';

const navigation = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/suppliers', label: 'Suppliers', icon: Users },
  { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
  { to: '/deliveries', label: 'Deliveries', icon: Truck },
  { to: '/invoices', label: 'Invoices', icon: FileText },
  { to: '/discrepancies', label: 'Discrepancies', icon: TriangleAlert },
  { to: '/activity', label: 'Activity', icon: Activity },
];

export function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <button type="button" aria-label="Close navigation" className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-navy text-slate-300 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
          <PackageCheck size={20} className="text-white" />
          <span className="text-lg font-semibold tracking-tight text-white">RECON</span>
          <button type="button" className="ml-auto text-slate-400 lg:hidden" onClick={onClose} aria-label="Close menu">
            ✕
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                  isActive ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/10 px-5 py-4 text-xs text-slate-400">Transaction reconciliation</div>
      </aside>
    </>
  );
}
