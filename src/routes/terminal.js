/**
 * Terminal Routes
 * Proxy routes for gotty access
 * @module routes/terminal
 */

const express = require('express');
const router = express.Router();
const { createProxyMiddleware } = require('http-proxy-middleware');
const { validateToken, requireOnline } = require('../middleware/auth');
const sessionManager = require('../services/SessionManager');
const logger = require('../services/Logger');

/**
 * Create proxy middleware for terminal
 */
const createTerminalProxy = () => {
  return createProxyMiddleware({
    changeOrigin: true,
    ws: true,
    router: (req) => {
      const port = req.gottyPort;
      if (!port) {
        throw new Error('No gotty port available');
      }
      return `http://127.0.0.1:${port}`;
    },
    onError: (err, req, res) => {
      logger.error('Terminal proxy error', {
        error: err.message,
        token: req.params?.token,
        path: req.path
      });
      
      if (!res.headersSent) {
        res.status(502).json({
          success: false,
          error: 'Terminal unavailable',
          message: 'The terminal session may have expired or crashed'
        });
      }
    },
    onProxyReq: (proxyReq, req) => {
      logger.debug('Proxying request', {
        token: req.params?.token,
        target: `http://127.0.0.1:${req.gottyPort}`,
        path: req.path
      });
    }
  });
};

const terminalProxy = createTerminalProxy();

/**
 * @swagger
 * /terminal/{token}:
 *   get:
 *     summary: Access terminal (HTTP)
 *     description: Proxy HTTP requests to the gotty terminal. Supports both standard HTTP and WebSocket connections.
 *     tags: [Terminal]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token for authentication
 *         example: a1b2c3d4
 *     responses:
 *       200:
 *         description: Terminal HTML page served successfully
 *         content:
 *           text/html:
 *             schema:
 *               type: string
 *       404:
 *         description: Invalid or expired token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       502:
 *         description: Terminal unavailable or offline
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *   post:
 *     summary: Access terminal (POST)
 *     description: Proxy POST requests to the gotty terminal
 *     tags: [Terminal]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token for authentication
 *         example: a1b2c3d4
 *     responses:
 *       200:
 *         description: Request proxied successfully
 *       404:
 *         description: Invalid or expired token
 *       502:
 *         description: Terminal unavailable
 */
router.get('/:token', validateToken, requireOnline, terminalProxy);

/**
 * @swagger
 * /terminal/{token}:
 *   post:
 *     summary: Access terminal (POST)
 *     description: Proxy POST requests to the gotty terminal
 *     tags: [Terminal]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token for authentication
 *         example: a1b2c3d4
 *     responses:
 *       200:
 *         description: Request proxied successfully
 *       404:
 *         description: Invalid or expired token
 *       502:
 *         description: Terminal unavailable
 */
router.post('/:token', validateToken, requireOnline, terminalProxy);

/**
 * WebSocket handler setup
 * This should be called from server.js
 */
const setupWebSocket = (server) => {
  server.on('upgrade', (req, socket, head) => {
    // Extract token from URL
    const match = req.url.match(/^\/terminal\/([^\/\?]+)/);
    if (!match) {
      socket.destroy();
      return;
    }

    const token = match[1];
    const session = sessionManager.getSession(token);

    if (!session || session.status !== 'online') {
      logger.warn(`WebSocket upgrade failed for token ${token}`, {
        exists: !!session,
        status: session?.status
      });
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    // Update last accessed
    sessionManager.updateLastAccessed(token);

    // Attach session info to request
    req.gottyPort = session.gottyPort;

    // Upgrade WebSocket
    terminalProxy.upgrade(req, socket, head);
  });
};

module.exports = { router, setupWebSocket };
