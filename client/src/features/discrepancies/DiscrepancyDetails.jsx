import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { CheckCircle2, Search } from 'lucide-react';
import { discrepanciesApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { formatINR } from '../../utils/money.js';
import { Card, PageHeader, SeverityBadge, StatusBadge } from '../../components/common/display.jsx';
import { Button, Field, Textarea } from '../../components/common/forms.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function DiscrepancyDetails() {
  const { id } = useParams();
  const { show } = useToast();
  const [discrepancy, setDiscrepancy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm();

  const load = async () => {
    try {
      const response = await discrepanciesApi.get(id);
      setDiscrepancy(response.data.data.discrepancy);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const changeStatus = async (status) => {
    try {
      const response = await discrepanciesApi.updateStatus(id, status);
      setDiscrepancy(response.data.data.discrepancy);
      show(`Discrepancy marked ${status.toLowerCase()}`);
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  const addNote = async (values) => {
    try {
      const response = await discrepanciesApi.addNote(id, values.text);
      setDiscrepancy(response.data.data.discrepancy);
      reset({ text: '' });
      show('Investigation note added');
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading discrepancy" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!discrepancy) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={discrepancy.type.replaceAll('_', ' ')}
        description={`First detected ${formatDate(discrepancy.firstDetectedAt)} · last checked ${formatDate(discrepancy.lastCheckedAt)}`}
        actions={
          <>
            <Link to="/discrepancies"><Button variant="secondary">Back to list</Button></Link>
            {discrepancy.status !== 'INVESTIGATING' && <Button variant="secondary" onClick={() => changeStatus('INVESTIGATING')}><Search size={15} /> Investigate</Button>}
            {discrepancy.status !== 'RESOLVED' && <Button onClick={() => changeStatus('RESOLVED')}><CheckCircle2 size={15} /> Resolve</Button>}
            {discrepancy.status === 'RESOLVED' && <Button variant="secondary" onClick={() => changeStatus('OPEN')}>Reopen</Button>}
          </>
        }
      />

      <Card title="Discrepancy details">
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={discrepancy.severity} />
          <StatusBadge status={discrepancy.status} />
          <StatusBadge status={discrepancy.isActive ? 'ACTIVE' : 'CANCELLED'} />
        </div>
        <p className="mt-4 text-sm text-ink">{discrepancy.description}</p>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-xs text-muted">Expected</dt><dd className="mt-1 text-sm font-semibold">{discrepancy.expectedValue}</dd></div>
          <div><dt className="text-xs text-muted">Actual</dt><dd className="mt-1 text-sm font-semibold">{discrepancy.actualValue}</dd></div>
          <div><dt className="text-xs text-muted">Difference</dt><dd className="mt-1 text-sm font-semibold">{discrepancy.difference}</dd></div>
          <div><dt className="text-xs text-muted">Financial impact</dt><dd className="mt-1 text-sm font-semibold text-danger">{formatINR(discrepancy.financialImpactMinor)}</dd></div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-4 border-t border-line pt-4 text-xs text-muted">
          {discrepancy.purchaseOrderId && <Link className="text-primary hover:underline" to={`/purchase-orders/${discrepancy.purchaseOrderId}`}>View purchase order</Link>}
          {discrepancy.invoiceId && <Link className="text-primary hover:underline" to={`/invoices/${discrepancy.invoiceId}`}>View invoice</Link>}
          <span>Recalculation version: {discrepancy.version}</span>
          {discrepancy.resolvedAt && <span>Resolved: {formatDate(discrepancy.resolvedAt)}</span>}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Investigation notes" description="Notes are preserved when reconciliation runs again.">
          {discrepancy.notes?.length ? (
            <ul className="space-y-3">
              {[...discrepancy.notes].reverse().map((note) => (
                <li key={note._id} className="rounded-md border border-line p-3">
                  <p className="text-sm text-ink">{note.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    {note.authorType === 'SYSTEM' ? 'System' : 'User'} · {formatDate(note.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">No notes yet. Record what you found during investigation.</p>}
        </Card>
        <Card title="Add a note">
          <form onSubmit={handleSubmit(addNote)} className="space-y-4">
            <Field label="Note" required>
              <Textarea rows={5} placeholder="Describe the investigation finding or resolution action" {...register('text', { required: 'Enter a note' })} />
            </Field>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Add note'}</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
