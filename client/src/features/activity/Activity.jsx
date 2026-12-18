import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { activityApi } from '../../services/api.js';
import { formatDateTime } from '../../utils/dates.js';
import { Card, DataTable, PageHeader, Pagination, SearchInput } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';

const actions = [
  'SUPPLIER_CREATED',
  'SUPPLIER_UPDATED',
  'SUPPLIER_ARCHIVED',
  'PURCHASE_ORDER_CREATED',
  'PURCHASE_ORDER_UPDATED',
  'DELIVERY_RECORDED',
  'DELIVERY_CORRECTED',
  'INVOICE_RECORDED',
  'INVOICE_CORRECTED',
  'RECONCILIATION_RUN',
  'DISCREPANCY_STATUS_CHANGED',
  'DISCREPANCY_NOTE_ADDED',
];

const entityTypes = ['SUPPLIER', 'PURCHASE_ORDER', 'DELIVERY', 'INVOICE', 'DISCREPANCY', 'RECONCILIATION'];

export default function Activity() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    activityApi.list({ action, entityType, search, page })
      .then((response) => {
        if (!active) return;
        setItems(response.data.data);
        setMeta(response.data.meta);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [action, entityType, search, page, refreshKey]);

  const filterClass = 'h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity"
        description="Immutable audit trail of changes and reconciliation runs."
        actions={<Button variant="secondary" onClick={() => setRefreshKey((value) => value + 1)}><RefreshCw size={15} /> Refresh</Button>}
      />
      <Card
        actions={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search activity" />
            <select className={filterClass} value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}>
              <option value="">All actions</option>
              {actions.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
            </select>
            <select className={filterClass} value={entityType} onChange={(event) => { setEntityType(event.target.value); setPage(1); }}>
              <option value="">All entities</option>
              {entityTypes.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
            </select>
          </div>
        }
      >
        {error ? <ErrorMessage message={error} onRetry={() => setRefreshKey((value) => value + 1)} /> : loading ? <LoadingState /> : items.length ? (
          <>
            <DataTable
              columns={[
                { key: 'createdAt', label: 'When', render: (row) => formatDateTime(row.createdAt) },
                { key: 'action', label: 'Action', render: (row) => <span className="font-medium">{row.action.replaceAll('_', ' ')}</span> },
                { key: 'entityType', label: 'Entity', render: (row) => row.entityType.replaceAll('_', ' ') },
                { key: 'description', label: 'Description' },
                { key: 'entityId', label: 'Record', render: (row) => row.entityId ? <span className="font-mono text-xs text-muted">{String(row.entityId).slice(-8)}</span> : '—' },
              ]}
              rows={items}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No activity found" description="Actions will appear here as the workspace is used." />
        )}
      </Card>
    </div>
  );
}
