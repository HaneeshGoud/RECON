import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Play, Plus, RefreshCw } from 'lucide-react';
import { purchaseOrdersApi, reconciliationApi, suppliersApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { formatINR } from '../../utils/money.js';
import { Card, DataTable, PageHeader, Pagination, SearchInput, StatusBadge } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function PurchaseOrders() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [runningId, setRunningId] = useState(null);
  const { show } = useToast();

  useEffect(() => {
    suppliersApi.list({ isActive: 'true', limit: 100 })
      .then((response) => setSuppliers(response.data.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    purchaseOrdersApi.list({ search, status, supplierId, page })
      .then((response) => {
        if (!active) return;
        setItems(response.data.data);
        setMeta(response.data.meta);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, status, supplierId, page, refreshKey]);

  const supplierName = (id) => suppliers.find((supplier) => supplier._id === id)?.name || '—';

  const runOne = async (id) => {
    setRunningId(id);
    try {
      const response = await reconciliationApi.runForOrder(id);
      show(`Reconciliation complete: ${response.data.data.summary.discrepanciesFound} discrepancies found`);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      show(requestError.message, 'error');
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Orders"
        description="What the business agreed to purchase."
        actions={<Link to="/purchase-orders/new"><Button><Plus size={15} /> New purchase order</Button></Link>}
      />
      <Card
        actions={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search PO number" />
            <select
              value={status}
              onChange={(event) => { setStatus(event.target.value); setPage(1); }}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="COMPLETE">Complete</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select
              value={supplierId}
              onChange={(event) => { setSupplierId(event.target.value); setPage(1); }}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary"
            >
              <option value="">All suppliers</option>
              {suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}</option>)}
            </select>
          </div>
        }
      >
        {error ? <ErrorMessage message={error} onRetry={() => setRefreshKey((value) => value + 1)} /> : loading ? <LoadingState /> : items.length ? (
          <>
            <DataTable
              columns={[
                { key: 'poNumber', label: 'PO number', render: (row) => <Link to={`/purchase-orders/${row._id}`} className="font-medium text-primary hover:underline">{row.poNumber}</Link> },
                { key: 'supplier', label: 'Supplier', render: (row) => supplierName(row.supplierId) },
                { key: 'totalMinor', label: 'Total', render: (row) => formatINR(row.totalMinor) },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
                { key: 'orderDate', label: 'Order date', render: (row) => formatDate(row.orderDate) },
                {
                  key: 'actions',
                  label: '',
                  render: (row) => (
                    <div className="flex justify-end gap-1">
                      <Link to={`/purchase-orders/${row._id}`}><Button variant="ghost" size="sm"><Eye size={14} /> View</Button></Link>
                      <Button variant="secondary" size="sm" disabled={runningId === row._id} onClick={() => runOne(row._id)}>
                        {runningId === row._id ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />} Reconcile
                      </Button>
                    </div>
                  ),
                },
              ]}
              rows={items}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No purchase orders found" description="Create a purchase order to begin the reconciliation workflow." />
        )}
      </Card>
    </div>
  );
}
