import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { suppliersApi, purchaseOrdersApi, invoicesApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { Card, DataTable, PageHeader, StatusBadge } from '../../components/common/display.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { formatINR } from '../../utils/money.js';

export default function SupplierDetails() {
  const { id } = useParams();
  const [supplier, setSupplier] = useState(null);
  const [orders, setOrders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      suppliersApi.get(id),
      purchaseOrdersApi.list({ supplierId: id, limit: 100 }),
      invoicesApi.list({ supplierId: id, limit: 100 }),
    ])
      .then(([supplierResponse, ordersResponse, invoicesResponse]) => {
        if (!active) return;
        setSupplier(supplierResponse.data.data.supplier);
        setOrders(ordersResponse.data.data);
        setInvoices(invoicesResponse.data.data);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <LoadingState label="Loading supplier" />;
  if (error) return <ErrorMessage message={error} />;
  if (!supplier) return null;

  return (
    <div className="space-y-6">
      <PageHeader title={supplier.name} description="Supplier details and transaction history." actions={<Link to="/suppliers" className="text-sm font-medium text-primary hover:underline">Back to suppliers</Link>} />
      <Card title="Contact information">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs text-muted">Contact person</dt><dd className="mt-1 text-sm text-ink">{supplier.contactPerson || '—'}</dd></div>
          <div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 text-sm text-ink">{supplier.email || '—'}</dd></div>
          <div><dt className="text-xs text-muted">Phone</dt><dd className="mt-1 text-sm text-ink">{supplier.phone || '—'}</dd></div>
          <div><dt className="text-xs text-muted">Address</dt><dd className="mt-1 text-sm text-ink">{supplier.address || '—'}</dd></div>
          <div><dt className="text-xs text-muted">Status</dt><dd className="mt-1"><StatusBadge status={supplier.isActive ? 'ACTIVE' : 'CANCELLED'} /></dd></div>
          <div><dt className="text-xs text-muted">Added</dt><dd className="mt-1 text-sm text-ink">{formatDate(supplier.createdAt)}</dd></div>
        </dl>
        {supplier.notes && <p className="mt-4 border-t border-line pt-4 text-sm text-muted">{supplier.notes}</p>}
      </Card>
      <Card title="Purchase orders">
        {orders.length ? <DataTable
          columns={[
            { key: 'poNumber', label: 'PO number', render: (row) => <Link className="font-medium text-primary hover:underline" to={`/purchase-orders/${row._id}`}>{row.poNumber}</Link> },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
            { key: 'totalMinor', label: 'Total', render: (row) => formatINR(row.totalMinor) },
            { key: 'orderDate', label: 'Order date', render: (row) => formatDate(row.orderDate) },
          ]}
          rows={orders}
        /> : <p className="text-sm text-muted">No purchase orders for this supplier.</p>}
      </Card>
      <Card title="Invoices">
        {invoices.length ? <DataTable
          columns={[
            { key: 'invoiceNumber', label: 'Invoice', render: (row) => <Link className="font-medium text-primary hover:underline" to={`/invoices/${row._id}`}>{row.invoiceNumber}</Link> },
            { key: 'totalMinor', label: 'Total', render: (row) => formatINR(row.totalMinor) },
            { key: 'invoiceDate', label: 'Date', render: (row) => formatDate(row.invoiceDate) },
          ]}
          rows={invoices}
        /> : <p className="text-sm text-muted">No invoices for this supplier.</p>}
      </Card>
    </div>
  );
}
