import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Archive, Plus } from 'lucide-react';
import { suppliersApi } from '../../services/api.js';
import { formatDate } from '../../utils/dates.js';
import { Card, DataTable, Pagination, PageHeader, SearchInput, StatusBadge } from '../../components/common/display.jsx';
import { Button, DateField, Field, Input, Textarea } from '../../components/common/forms.jsx';
import { ConfirmDialog, EmptyState, ErrorMessage, LoadingState, Modal } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function Suppliers() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const { show } = useToast();

  useEffect(() => {
    let active = true;
    setLoading(true);
    suppliersApi.list({ search, page })
      .then((response) => {
        if (!active) return;
        setItems(response.data.data);
        setMeta(response.data.meta);
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, page, refreshKey]);

  const refresh = useCallback(() => setRefreshKey((value) => value + 1), []);

  const archive = async () => {
    try {
      await suppliersApi.archive(archiving._id);
      show('Supplier archived');
      setArchiving(null);
      refresh();
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        description="Manage the businesses you purchase from."
        actions={<Button onClick={() => setEditing({})}><Plus size={15} /> Add supplier</Button>}
      />
      <Card actions={<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Search suppliers" />}>
        {error ? <ErrorMessage message={error} onRetry={refresh} /> : loading ? <LoadingState /> : items.length ? (
          <>
            <DataTable
              columns={[
                { key: 'name', label: 'Supplier', render: (row) => <Link to={`/suppliers/${row._id}`} className="font-medium text-primary hover:underline">{row.name}</Link> },
                { key: 'contactPerson', label: 'Contact', render: (row) => row.contactPerson || '—' },
                { key: 'email', label: 'Email', render: (row) => row.email || '—' },
                { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
                { key: 'isActive', label: 'Status', render: (row) => <StatusBadge status={row.isActive ? 'ACTIVE' : 'CANCELLED'} /> },
                { key: 'createdAt', label: 'Created', render: (row) => formatDate(row.createdAt) },
                {
                  key: 'actions',
                  label: '',
                  render: (row) => (
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(row)}>Edit</Button>
                      <Button variant="ghost" size="sm" onClick={() => setArchiving(row)} aria-label="Archive supplier"><Archive size={14} /></Button>
                    </div>
                  ),
                },
              ]}
              rows={items}
            />
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No suppliers found" description="Add your first supplier to start creating purchase orders." action={<Button onClick={() => setEditing({})}><Plus size={15} /> Add supplier</Button>} />
        )}
      </Card>

      <SupplierForm supplier={editing} onClose={() => setEditing(null)} onSaved={refresh} />
      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive supplier"
        message={`Archive ${archiving?.name || ''}? Existing transaction history is preserved.`}
        confirmLabel="Archive"
        onCancel={() => setArchiving(null)}
        onConfirm={archive}
      />
    </div>
  );
}

function SupplierForm({ supplier, onClose, onSaved }) {
  const isEdit = Boolean(supplier?._id);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      name: supplier?.name || '',
      contactPerson: supplier?.contactPerson || '',
      email: supplier?.email || '',
      phone: supplier?.phone || '',
      address: supplier?.address || '',
      notes: supplier?.notes || '',
    },
  });
  const { show } = useToast();

  useEffect(() => {
    if (supplier) reset({
      name: supplier.name || '',
      contactPerson: supplier.contactPerson || '',
      email: supplier.email || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
      notes: supplier.notes || '',
    });
  }, [supplier, reset]);

  const submit = async (values) => {
    try {
      if (isEdit) await suppliersApi.update(supplier._id, values);
      else await suppliersApi.create(values);
      show(isEdit ? 'Supplier updated' : 'Supplier created');
      onClose();
      onSaved();
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  return (
    <Modal
      open={Boolean(supplier)}
      onClose={onClose}
      title={isEdit ? 'Edit supplier' : 'Add supplier'}
      description="Supplier details are used across purchase orders and invoices."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="supplier-form" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save supplier'}</Button></>}
    >
      <form id="supplier-form" onSubmit={handleSubmit(submit)} className="grid gap-4 sm:grid-cols-2">
        <Field label="Supplier name" required error={errors.name?.message}>
          <Input error={errors.name} {...register('name', { required: 'Supplier name is required' })} />
        </Field>
        <Field label="Contact person" error={errors.contactPerson?.message}>
          <Input error={errors.contactPerson} {...register('contactPerson')} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" error={errors.email} {...register('email', { pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email' } })} />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <Input error={errors.phone} {...register('phone', { pattern: { value: /^\+?[0-9][0-9\s-]{5,19}$/, message: 'Enter a valid phone number' } })} />
        </Field>
        <Field label="Address" className="sm:col-span-2">
          <Textarea rows={2} {...register('address')} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea rows={2} {...register('notes')} />
        </Field>
      </form>
    </Modal>
  );
}
