import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: path.join(projectRoot, '.env') });

const e2eUri = process.env.E2E_MONGODB_URI || '';
const primaryUri = process.env.MONGODB_URI || '';

function databaseName(uri) {
  if (!uri) return '';
  try {
    return decodeURIComponent(new URL(uri).pathname.replace(/^\//, '').split('?')[0]);
  } catch {
    const match = String(uri).match(/^[^/]+\/\/[^/]+\/([^?]*)/);
    return match ? decodeURIComponent(match[1]) : '';
  }
}

function redact(message) {
  return String(message).replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://***@');
}

const dbName = databaseName(e2eUri);
const primaryDbName = databaseName(primaryUri);

console.log(`[validate] e2e_configured=${Boolean(e2eUri)} database="${dbName}" primary_database="${primaryDbName || '(empty)'}"`);

if (!e2eUri) {
  console.error('[validate] FAIL: E2E_MONGODB_URI is empty');
  process.exit(1);
}
if (!/e2e|test/i.test(dbName)) {
  console.error('[validate] FAIL: database name must contain e2e or test');
  process.exit(1);
}
if (primaryDbName && primaryDbName === dbName) {
  console.error('[validate] FAIL: E2E database matches the primary database');
  process.exit(1);
}

const timer = setTimeout(() => {
  console.error('[validate] FAIL: connection timed out');
  process.exit(1);
}, 30000);

try {
  await mongoose.connect(e2eUri, { serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000 });
  assert.equal(mongoose.connection.name, dbName, 'connected database differs from configured E2E database');

  const ping = await mongoose.connection.db.admin().ping();
  assert.equal(ping.ok, 1, 'database ping failed');
  console.log('[validate] ping ok');

  const collectionName = `__recon_perm_check_${Date.now()}`;
  const collection = mongoose.connection.collection(collectionName);
  const inserted = await collection.insertOne({ probe: true, createdAt: new Date() });
  const found = await collection.countDocuments({ _id: inserted.insertedId, probe: true });
  assert.equal(found, 1, 'temporary write was not readable');
  await collection.deleteOne({ _id: inserted.insertedId });
  const remaining = await collection.countDocuments({ _id: inserted.insertedId });
  assert.equal(remaining, 0, 'temporary cleanup failed');
  await collection.drop();
  console.log('[validate] write and cleanup permissions ok');

  console.log(`[validate] PASS: database="${dbName}" isolated_from_primary=${dbName !== primaryDbName}`);
} catch (error) {
  console.error('[validate] FAIL:', redact(error.message));
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
  await mongoose.disconnect();
}
