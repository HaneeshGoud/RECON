import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema(
  {
    poLineItemId: { type: mongoose.Schema.Types.ObjectId },
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, default: 0, min: 0, max: 100 },
  },
  { _id: false },
);

const invoiceSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    invoiceNumber: { type: String, required: true, trim: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    purchaseOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurchaseOrder', index: true },
    invoiceDate: { type: Date, required: true },
    dueDate: { type: Date },
    items: { type: [invoiceItemSchema], required: true },
    currency: { type: String, default: 'INR' },
    subtotalMinor: { type: Number, required: true, min: 0 },
    taxMinor: { type: Number, required: true, min: 0 },
    totalMinor: { type: Number, required: true, min: 0 },
    submittedTotalMinor: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true },
    revisions: {
      type: [
        {
          correctedAt: { type: Date, default: Date.now },
          correctedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          fromItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

invoiceSchema.index({ ownerId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ ownerId: 1, supplierId: 1 });
invoiceSchema.index({ ownerId: 1, purchaseOrderId: 1 });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
