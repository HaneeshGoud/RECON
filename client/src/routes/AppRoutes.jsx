import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout.jsx';
import { ProtectedRoute, PublicRoute } from './guards.jsx';
import Login from '../features/auth/Login.jsx';
import Register from '../features/auth/Register.jsx';
import Dashboard from '../features/dashboard/Dashboard.jsx';
import Suppliers from '../features/suppliers/Suppliers.jsx';
import SupplierDetails from '../features/suppliers/SupplierDetails.jsx';
import PurchaseOrders from '../features/purchase-orders/PurchaseOrders.jsx';
import PurchaseOrderForm from '../features/purchase-orders/PurchaseOrderForm.jsx';
import PurchaseOrderDetails from '../features/purchase-orders/PurchaseOrderDetails.jsx';
import Deliveries from '../features/deliveries/Deliveries.jsx';
import DeliveryForm from '../features/deliveries/DeliveryForm.jsx';
import Invoices from '../features/invoices/Invoices.jsx';
import InvoiceForm from '../features/invoices/InvoiceForm.jsx';
import InvoiceDetails from '../features/invoices/InvoiceDetails.jsx';
import Discrepancies from '../features/discrepancies/Discrepancies.jsx';
import DiscrepancyDetails from '../features/discrepancies/DiscrepancyDetails.jsx';
import Activity from '../features/activity/Activity.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/suppliers/:id" element={<SupplierDetails />} />
          <Route path="/purchase-orders" element={<PurchaseOrders />} />
          <Route path="/purchase-orders/new" element={<PurchaseOrderForm />} />
          <Route path="/purchase-orders/:id" element={<PurchaseOrderDetails />} />
          <Route path="/purchase-orders/:id/edit" element={<PurchaseOrderForm />} />
          <Route path="/deliveries" element={<Deliveries />} />
          <Route path="/deliveries/new" element={<DeliveryForm />} />
          <Route path="/deliveries/:id/edit" element={<DeliveryForm />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/new" element={<InvoiceForm />} />
          <Route path="/invoices/:id" element={<InvoiceDetails />} />
          <Route path="/invoices/:id/edit" element={<InvoiceForm />} />
          <Route path="/discrepancies" element={<Discrepancies />} />
          <Route path="/discrepancies/:id" element={<DiscrepancyDetails />} />
          <Route path="/activity" element={<Activity />} />
        </Route>
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
