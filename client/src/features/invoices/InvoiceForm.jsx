import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { invoicesApi, purchaseOrdersApi, suppliersApi } from '../../services/api.js';
import { calculateDocumentTotals, formatINR, minorToRupees, rupeesToMinor } from '../../utils/money.js';
import { toDateInput } from '../../utils/dates.js';
import { Button, DateField, Field, Input, Select, Textarea } from '../../components/common/forms.jsx';
import { Card, PageHeader } from '../../components/common/display.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function InvoiceForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { show } = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [poLines, setPoLines] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const { register, control, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      invoiceNumber: '',
      supplierId: '',
      purchaseOrderId: '',
      invoiceDate: toDateInput(new Date()),
      dueDate: '',
      statedTotal: '0.00',
      items: [{ poLineItemId: '', description: '', quantity: 1, unitPrice: '', taxRate: 0 }],
      notes: '',
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watchedItems = watch('items');
  const selectedOrderId = watch('purchaseOrderId');

  useEffect(() => {
    Promise.all([suppliersApi.list({ limit: 100 }), purchaseOrdersApi.list({ limit: 100 })])
      .then(([supplierResponse, orderResponse]) => {
        setSuppliers(supplierResponse.data.data);
        setOrders(orderResponse.data.data);
      })
      .catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (!isEdit) return undefined;
    let active = true;
    invoicesApi.get(id)
      .then((response) => {
        if (!active) return;
        const invoice = response.data.data.invoice;
        reset({
          invoiceNumber: invoice.invoiceNumber,
          supplierId: String(invoice.supplierId),
          purchaseOrderId: invoice.purchaseOrderId ? String(invoice.purchaseOrderId) : '',
          invoiceDate: toDateInput(invoice.invoiceDate),
          dueDate: toDateInput(invoice.dueDate),
          statedTotal: minorToRupees(invoice.submittedTotalMinor),
          items: invoice.items.map((item) => ({
            poLineItemId: item.poLineItemId ? String(item.poLineItemId) : '',
            description: item.description,
            quantity: item.quantity,
            unitPrice: minorToRupees(item.unitPriceMinor),
            taxRate: item.taxRate,
          })),
          notes: invoice.notes || '',
        });
        setError('');
      })
      .catch((requestError) => { if (active) setError(requestError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, isEdit, reset]);

  useEffect(() => {
    if (!selectedOrderId) { setPoLines([]); return undefined; }
    let active = true;
    purchaseOrdersApi.get(selectedOrderId)
      .then((response) => {
        if (active) setPoLines(response.data.data.purchaseOrder.items);
      })
      .catch(() => { if (active) setPoLines([]); });
    return () => { active = false; };
  }, [selectedOrderId]);

  const computed = useMemo(
    () => calculateDocumentTotals((watchedItems || []).map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitPriceMinor: rupeesToMinor(item.unitPrice),
      taxRate: Number(item.taxRate) || 0,
    }))),
    [watchedItems],
  );

  useEffect(() => {
    if (!isEdit) setValue('statedTotal', minorToRupees(computed.totalMinor));
  }, [computed.totalMinor, isEdit, setValue]);

  const submit = async (values) => {
    const payload = {
      invoiceNumber: values.invoiceNumber,
      supplierId: values.supplierId,
      purchaseOrderId: values.purchaseOrderId || null,
      invoiceDate: values.invoiceDate,
      dueDate: values.dueDate || null,
      submittedTotalMinor: rupeesToMinor(values.statedTotal),
      items: values.items.map((item) => ({
        poLineItemId: item.poLineItemId || null,
        description: item.description,
        quantity: Number(item.quantity),
        unitPriceMinor: rupeesToMinor(item.unitPrice),
        taxRate: Number(item.taxRate) || 0,
      })),
      notes: values.notes || undefined,
    };
    try {
      if (isEdit) await invoicesApi.update(id, payload);
      else await invoicesApi.create(payload);
      show(isEdit ? 'Invoice corrected' : 'Invoice recorded');
      navigate('/invoices');
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading invoice" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Correct invoice' : 'Record invoice'}
        description="Enter the total stated by the supplier; RECON validates it against line items."
        actions={<Link to="/invoices" className="text-sm font-medium text-primary hover:underline">Back to list</Link>}
      />
      {error && <ErrorMessage message={error} />}
      <form onSubmit={handleSubmit(submit)} className="space-y-6">
        <Card title="Invoice details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Invoice number" required error={errors.invoiceNumber?.message}>
              <Input error={errors.invoiceNumber} {...register('invoiceNumber', { required: 'Invoice number is required' })} />
            </Field>
            <Field label="Supplier" required error={errors.supplierId?.message}>
              <Select error={errors.supplierId} {...register('supplierId', { required: 'Select a supplier' })}>
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => <option key={supplier._id} value={supplier._id}>{supplier.name}</option>)}
              </Select>
            </Field>
            <Field label="Purchase order" hint="Leave empty for an unmatched invoice.">
              <Select {...register('purchaseOrderId')}>
                <option value="">No purchase order</option>
                {orders.map((order) => <option key={order._id} value={order._id}>{order.poNumber}</option>)}
              </Select>
            </Field>
            <Field label="Invoice date" required error={errors.invoiceDate?.message}>
              <DateField error={errors.invoiceDate} {...register('invoiceDate', { required: 'Invoice date is required' })} />
            </Field>
            <Field label="Due date">
              <DateField {...register('dueDate')} />
            </Field>
            <Field label="Supplier-stated total (₹)" required error={errors.statedTotal?.message} hint={`Calculated from lines: ${formatINR(computed.totalMinor)}`}>
              <Input type="number" min="0" step="0.01" error={errors.statedTotal} {...register('statedTotal', { required: 'Stated total is required', min: 0 })} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={2} {...register('notes')} />
            </Field>
          </div>
        </Card>

        <Card title="Invoice line items">
          <div className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-12">
                <Field label="PO line" className="sm:col-span-2">
                  <Select {...register(`items.${index}.poLineItemId`)}>
                    <option value="">Unmatched</option>
                    {poLines.map((line) => <option key={line.lineItemId} value={line.lineItemId}>{line.description}</option>)}
                  </Select>
                </Field>
                <Field label="Description" required className="sm:col-span-3" error={errors.items?.[index]?.description?.message}>
                  <Input error={errors.items?.[index]?.description} {...register(`items.${index}.description`, { required: 'Required' })} />
                </Field>
                <Field label="Qty" required className="sm:col-span-1" error={errors.items?.[index]?.quantity?.message}>
                  <Input type="number" min="1" step="1" error={errors.items?.[index]?.quantity} {...register(`items.${index}.quantity`, { required: 'Required', min: 1 })} />
                </Field>
                <Field label="Unit price (₹)" required className="sm:col-span-2" error={errors.items?.[index]?.unitPrice?.message}>
                  <Input type="number" min="0" step="0.01" error={errors.items?.[index]?.unitPrice} {...register(`items.${index}.unitPrice`, { required: 'Required', min: 0 })} />
                </Field>
                <Field label="Tax %" className="sm:col-span-2">
                  <Input type="number" min="0" max="100" step="0.01" {...register(`items.${index}.taxRate`, { min: 0, max: 100 })} />
                </Field>
                <div className="flex items-end justify-center sm:col-span-2">
                  <Button variant="ghost" onClick={() => remove(index)} aria-label="Remove line"><Trash2 size={15} /></Button>
                </div>
              </div>
            ))}
            <Button variant="secondary" onClick={() => append({ poLineItemId: '', description: '', quantity: 1, unitPrice: '', taxRate: 0 })}>
              <Plus size={15} /> Add line item
            </Button>
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Link to="/invoices"><Button variant="secondary">Cancel</Button></Link>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : isEdit ? 'Save correction' : 'Record invoice'}</Button>
        </div>
      </form>
    </div>
  );
}
