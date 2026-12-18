import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, ClipboardList, FileText, Play, RefreshCw, TriangleAlert, Users, Wallet } from 'lucide-react';
import { dashboardApi, reconciliationApi } from '../../services/api.js';
import { formatINR } from '../../utils/money.js';
import { Card, DataTable, MetricCard, PageHeader, SeverityBadge, StatusBadge } from '../../components/common/display.jsx';
import { EmptyState, ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { Button as ActionButton } from '../../components/common/forms.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const { show } = useToast();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await dashboardApi.overview();
      setData(response.data.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const runReconciliation = async () => {
    setRunning(true);
    try {
      const response = await reconciliationApi.runAll();
      show(`Reconciliation complete: ${response.data.data.summary.discrepanciesFound} discrepancies found`);
      await load();
    } catch (requestError) {
      show(requestError.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingState label="Loading dashboard" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!data) return null;

  const { metrics, recentDiscrepancies, recentTransactions, reconciliationHealth } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Reconciliation health and recent business activity."
        actions={
          <ActionButton onClick={runReconciliation} disabled={running}>
            {running ? <RefreshCw size={15} className="animate-spin" /> : <Play size={15} />}
            Run reconciliation
          </ActionButton>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Suppliers" value={metrics.totalSuppliers} icon={Users} />
        <MetricCard label="Purchase orders" value={metrics.totalPurchaseOrders} icon={ClipboardList} />
        <MetricCard label="Invoices" value={metrics.totalInvoices} icon={FileText} />
        <MetricCard label="Open discrepancies" value={metrics.openDiscrepancies} icon={TriangleAlert} />
        <MetricCard label="Financial exposure" value={formatINR(metrics.financialExposureMinor)} icon={Wallet} hint="Unresolved discrepancies" />
        <MetricCard label="Investigating" value={metrics.investigatingDiscrepancies} icon={Activity} />
        <MetricCard label="Resolved" value={metrics.resolvedDiscrepancies} />
        <MetricCard label="Deliveries" value={metrics.totalDeliveries} />
      </div>

      <Card
        title="Reconciliation health"
        description="Coverage across purchase orders and record completeness."
        actions={<span className="text-xs text-muted">Last run: {reconciliationHealth.lastReconciledAt ? new Date(reconciliationHealth.lastReconciledAt).toLocaleString() : 'Never'}</span>}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-line p-4">
            <p className="text-xs text-muted">Reconciled orders</p>
            <p className="mt-1 text-xl font-semibold text-ink">{reconciliationHealth.reconciled}</p>
          </div>
          <div className="rounded-md border border-line p-4">
            <p className="text-xs text-muted">Orders with discrepancies</p>
            <p className="mt-1 text-xl font-semibold text-ink">{reconciliationHealth.withDiscrepancies}</p>
          </div>
          <div className="rounded-md border border-line p-4">
            <p className="text-xs text-muted">Awaiting complete records</p>
            <p className="mt-1 text-xl font-semibold text-ink">{reconciliationHealth.awaitingRecords}</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Recent discrepancies" description="Latest issues requiring attention.">
          {recentDiscrepancies.length ? (
            <DataTable
              columns={[
                { key: 'type', label: 'Type', render: (row) => <span className="font-medium">{row.type.replaceAll('_', ' ')}</span> },
                { key: 'severity', label: 'Severity', render: (row) => <SeverityBadge severity={row.severity} /> },
                { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
                { key: 'impact', label: 'Impact', render: (row) => formatINR(row.financialImpactMinor) },
              ]}
              rows={recentDiscrepancies}
              onRowClick={(row) => navigate(`/discrepancies/${row._id}`)}
            />
          ) : (
            <EmptyState title="No discrepancies yet" description="Run reconciliation after recording deliveries and invoices." />
          )}
          <div className="pt-4">
            <Link to="/discrepancies" className="text-xs font-medium text-primary hover:underline">View all discrepancies</Link>
          </div>
        </Card>

        <Card title="Recent transactions" description="Newly created business records.">
          {recentTransactions.length ? (
            <ul className="divide-y divide-line">
              {recentTransactions.map((item) => (
                <li key={`${item.kind}-${item.reference}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-ink">{item.label}</p>
                    <p className="text-xs text-muted">{item.kind.replaceAll('_', ' ').toLowerCase()}</p>
                  </div>
                  <span className="text-xs text-muted">{new Date(item.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No transactions yet" description="Create a supplier and purchase order to begin." />
          )}
        </Card>
      </div>

      <Card title="Recent activity" description="Important user actions.">
        <ActivityList />
      </Card>

      <div className="flex justify-end">
        <ActionButton variant="secondary" onClick={load}>Refresh data</ActionButton>
      </div>
    </div>
  );
}

function ActivityList() {
  const [items, setItems] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    dashboardApi.recentActivity()
      .then((response) => { if (active) setItems(response.data.data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  if (failed) return <p className="text-sm text-danger">Activity could not be loaded.</p>;
  if (!items.length) return <EmptyState title="No activity recorded" description="Actions such as creating records and running reconciliation will appear here." />;
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item._id} className="flex items-start justify-between gap-4 py-2.5">
          <div>
            <p className="text-sm text-ink">{item.description}</p>
            <p className="text-xs text-muted">{item.action.replaceAll('_', ' ').toLowerCase()}</p>
          </div>
          <span className="whitespace-nowrap text-xs text-muted">{new Date(item.createdAt).toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}
