import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import { deliveriesApi, purchaseOrdersApi } from '../../services/api.js';
import { toDateInput } from '../../utils/dates.js';
import { Button, DateField, Field, Input, Select, Textarea } from '../../components/common/forms.jsx';
import { Card, PageHeader } from '../../components/common/display.jsx';
import { ErrorMessage, LoadingState } from '../../components/common/feedback.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function DeliveryForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { show } = useToast();
  const [orders, setOrders] = useState([]);
  const [poLines, setPoLines] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [error, setError] = useState('');
  const { register, control, handleSubmit, reset, watch, setValue, getValues, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      deliveryNumber: '',
      purchaseOrderId: '',
      deliveryDate: toDateInput(new Date()),
      items: [{ poLineItemId: '', description: '', quantity: 1 }],
      notes: '',
    },
  });
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'items' });
  const selectedOrderId = watch('purchaseOrderId');

  useEffect(() => {
    purchaseOrdersApi.list({ limit: 100 })
      .then((response) => setOrders(response.data.data))
      .catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    if (isEdit) {
      let active = true;
      deliveriesApi.get(id)
        .then((response) => {
          if (!active) return;
          const delivery = response.data.data.delivery;
          reset({
            deliveryNumber: delivery.deliveryNumber,
            purchaseOrderId: String(delivery.purchaseOrderId),
            deliveryDate: toDateInput(delivery.deliveryDate),
            items: delivery.items.map((item) => ({
              poLineItemId: String(item.poLineItemId),
              description: item.description,
              quantity: item.quantity,
            })),
            notes: delivery.notes || '',
          });
          setError('');
        })
        .catch((requestError) => { if (active) setError(requestError.message); })
        .finally(() => { if (active) setLoading(false); });
      return () => { active = false; };
    }
    return undefined;
  }, [id, isEdit, reset]);

  useEffect(() => {
    if (!selectedOrderId) { setPoLines([]); return undefined; }
    let active = true;
    purchaseOrdersApi.get(selectedOrderId)
      .then((response) => {
        if (!active) return;
        const lines = response.data.data.purchaseOrder.items;
        setPoLines(lines);
        const current = getValues('items');
        const valid = new Set(lines.map((line) => String(line.lineItemId)));
        if (!current.length || current.some((item) => !valid.has(String(item.poLineItemId)))) {
          replace([{ poLineItemId: '', description: '', quantity: 1 }]);
        }
      })
      .catch((requestError) => { if (active) setError(requestError.message); });
    return () => { active = false; };
  }, [selectedOrderId, getValues, replace]);

  const submit = async (values) => {
    const payload = {
      deliveryNumber: values.deliveryNumber,
      purchaseOrderId: values.purchaseOrderId,
      deliveryDate: values.deliveryDate,
      items: values.items.map((item) => ({
        poLineItemId: item.poLineItemId,
        description: item.description,
        quantity: Number(item.quantity),
      })),
      notes: values.notes || undefined,
    };
    try {
      if (isEdit) await deliveriesApi.update(id, payload);
      else await deliveriesApi.create(payload);
      show(isEdit ? 'Delivery corrected with audit history' : 'Delivery recorded');
      navigate('/deliveries');
    } catch (requestError) {
      show(requestError.message, 'error');
    }
  };

  if (loading) return <LoadingState label="Loading delivery" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Correct delivery' : 'Record delivery'}
        description="Quantities are added to the cumulative received total for each PO line."
        actions={<Link to="/deliveries" className="text-sm font-medium text-primary hover:underline">Back to list</Link>}
      />
      {error && <ErrorMessage message={error} />}
      <form onSubmit={handleSubmit(submit)} className="space-y-6">
        <Card title="Delivery details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Delivery reference" required error={errors.deliveryNumber?.message}>
              <Input error={errors.deliveryNumber} {...register('deliveryNumber', { required: 'Reference is required' })} />
            </Field>
            <Field label="Purchase order" required error={errors.purchaseOrderId?.message}>
              <Select error={errors.purchaseOrderId} {...register('purchaseOrderId', { required: 'Select a purchase order' })}>
                <option value="">Select purchase order</option>
                {orders.map((order) => <option key={order._id} value={order._id}>{order.poNumber}</option>)}
              </Select>
            </Field>
            <Field label="Delivery date" required error={errors.deliveryDate?.message}>
              <DateField error={errors.deliveryDate} {...register('deliveryDate', { required: 'Delivery date is required' })} />
            </Field>
            <Field label="Notes" className="sm:col-span-2">
              <Textarea rows={2} {...register('notes')} />
            </Field>
          </div>
        </Card>

        <Card title="Received line items" description="Select the purchase order line that was delivered.">
          <div className="space-y-4">
            {fields.map((field, index) => {
              const lineRegistration = register(`items.${index}.poLineItemId`, { required: 'Select a line item' });
              return (
                <div key={field.id} className="grid gap-3 rounded-md border border-line p-4 sm:grid-cols-12">
                  <Field label="PO line item" required className="sm:col-span-5" error={errors.items?.[index]?.poLineItemId?.message}>
                    <Select
                      error={errors.items?.[index]?.poLineItemId}
                      {...lineRegistration}
                      onChange={(event) => {
                        lineRegistration.onChange(event);
                        const line = poLines.find((item) => String(item.lineItemId) === event.target.value);
                        if (line) setValue(`items.${index}.description`, line.description);
                      }}
                    >
                      <option value="">Select line item</option>
                      {poLines.map((line) => (
                        <option key={line.lineItemId} value={line.lineItemId}>
                          {line.description} (ordered {line.quantity})
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Description" required className="sm:col-span-5" error={errors.items?.[index]?.description?.message}>
                    <Input error={errors.items?.[index]?.description} {...register(`items.${index}.description`, { required: 'Required' })} />
                  </Field>
                  <Field label="Delivered qty" required className="sm:col-span-1" error={errors.items?.[index]?.quantity?.message}>
                    <Input type="number" min="1" step="1" error={errors.items?.[index]?.quantity} {...register(`items.${index}.quantity`, { required: 'Required', min: 1 })} />
                  </Field>
                  <div className="flex items-end justify-center sm:col-span-1">
                    <Button variant="ghost" onClick={() => remove(index)} aria-label="Remove line"><Trash2 size={15} /></Button>
                  </div>
                </div>
              );
            })}
            <Button variant="secondary" onClick={() => append({ poLineItemId: '', description: '', quantity: 1 })}>
              <Plus size={15} /> Add line item
            </Button>
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Link to="/deliveries"><Button variant="secondary">Cancel</Button></Link>
          <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : isEdit ? 'Save correction' : 'Record delivery'}</Button>
        </div>
      </form>
    </div>
  );
}
