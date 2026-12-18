import mongoose from 'mongoose';

const purchaseOrderItemSchema = new mongoose.Schema(
  {
    lineItemId: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
    },
    description: { type: String, required: true, trim: true },
    sku: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
  },
  { _id: false },
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    poNumber: { type: String, required: true, trim: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    orderDate: { type: Date, required: true },
    expectedDeliveryDate: { type: Date, required: true },
    items: { type: [purchaseOrderItemSchema], required: true },
    currency: { type: String, default: 'INR' },
    subtotalMinor: { type: Number, required: true, min: 0 },
    taxMinor: { type: Number, required: true, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['OPEN', 'COMPLETE', 'CANCELLED'],
      default: 'OPEN',
      index: true,
    },
    reconciliationStale: { type: Boolean, default: true, index: true },
    lastReconciledAt: { type: Date },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

purchaseOrderSchema.index({ ownerId: 1, poNumber: 1 }, { unique: true });
purchaseOrderSchema.index({ ownerId: 1, supplierId: 1 });
purchaseOrderSchema.index({ ownerId: 1, status: 1 });

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
