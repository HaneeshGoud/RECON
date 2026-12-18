import mongoose from 'mongoose';

const deliveryItemSchema = new mongoose.Schema(
  {
    poLineItemId: { type: mongoose.Schema.Types.ObjectId, required: true },
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const deliverySchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    deliveryNumber: { type: String, required: true, trim: true },
    purchaseOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      required: true,
      index: true,
    },
    deliveryDate: { type: Date, required: true },
    items: { type: [deliveryItemSchema], required: true },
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

deliverySchema.index({ ownerId: 1, deliveryNumber: 1 }, { unique: true });
deliverySchema.index({ ownerId: 1, purchaseOrderId: 1 });

export const Delivery = mongoose.model('Delivery', deliverySchema);
