'use strict';

require('dotenv').config();

const app              = require('./app');
const { initFileStore } = require('./config/fileStore');
const { connectRedis } = require('./config/redis');

const PORT = parseInt(process.env.PORT || '5000', 10);

async function startServer() {
  // 1. Initialize file-based DB
  await initFileStore(['users', 'projects', 'marketzones', 'assignments', 'otps']);

  // 2. Connect to Redis (gracefully degrades on failure)
  await connectRedis();

  // 3. Start HTTP server
  const server = app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════╗
║         VeriFakt API  — Running          ║
╠══════════════════════════════════════════╣
║  Port    : ${PORT}                            ║
║  Env     : ${(process.env.NODE_ENV || 'development').padEnd(12)} ║
║  Base URL: http://localhost:${PORT}/api/v1  ║
╚══════════════════════════════════════════╝
`);
  });

  // 4. Graceful shutdown
  const shutdown = (signal) => {
    console.log(`\n⚠️   ${signal} received. Shutting down gracefully...`);
    server.close(() => {
      console.log('✅  HTTP server closed.');
      process.exit(0);
    });

    // Force exit after 10 seconds
    setTimeout(() => {
      console.error('❌  Forced shutdown after timeout.');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    console.error('🔥 Unhandled Rejection:', reason);
    shutdown('unhandledRejection');
  });
}

startServer();
