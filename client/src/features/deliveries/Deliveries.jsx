import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { deliveriesApi, purchaseOrdersApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { Card, DataTable, PageHeader, Pagination, SearchInput, StatusBadge } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';

export default function Deliveries() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    purchaseOrdersApi.list({ limit: 100 })
      .then((response) => setOrders(response.data.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    deliveriesApi.list({ search, purchaseOrderId, page })
      .then((response) => {
        if (!active) return;
        setItems(response.data.data);
        setMeta(response.data.meta);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, purchaseOrderId, page, refreshKey]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deliveries"
        description="What was actually received. Multiple partial deliveries are supported."
        actions={<Link to="/deliveries/new"><Button><Plus size={15} /> Record delivery</Button></Link>}
      />
      <Card
        actions={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search delivery reference" />
            <select
              value={purchaseOrderId}
              onChange={(event) => { setPurchaseOrderId(event.target.value); setPage(1); }}
              className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary"
            >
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
                { key: 'deliveryNumber', label: 'Reference' },
                { key: 'purchaseOrderId', label: 'Purchase order', render: (row) => orders.find((order) => order._id === row.purchaseOrderId)?.poNumber || '—' },
                { key: 'deliveryDate', label: 'Delivery date', render: (row) => formatDate(row.deliveryDate) },
                { key: 'items', label: 'Received', render: (row) => row.items.map((item) => `${item.description}: ${item.quantity}`).join(', ') },
                { key: 'revisions', label: 'Corrections', render: (row) => <StatusBadge status={row.revisions?.length ? 'INVESTIGATING' : 'ACTIVE'} /> },
                {
                  key: 'actions',
                  label: '',
                  render: (row) => (
                    <div className="flex justify-end">
                      <Link to={`/deliveries/${row._id}/edit`}><Button variant="ghost" size="sm">Correct</Button></Link>
                    </div>
                  ),
                },
              ]}
              rows={items}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No deliveries found" description="Record a delivery against an existing purchase order." />
        )}
      </Card>
    </div>
  );
}
