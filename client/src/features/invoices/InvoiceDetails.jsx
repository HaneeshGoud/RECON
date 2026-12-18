import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { discrepanciesApi, invoicesApi, purchaseOrdersApi, suppliersApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { formatINR } from '../../utils/money.js';
import { Card, DataTable, PageHeader, SeverityBadge, StatusBadge } from '../../components/common/display.jsx';
import { Button } from '../../components/common/forms.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';

export default function InvoiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [supplierName, setSupplierName] = useState('—');
  const [poNumber, setPoNumber] = useState('—');
  const [discrepancies, setDiscrepancies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await invoicesApi.get(id);
        if (!active) return;
        const record = response.data.data.invoice;
        setInvoice(record);
        const [suppliers, orders, issues] = await Promise.all([
          suppliersApi.list({ limit: 100 }),
          purchaseOrdersApi.list({ limit: 100 }),
          discrepanciesApi.list({ limit: 100 }),
        ]);
        if (!active) return;
        setSupplierName(suppliers.data.data.find((item) => item._id === record.supplierId)?.name || '—');
        setPoNumber(orders.data.data.find((item) => item._id === record.purchaseOrderId)?.poNumber || 'Unmatched');
        setDiscrepancies(issues.data.data.filter((item) => item.invoiceId === id));
        setError('');
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  if (loading) return <LoadingState label="Loading invoice" />;
  if (error) return <ErrorMessage message={error} />;
  if (!invoice) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Invoice ${invoice.invoiceNumber}`}
        description={`Recorded ${formatDate(invoice.createdAt)}`}
        actions={<><Link to="/invoices"><Button variant="secondary">Back to list</Button></Link><Link to={`/invoices/${id}/edit`}><Button variant="secondary">Correct</Button></Link></>}
      />
      <Card title="Invoice summary">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-xs text-muted">Supplier</dt><dd className="mt-1 text-sm">{supplierName}</dd></div>
          <div><dt className="text-xs text-muted">Purchase order</dt><dd className="mt-1 text-sm">{poNumber}</dd></div>
          <div><dt className="text-xs text-muted">Invoice date</dt><dd className="mt-1 text-sm">{formatDate(invoice.invoiceDate)}</dd></div>
          <div><dt className="text-xs text-muted">Due date</dt><dd className="mt-1 text-sm">{formatDate(invoice.dueDate)}</dd></div>
          <div><dt className="text-xs text-muted">Line-item total</dt><dd className="mt-1 text-sm">{formatINR(invoice.totalMinor)}</dd></div>
          <div><dt className="text-xs text-muted">Supplier-stated total</dt><dd className="mt-1 text-sm font-semibold">{formatINR(invoice.submittedTotalMinor)}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-muted">Corrections recorded: {invoice.revisions?.length || 0}</p>
      </Card>
      <Card title="Line items">
        <DataTable
          columns={[
            { key: 'description', label: 'Description' },
            { key: 'quantity', label: 'Invoiced qty' },
            { key: 'unitPriceMinor', label: 'Unit price', render: (row) => formatINR(row.unitPriceMinor) },
            { key: 'taxRate', label: 'Tax %', render: (row) => `${row.taxRate}%` },
          ]}
          rows={invoice.items}
          rowKey={(row, index) => row.poLineItemId || index}
        />
      </Card>
      <Card title="Related discrepancies">
        {discrepancies.length ? <DataTable
          columns={[
            { key: 'type', label: 'Type', render: (row) => row.type.replaceAll('_', ' ') },
            { key: 'severity', label: 'Severity', render: (row) => <SeverityBadge severity={row.severity} /> },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
            { key: 'impact', label: 'Impact', render: (row) => formatINR(row.financialImpactMinor) },
          ]}
          rows={discrepancies}
          onRowClick={(row) => navigate(`/discrepancies/${row._id}`)}
        /> : <p className="text-sm text-muted">No discrepancies linked to this invoice.</p>}
      </Card>
    </div>
  );
}
