import { ActivityLog } from '../models/ActivityLog.js';
import { parsePagination, buildPaginationMeta } from '../utils/pagination.js';
import { escapeRegex } from '../utils/query.js';

export async function logActivity({ ownerId, actorId, action, entityType, entityId = null, description, metadata = {} }) {
  return ActivityLog.create({ ownerId, actorId, action, entityType, entityId, description, metadata });
}

export async function listActivity(ownerId, query) {
  const filter = { ownerId };
  if (query.action) filter.action = query.action;
  if (query.entityType) filter.entityType = query.entityType;
  if (query.search) filter.description = { $regex: escapeRegex(query.search), $options: 'i' };

  const { page, limit, skip, sort } = parsePagination(query, ['createdAt']);
  const [items, total] = await Promise.all([
    ActivityLog.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta(total, page, limit) };
}
