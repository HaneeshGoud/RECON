import app from './app.js';
import { env } from './config/environment.js';
import { connectDatabase } from './config/database.js';

async function start() {
  await connectDatabase();
  const server = app.listen(env.port, () => {
    console.log(`[recon] API listening on port ${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('[recon] startup failed:', error.message);
  process.exit(1);
});
