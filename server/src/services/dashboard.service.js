import mongoose from 'mongoose';
import { Supplier } from '../models/Supplier.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { Delivery } from '../models/Delivery.js';
import { Invoice } from '../models/Invoice.js';
import { Discrepancy } from '../models/Discrepancy.js';
import { listActivity } from './activity.service.js';

const identifier = (value) => String(value?._id || value);

export async function getDashboardOverview(ownerId) {
  const owner = new mongoose.Types.ObjectId(ownerId);
  const base = { ownerId: owner };

  const [
    totalSuppliers,
    totalPurchaseOrders,
    totalInvoices,
    totalDeliveries,
    openCount,
    investigatingCount,
    resolvedCount,
    exposureResult,
    recentDiscrepancies,
    recentOrders,
    recentDeliveries,
    recentInvoices,
    reconciledCount,
    discrepancyOrderIds,
    orderIds,
    reconciledOrder,
  ] = await Promise.all([
    Supplier.countDocuments({ ...base, isActive: true }),
    PurchaseOrder.countDocuments(base),
    Invoice.countDocuments(base),
    Delivery.countDocuments(base),
    Discrepancy.countDocuments({ ...base, isActive: true, status: 'OPEN' }),
    Discrepancy.countDocuments({ ...base, isActive: true, status: 'INVESTIGATING' }),
    Discrepancy.countDocuments({ ...base, isActive: true, status: 'RESOLVED' }),
    Discrepancy.aggregate([
      { $match: { ...base, isActive: true, status: { $ne: 'RESOLVED' } } },
      { $group: { _id: null, total: { $sum: '$financialImpactMinor' } } },
    ]),
    Discrepancy.find({ ...base, isActive: true }).sort({ createdAt: -1 }).limit(5).lean(),
    PurchaseOrder.find(base).sort({ createdAt: -1 }).limit(5).select('poNumber status totalMinor createdAt').lean(),
    Delivery.find(base).sort({ createdAt: -1 }).limit(5).select('deliveryNumber deliveryDate createdAt').lean(),
    Invoice.find(base).sort({ createdAt: -1 }).limit(5).select('invoiceNumber totalMinor createdAt').lean(),
    PurchaseOrder.countDocuments({ ...base, lastReconciledAt: { $ne: null } }),
    Discrepancy.distinct('purchaseOrderId', { ...base, isActive: true, purchaseOrderId: { $ne: null } }),
    PurchaseOrder.find(base).select('_id').lean(),
    PurchaseOrder.findOne({ ...base, lastReconciledAt: { $ne: null } })
      .sort({ lastReconciledAt: -1 })
      .select('lastReconciledAt')
      .lean(),
  ]);

  const ids = orderIds.map((order) => order._id);
  const [deliveredOrderIds, invoicedOrderIds] = await Promise.all([
    Delivery.distinct('purchaseOrderId', { ...base, purchaseOrderId: { $in: ids } }),
    Invoice.distinct('purchaseOrderId', { ...base, purchaseOrderId: { $in: ids } }),
  ]);
  const deliveredSet = new Set(deliveredOrderIds.map(identifier));
  const invoicedSet = new Set(invoicedOrderIds.map(identifier));
  const awaitingRecords = ids.filter(
    (id) => !deliveredSet.has(String(id)) || !invoicedSet.has(String(id)),
  ).length;

  const recentTransactions = [
    ...recentOrders.map((item) => ({ kind: 'PURCHASE_ORDER', label: item.poNumber, reference: identifier(item), createdAt: item.createdAt })),
    ...recentDeliveries.map((item) => ({ kind: 'DELIVERY', label: item.deliveryNumber, reference: identifier(item), createdAt: item.createdAt })),
    ...recentInvoices.map((item) => ({ kind: 'INVOICE', label: item.invoiceNumber, reference: identifier(item), createdAt: item.createdAt })),
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 8);

  return {
    metrics: {
      totalSuppliers,
      totalPurchaseOrders,
      totalInvoices,
      totalDeliveries,
      openDiscrepancies: openCount,
      investigatingDiscrepancies: investigatingCount,
      resolvedDiscrepancies: resolvedCount,
      financialExposureMinor: exposureResult[0]?.total || 0,
      currency: 'INR',
    },
    recentDiscrepancies,
    recentTransactions,
    reconciliationHealth: {
      reconciled: reconciledCount,
      withDiscrepancies: discrepancyOrderIds.length,
      awaitingRecords,
      lastReconciledAt: reconciledOrder?.lastReconciledAt || null,
    },
  };
}

export async function getRecentActivity(ownerId, query = {}) {
  return listActivity(ownerId, { ...query, limit: query.limit || 8 });
}
