import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

export function assertObjectId(value, label = 'Identifier') {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw ApiError.badRequest(`${label} is invalid`);
  }
}

export async function findOwned(Model, ownerId, id, label = 'Record') {
  assertObjectId(id, label);
  const document = await Model.findOne({ _id: id, ownerId });
  if (!document) throw ApiError.notFound(`${label} not found`);
  return document;
}
