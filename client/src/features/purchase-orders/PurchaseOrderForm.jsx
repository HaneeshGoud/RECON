import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { purchaseOrdersApi, suppliersApi } from '../../services/api.js';
import { calculateDocumentTotals, formatINR, minorToRupees, rupeesToMinor } from '../../utils/money.js';
import { toDateInput } from '../../utils/dates.js';
import { Button, DateField, Field, Input, Select, Textarea } from '../../components/common/forms.jsx';
import { Card, PageHeader, StatusBadge } from '../../components/common/display.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const emptyValues = () => ({
  poNumber: '',
  supplierId: '',
  orderDate: toDateInput(new Date()),
  expectedDeliveryDate: '',
  status: 'OPEN',
  items: [{ description: '', sku: '', quantity: 1, unitPrice: '', taxRate: 0 }],
  notes: '',
});

export default function PurchaseOrderForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { show } = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const { register, control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm({ defaultValues: emptyValues() });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watchedItems = watch('items');

  useEffect(() => {
    suppliersApi.list({ isActive: 'true', limit: 100 })
      .then((response) => setSuppliers(response.data.data))
      .catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    purchaseOrdersApi.get(id)
      .then((response) => {
        if (!active) return;
        const order = response.data.data.purchaseOrder;
        reset({
          poNumber: order.poNumber,
          supplierId: String(order.supplierId),
          orderDate: toDateInput(order.orderDate),
          expectedDeliveryDate: toDateInput(order.expectedDeliveryDate),
          status: order.status,
          items: order.items.map((item) => ({
            description: item.description,
            sku: item.sku || '',
            quantity: item.quantity,
            unitPrice: minorToRupees(item.unitPriceMinor),
            taxRate: item.taxRate,
          })),
          notes: order.notes || '',
        });
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, isEdit, reset]);

  const preview = useMemo(
    () => calculateDocumentTotals((watchedItems || []).map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitPriceMinor: rupeesToMinor(item.unitPrice),
      taxRate: Number(item.taxRate) || 0,
    }))),
    [watchedItems],
  );

  const submit = async (values) => {
    const payload = {
      poNumber: values.poNumber,
      supplierId: values.supplierId,
      orderDate: values.orderDate,
      expectedDeliveryDate: values.expectedDeliveryDate,
      status: values.status,
      items: values.items.map((item) => ({
        description: item.description,
        sku: item.sku || undefined,
        quantity: Number(item.quantity),
        unitPriceMinor: rupeesToMinor(item.unitPrice),
        taxRate: Number(item.taxRate) || 0,
      })),
      notes: values.notes || undefined,
    };
    try {
      if (isEdit) await purchaseOrdersApi.update(id, payload);
      else await purchaseOrdersApi.create(payload);
      show(isEdit ? 'Purchase order updated and marked for recalculation' : 'Purchase order created');
      navigate('/purchase-orders');
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading purchase order" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit purchase order' : 'New purchase order'}
        description="Record what was agreed with the supplier, line by line."
        actions={<Link to="/purchase-orders" className="text-sm font-medium text-primary hover:underline">Back to list</Link>}
      />
      {error && <ErrorMessage message={error} />}
      <form onSubmit={handleSubmit(submit)} className="space-y-6">
        <Card title="Order details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="PO number" required error={errors.poNumber?.message}>
              <Input error={errors.poNumber} {...register('poNumber', { required: 'PO number is required' })} />
            </Field>
            <Field label="Supplier" required error={errors.supplierId?.message}>
              <Select error={errors.supplierId} {...register('supplierId', { required: 'Select a supplier' })}>
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}</option>)}
              </Select>
            </Field>
            <Field label="Order date" required error={errors.orderDate?.message}>
              <DateField error={errors.orderDate} {...register('orderDate', { required: 'Order date is required' })} />
            </Field>
            <Field label="Expected delivery date" required error={errors.expectedDeliveryDate?.message}>
              <DateField error={errors.expectedDeliveryDate} {...register('expectedDeliveryDate', { required: 'Expected delivery date is required' })} />
            </Field>
            <Field label="Status">
              <Select {...register('status')} disabled={isEdit}>
                <option value="OPEN">Open</option>
                {isEdit && <option value="COMPLETE">Complete</option>}
                {isEdit && <option value="CANCELLED">Cancelled</option>}
              </Select>
              {isEdit && <p className="mt-1 text-xs text-muted">Use the detail page actions to mark an open order complete or cancelled.</p>}
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={2} {...register('notes')} />
            </Field>
          </div>
        </Card>

        <Card title="Line items" description="Quantities and prices are stored in integer paise.">
          <div className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-12">
                <Field label="Description" required className="sm:col-span-4" error={errors.items?.[index]?.description?.message}>
                  <Input error={errors.items?.[index]?.description} {...register(`items.${index}.description`, { required: 'Required' })} />
                </Field>
                <Field label="SKU" className="sm:col-span-2">
                  <Input {...register(`items.${index}.sku`)} />
                </Field>
                <Field label="Quantity" required className="sm:col-span-2" error={errors.items?.[index]?.quantity?.message}>
                  <Input type="number" min="1" step="1" error={errors.items?.[index]?.quantity} {...register(`items.${index}.quantity`, { required: 'Required', min: 1 })} />
                </Field>
                <Field label="Unit price (INR)" required className="sm:col-span-2" error={errors.items?.[index]?.unitPrice?.message}>
                  <Input type="number" min="0" step="0.01" error={errors.items?.[index]?.unitPrice} {...register(`items.${index}.unitPrice`, { required: 'Required', min: 0 })} />
                </Field>
                <Field label="Tax %" className="sm:col-span-1">
                  <Input type="number" min="0" max="100" step="0.01" {...register(`items.${index}.taxRate`, { min: 0, max: 100 })} />
                </Field>
                <div className="flex items-end justify-center sm:col-span-1">
                  <Button variant="ghost" onClick={() => remove(index)} aria-label="Remove line item"><Trash2 size={15} /></Button>
                </div>
              </div>
            ))}
            <Button variant="secondary" onClick={() => append({ description: '', sku: '', quantity: 1, unitPrice: '', taxRate: 0 })}>
              <Plus size={15} /> Add line item
            </Button>
          </div>
          <div className="mt-4 flex justify-end gap-6 border-t border-line pt-4 text-sm">
            <span className="text-muted">Subtotal: {formatINR(preview.subtotalMinor)}</span>
            <span className="text-muted">Tax: {formatINR(preview.taxMinor)}</span>
            <span className="font-semibold text-ink">Total: {formatINR(preview.totalMinor)}</span>
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Link to="/purchase-orders"><Button variant="secondary">Cancel</Button></Link>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : isEdit ? 'Save changes' : 'Create purchase order'}</Button>
        </div>
      </form>
    </div>
  );
}
