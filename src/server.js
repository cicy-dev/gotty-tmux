/**
 * Main Server Entry Point
 * Express server with WebSocket support
 */

const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cron = require('node-cron');
const swaggerUi = require('swagger-ui-express');

// Services
const logger = require('./services/Logger');
const portAllocator = require('./services/PortAllocator');
const tmuxManager = require('./services/TmuxManager');
const sessionManager = require('./services/SessionManager');
const gottyManager = require('./services/GottyManager');

// Routes
const apiRoutes = require('./routes/api');
const { router: terminalRouter, setupWebSocket } = require('./routes/terminal');

// Swagger
const swaggerSpecs = require('./config/swagger');

// Middleware
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

// Config
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      connectSrc: ["'self'", "ws:", "wss:"],
      frameSrc: ["'self'"],
      frameAncestors: ["*"] // Allow embedding in iframes
    }
  }
}));

app.use(cors({
  origin: true,
  credentials: true
}));

// Logging
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  }
}));

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(path.join(__dirname, '../web')));

// Swagger documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpecs, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Gotty Tmux Manager API'
}));

// API routes
app.use('/api', apiRoutes);

// Terminal proxy routes
app.use('/terminal', terminalRouter);

// Health check
app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: NODE_ENV,
    uptime: process.uptime()
  });
});

// Serve main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/index.html'));
});

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Setup WebSocket handling
setupWebSocket(server);

// Scheduled tasks
// Port recycling every 5 minutes
cron.schedule('*/5 * * * *', async () => {
  try {
    const recycled = await portAllocator.recycle();
    if (recycled > 0) {
      logger.info(`Scheduled port recycling: ${recycled} ports recycled`);
    }
  } catch (error) {
    logger.error('Port recycling failed', { error: error.message });
  }
});

// Tmux cleanup every hour
cron.schedule('0 * * * *', async () => {
  try {
    const cleaned = await tmuxManager.cleanup();
    if (cleaned > 0) {
      logger.info(`Scheduled tmux cleanup: ${cleaned} sessions cleaned`);
    }
  } catch (error) {
    logger.error('Tmux cleanup failed', { error: error.message });
  }
});

// Graceful shutdown
const gracefulShutdown = async (signal) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  // Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed');
  });

  // Save sessions
  sessionManager.saveSessions();

  // Kill all gotty processes
  const processes = gottyManager.getAllProcesses();
  for (const proc of processes) {
    try {
      gottyManager.stop(proc.token);
    } catch (e) {
      // Ignore
    }
  }

  // Clean up tmux sessions
  try {
    const sessions = await tmuxManager.listSessions();
    for (const session of sessions) {
      await tmuxManager.killSession(session);
    }
  } catch (e) {
    // Ignore
  }

  logger.info('Graceful shutdown complete');
  process.exit(0);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
server.listen(PORT, () => {
  logger.info(`Gotty-Tmux Manager started`, {
    port: PORT,
    environment: NODE_ENV,
    pid: process.pid
  });
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`📚 API docs: http://localhost:${PORT}/api-docs`);
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', { reason });
});
