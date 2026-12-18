import { Supplier } from '../models/Supplier.js';
import { ApiError } from '../utils/ApiError.js';
import { findOwned } from '../utils/ownership.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/query.js';

const normalize = (data) => ({
  ...data,
  email: data.email || undefined,
  contactPerson: data.contactPerson || undefined,
  phone: data.phone || undefined,
  address: data.address || undefined,
  notes: data.notes || undefined,
});

export async function listSuppliers(ownerId, query) {
  const filter = { ownerId };
  if (query.isActive === 'true' || query.isActive === 'false') {
    filter.isActive = query.isActive === 'true';
  }
  if (query.search) {
    const pattern = escapeRegex(query.search);
    filter.$or = [
      { name: { $regex: pattern, $options: 'i' } },
      { email: { $regex: pattern, $options: 'i' } },
      { contactPerson: { $regex: pattern, $options: 'i' } },
    ];
  }

  const { page, limit, skip, sort } = parsePagination(query, ['createdAt', 'name']);
  const [items, total] = await Promise.all([
    Supplier.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Supplier.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta(total, page, limit) };
}

export async function createSupplier(ownerId, data) {
  return Supplier.create({ ...normalize(data), ownerId });
}

export async function getSupplier(ownerId, id) {
  return findOwned(Supplier, ownerId, id, 'Supplier');
}

export async function updateSupplier(ownerId, id, data) {
  const supplier = await findOwned(Supplier, ownerId, id, 'Supplier');
  Object.assign(supplier, normalize(data));
  await supplier.save();
  return supplier;
}

export async function archiveSupplier(ownerId, id) {
  const supplier = await findOwned(Supplier, ownerId, id, 'Supplier');
  supplier.isActive = false;
  await supplier.save();
  return supplier;
}

export async function assertOwnedSupplier(ownerId, supplierId) {
  const supplier = await Supplier.findOne({ _id: supplierId, ownerId, isActive: true }).select('_id');
  if (!supplier) throw ApiError.validation('Supplier does not exist or is inactive', [{ field: 'supplierId', message: 'Invalid supplier' }]);
  return supplier;
}
