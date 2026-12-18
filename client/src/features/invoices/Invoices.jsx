import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { invoicesApi, purchaseOrdersApi, suppliersApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { formatINR } from '../../utils/money.js';
import { Card, DataTable, PageHeader, Pagination, SearchInput } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';

export default function Invoices() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    Promise.all([suppliersApi.list({ limit: 100 }), purchaseOrdersApi.list({ limit: 100 })])
      .then(([supplierResponse, orderResponse]) => {
        setSuppliers(supplierResponse.data.data);
        setOrders(orderResponse.data.data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    invoicesApi.list({ search, supplierId, purchaseOrderId, page })
      .then((response) => {
        if (!active) return;
        setItems(response.data.data);
        setMeta(response.data.meta);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, supplierId, purchaseOrderId, page, refreshKey]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invoices"
        description="What suppliers are charging. The stated total is validated independently."
        actions={<Link to="/invoices/new"><Button><Plus size={15} /> Record invoice</Button></Link>}
      />
      <Card
        actions={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search invoice number" />
            <select value={supplierId} onChange={(event) => { setSupplierId(event.target.value); setPage(1); }} className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary">
              <option value="">All suppliers</option>
              {suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}</option>)}
            </select>
            <select value={purchaseOrderId} onChange={(event) => { setPurchaseOrderId(event.target.value); setPage(1); }} className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary">
              <option value="">All purchase orders</option>
              {orders.map((order) => <option key={order._id} value={order._id}>{order.poNumber}</option>)}
            </select>
          </div>
        }
      >
        {error ? <ErrorMessage message={error} onRetry={() => setRefreshKey((value) => value + 1)} /> : loading ? <LoadingState /> : items.length ? (
          <>
            <DataTable
              columns={[
                { key: 'invoiceNumber', label: 'Invoice', render: (row) => <Link to={`/invoices/${row._id}`} className="font-medium text-primary hover:underline">{row.invoiceNumber}</Link> },
                { key: 'supplierId', label: 'Supplier', render: (row) => suppliers.find((supplier) => supplier._id === row.supplierId)?.name || '—' },
                { key: 'purchaseOrderId', label: 'PO', render: (row) => orders.find((order) => order._id === row.purchaseOrderId)?.poNumber || 'Unmatched' },
                { key: 'totalMinor', label: 'Total', render: (row) => formatINR(row.totalMinor) },
                { key: 'invoiceDate', label: 'Date', render: (row) => formatDate(row.invoiceDate) },
                { key: 'actions', label: '', render: (row) => <div className="flex justify-end"><Link to={`/invoices/${row._id}/edit`}><Button variant="ghost" size="sm">Correct</Button></Link></div> },
              ]}
              rows={items}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No invoices found" description="Record an invoice to compare it against deliveries and purchase orders." />
        )}
      </Card>
    </div>
  );
}
