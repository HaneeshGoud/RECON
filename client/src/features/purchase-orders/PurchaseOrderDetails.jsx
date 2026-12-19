import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Ban, CheckCircle2, Play, RefreshCw } from 'lucide-react';
import { purchaseOrdersApi, reconciliationApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { formatINR } from '../../utils/money.js';
import { Card, DataTable, PageHeader, SeverityBadge, StatusBadge } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function PurchaseOrderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { show } = useToast();
  const [order, setOrder] = useState(null);
  const [related, setRelated] = useState({ deliveries: [], invoices: [], discrepancies: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState('');

  const load = async () => {
    try {
      const [orderResponse, relatedResponse] = await Promise.all([
        purchaseOrdersApi.get(id),
        purchaseOrdersApi.related(id),
      ]);
      setOrder(orderResponse.data.data.purchaseOrder);
      setRelated(relatedResponse.data.data);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const run = async () => {
    setRunning(true);
    try {
      const response = await reconciliationApi.runForOrder(id);
      show(`Reconciliation complete: ${response.data.data.summary.discrepanciesFound} discrepancies found`);
      await load();
    } catch (requestError) {
      show(requestError.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const changeStatus = async (status) => {
    const label = status === 'COMPLETE' ? 'mark this purchase order as complete' : 'cancel this purchase order';
    if (!window.confirm(`Are you sure you want to ${label}? This cannot be undone.`)) return;
    setStatusUpdating(status);
    try {
      await purchaseOrdersApi.updateStatus(id, status);
      show(`Purchase order marked as ${status.toLowerCase()}`);
      await load();
    } catch (requestError) {
      show(requestError.message, 'error');
    } finally {
      setStatusUpdating('');
    }
  };

  if (loading) return <LoadingState label="Loading purchase order" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!order) return null;
  const isOpen = order.status === 'OPEN';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Purchase order ${order.poNumber}`}
        description={`Created ${formatDate(order.createdAt)}`}
        actions={
          <>
            <Link to="/purchase-orders"><Button variant="secondary">Back to list</Button></Link>
            {isOpen && <Link to={`/purchase-orders/${id}/edit`}><Button variant="secondary">Edit</Button></Link>}
            {isOpen && (
              <Button variant="secondary" disabled={!!statusUpdating} onClick={() => changeStatus('COMPLETE')}>
                {statusUpdating === 'COMPLETE' ? <RefreshCw size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} Mark complete
              </Button>
            )}
            {isOpen && (
              <Button variant="danger" disabled={!!statusUpdating} onClick={() => changeStatus('CANCELLED')}>
                {statusUpdating === 'CANCELLED' ? <RefreshCw size={15} className="animate-spin" /> : <Ban size={15} />} Cancel order
              </Button>
            )}
            <Button onClick={run} disabled={running}>
              {running ? <RefreshCw size={15} className="animate-spin" /> : <Play size={15} />} Reconcile
            </Button>
          </>
        }
      />

      <Card title="Order summary">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-xs text-muted">Status</dt><dd className="mt-1"><StatusBadge status={order.status} /></dd></div>
          <div><dt className="text-xs text-muted">Order date</dt><dd className="mt-1 text-sm">{formatDate(order.orderDate)}</dd></div>
          <div><dt className="text-xs text-muted">Expected delivery</dt><dd className="mt-1 text-sm">{formatDate(order.expectedDeliveryDate)}</dd></div>
          <div><dt className="text-xs text-muted">Subtotal</dt><dd className="mt-1 text-sm">{formatINR(order.subtotalMinor)}</dd></div>
          <div><dt className="text-xs text-muted">Tax</dt><dd className="mt-1 text-sm">{formatINR(order.taxMinor)}</dd></div>
          <div><dt className="text-xs text-muted">Total</dt><dd className="mt-1 text-base font-semibold">{formatINR(order.totalMinor)}</dd></div>
        </dl>
        {order.notes && <p className="mt-4 border-t border-line pt-4 text-sm text-muted">{order.notes}</p>}
      </Card>

      <Card title="Line items">
        <DataTable
          columns={[
            { key: 'description', label: 'Description' },
            { key: 'sku', label: 'SKU', render: (row) => row.sku || '-' },
            { key: 'quantity', label: 'Ordered' },
            { key: 'unitPriceMinor', label: 'Unit price', render: (row) => formatINR(row.unitPriceMinor) },
            { key: 'taxRate', label: 'Tax %', render: (row) => `${row.taxRate}%` },
          ]}
          rows={order.items}
          rowKey={(row) => row.lineItemId}
        />
      </Card>

      <Card title="Deliveries" description="Cumulative delivered quantities are used by reconciliation.">
        {related.deliveries.length ? <DataTable
          columns={[
            { key: 'deliveryNumber', label: 'Reference' },
            { key: 'deliveryDate', label: 'Date', render: (row) => formatDate(row.deliveryDate) },
            { key: 'items', label: 'Lines', render: (row) => row.items.map((item) => `${item.description}: ${item.quantity}`).join(', ') },
          ]}
          rows={related.deliveries}
        /> : <p className="text-sm text-muted">No deliveries recorded yet.</p>}
        <div className="pt-4"><Link to="/deliveries/new" className="text-xs font-medium text-primary hover:underline">Record a delivery</Link></div>
      </Card>

      <Card title="Invoices">
        {related.invoices.length ? <DataTable
          columns={[
            { key: 'invoiceNumber', label: 'Invoice', render: (row) => <Link className="text-primary hover:underline" to={`/invoices/${row._id}`}>{row.invoiceNumber}</Link> },
            { key: 'totalMinor', label: 'Total', render: (row) => formatINR(row.totalMinor) },
            { key: 'invoiceDate', label: 'Date', render: (row) => formatDate(row.invoiceDate) },
          ]}
          rows={related.invoices}
        /> : <p className="text-sm text-muted">No invoices recorded yet.</p>}
      </Card>

      <Card title="Discrepancies">
        {related.discrepancies.length ? <DataTable
          columns={[
            { key: 'type', label: 'Type', render: (row) => row.type.replaceAll('_', ' ') },
            { key: 'severity', label: 'Severity', render: (row) => <SeverityBadge severity={row.severity} /> },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
            { key: 'impact', label: 'Impact', render: (row) => formatINR(row.financialImpactMinor) },
          ]}
          rows={related.discrepancies}
          onRowClick={(row) => navigate(`/discrepancies/${row._id}`)}
        /> : <p className="text-sm text-muted">No active discrepancies for this purchase order.</p>}
      </Card>
    </div>
  );
}
