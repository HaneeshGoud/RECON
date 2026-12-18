import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, RefreshCw } from 'lucide-react';
import { discrepanciesApi, reconciliationApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { formatINR } from '../../utils/money.js';
import { Card, DataTable, PageHeader, Pagination, SearchInput, SeverityBadge, StatusBadge } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function Discrepancies() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [running, setRunning] = useState(false);
  const { show } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    discrepanciesApi.list({ status, type, severity, search, page })
      .then((response) => {
        if (!active) return;
        setItems(response.data.data);
        setMeta(response.data.meta);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status, type, severity, search, page, refreshKey]);

  const run = async () => {
    setRunning(true);
    try {
      const response = await reconciliationApi.runAll();
      show(`Reconciliation complete: ${response.data.data.summary.discrepanciesFound} discrepancies found`);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      show(requestError.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const filterClass = 'h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Discrepancies"
        description="Investigate and resolve issues detected by reconciliation."
        actions={<Button onClick={run} disabled={running}>{running ? <RefreshCw size={15} className="animate-spin" /> : <Play size={15} />} Run reconciliation</Button>}
      />
      <Card
        actions={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search discrepancies" />
            <select className={filterClass} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="INVESTIGATING">Investigating</option>
              <option value="RESOLVED">Resolved</option>
            </select>
            <select className={filterClass} value={severity} onChange={(event) => { setSeverity(event.target.value); setPage(1); }}>
              <option value="">All severities</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <select className={filterClass} value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}>
              <option value="">All types</option>
              <option value="SHORT_DELIVERY">Short delivery</option>
              <option value="OVER_INVOICING">Over invoicing</option>
              <option value="UNDER_INVOICING">Under invoicing</option>
              <option value="PRICE_MISMATCH">Price mismatch</option>
              <option value="INVOICE_TOTAL_MISMATCH">Invoice total mismatch</option>
              <option value="UNMATCHED_INVOICE">Unmatched invoice</option>
            </select>
          </div>
        }
      >
        {error ? <ErrorMessage message={error} onRetry={() => setRefreshKey((value) => value + 1)} /> : loading ? <LoadingState /> : items.length ? (
          <>
            <DataTable
              columns={[
                { key: 'type', label: 'Type', render: (row) => <span className="font-medium">{row.type.replaceAll('_', ' ')}</span> },
                { key: 'severity', label: 'Severity', render: (row) => <SeverityBadge severity={row.severity} /> },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
                { key: 'difference', label: 'Difference', render: (row) => row.difference },
                { key: 'impact', label: 'Financial impact', render: (row) => formatINR(row.financialImpactMinor) },
                { key: 'lastCheckedAt', label: 'Last checked', render: (row) => formatDate(row.lastCheckedAt) },
                { key: 'actions', label: '', render: (row) => <div className="flex justify-end"><Link to={`/discrepancies/${row._id}`}><Button variant="ghost" size="sm">Investigate</Button></Link></div> },
              ]}
              rows={items}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No discrepancies found" description="Run reconciliation after recording deliveries and invoices." />
        )}
      </Card>
    </div>
  );
}
