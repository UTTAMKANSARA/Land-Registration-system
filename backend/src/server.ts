import app from './app.js';
import { env } from './config/env.js';
import { closeDatabaseConnection } from './db/client.js';

const server = app.listen(env.PORT, () => {
  console.log(`eLand backend running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
  console.log(`Health endpoint: http://localhost:${env.PORT}/api/v1/health`);
  console.log(`Database health endpoint: http://localhost:${env.PORT}/api/v1/health/db`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await closeDatabaseConnection().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

export default server;
