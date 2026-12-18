import mongoose from 'mongoose';

const discrepancyNoteSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorType: { type: String, enum: ['USER', 'SYSTEM'], default: 'USER' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const discrepancySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fingerprint: { type: String, required: true },
    purchaseOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder' },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    deliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery' },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
    type: {
      type: String,
      enum: [
        'SHORT_DELIVERY',
        'OVER_INVOICING',
        'UNDER_INVOICING',
        'PRICE_MISMATCH',
        'INVOICE_TOTAL_MISMATCH',
        'UNMATCHED_INVOICE',
      ],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      required: true,
      index: true,
    },
    expectedValue: { type: Number, required: true },
    actualValue: { type: Number, required: true },
    difference: { type: Number, required: true },
    financialImpactMinor: { type: Number, required: true, min: 0, default: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['OPEN', 'INVESTIGATING', 'RESOLVED'],
      default: 'OPEN',
      index: true,
    },
    description: { type: String, required: true },
    notes: { type: [discrepancyNoteSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    version: { type: Number, default: 1 },
    firstDetectedAt: { type: Date, default: Date.now },
    lastCheckedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

discrepancySchema.index({ ownerId: 1, fingerprint: 1 }, { unique: true });
discrepancySchema.index({ ownerId: 1, status: 1, isActive: 1 });
discrepancySchema.index({ ownerId: 1, purchaseOrderId: 1, isActive: 1 });
discrepancySchema.index({ ownerId: 1, invoiceId: 1, isActive: 1 });

export const Discrepancy = mongoose.model('Discrepancy', discrepancySchema);
