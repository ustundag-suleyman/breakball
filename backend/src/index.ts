import { DEFAULT_SERVER_PORT } from '@breakball/shared';
import { createBreakballServer } from './server.js';

const port = Number(process.env.PORT) || DEFAULT_SERVER_PORT;
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
  : true;

const server = createBreakballServer({ port, corsOrigin });

server
  .start(port)
  .then((boundPort) => {
    console.log(`[breakball] Backend server listening on http://localhost:${boundPort}`);
  })
  .catch((err) => {
    console.error('[breakball] Failed to start server:', err);
    process.exit(1);
  });

async function shutdown(signal: string): Promise<void> {
  console.log(`[breakball] Received ${signal}, shutting down gracefully...`);
  await server.close();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
