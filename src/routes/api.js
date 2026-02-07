/**
 * API Routes
 * REST API endpoints for session management
 * @module routes/api
 */

const express = require('express');
const router = express.Router();
const sessionManager = require('../services/SessionManager');
const screenshotService = require('../services/ScreenshotService');
const gottyManager = require('../services/GottyManager');
const portAllocator = require('../services/PortAllocator');
const logger = require('../services/Logger');

/**
 * @swagger
 * /api/sessions:
 *   get:
 *     summary: List all sessions
 *     description: Retrieves a list of all terminal sessions sorted by last accessed time
 *     tags: [Sessions]
 *     responses:
 *       200:
 *         description: List of sessions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Session'
 *                 count:
 *                   type: integer
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/sessions', async (req, res, next) => {
  try {
    const sessions = sessionManager.listSessions();
    res.json({
      success: true,
      data: sessions,
      count: sessions.length
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/sessions:
 *   post:
 *     summary: Create new session
 *     description: Creates a new terminal session with tmux and gotty
 *     tags: [Sessions]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateSessionRequest'
 *           examples:
 *             basic:
 *               summary: Basic session
 *               value:
 *                 name: "dev-server"
 *             withCommands:
 *               summary: Session with commands
 *               value:
 *                 name: "my-project"
 *                 workingDir: "/home/user/project"
 *                 commands: ["npm install", "npm start"]
 *                 env:
 *                   NODE_ENV: "development"
 *     responses:
 *       201:
 *         description: Session created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CreateSessionResponse'
 *       400:
 *         description: Invalid request parameters
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 */
router.post('/sessions', async (req, res, next) => {
  try {
    const { name, workingDir, commands, env } = req.body;
    
    const result = await sessionManager.createSession({
      name,
      workingDir,
      commands: commands ? (Array.isArray(commands) ? commands : [commands]) : [],
      env
    });

    res.status(201).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/sessions/{token}:
 *   get:
 *     summary: Get session details
 *     description: Retrieves detailed information about a specific session
 *     tags: [Sessions]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token
 *         example: a1b2c3d4
 *     responses:
 *       200:
 *         description: Session details retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *                     name:
 *                       type: string
 *                     workingDir:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     lastAccessed:
 *                       type: string
 *                       format: date-time
 *                     accessCount:
 *                       type: integer
 *                     status:
 *                       type: string
 *                       enum: [online, offline]
 *                     url:
 *                       type: string
 *                     embedCode:
 *                       type: string
 *       404:
 *         description: Session not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/sessions/:token', async (req, res, next) => {
  try {
    const { token } = req.params;
    const session = sessionManager.getSession(token);
    
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    res.json({
      success: true,
      data: {
        token,
        name: session.name,
        workingDir: session.workingDir,
        createdAt: session.createdAt,
        lastAccessed: session.lastAccessed,
        accessCount: session.accessCount,
        status: session.status,
        url: `/terminal/${token}`,
        embedCode: sessionManager.generateEmbedCode(token, {
          host: `${req.protocol}://${req.get('host')}`
        })
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/sessions/{token}:
 *   delete:
 *     summary: Delete session
 *     description: Deletes a terminal session and cleans up resources
 *     tags: [Sessions]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token
 *         example: a1b2c3d4
 *     responses:
 *       200:
 *         description: Session deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *       404:
 *         description: Session not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 */
router.delete('/sessions/:token', async (req, res, next) => {
  try {
    const { token } = req.params;
    const result = await sessionManager.deleteSession(token);
    
    res.json({
      success: true,
      message: 'Session deleted successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/sessions/{token}/restart:
 *   post:
 *     summary: Restart session
 *     description: Restarts the gotty process for a session
 *     tags: [Sessions]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token
 *         example: a1b2c3d4
 *     responses:
 *       200:
 *         description: Session restarted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *                     name:
 *                       type: string
 *                     url:
 *                       type: string
 *                     status:
 *                       type: string
 *       404:
 *         description: Session not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 */
router.post('/sessions/:token/restart', async (req, res, next) => {
  try {
    const { token } = req.params;
    const result = await sessionManager.restartSession(token);
    
    res.json({
      success: true,
      message: 'Session restarted successfully',
      data: result
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/sessions/{token}/screenshot:
 *   get:
 *     summary: Get session screenshot
 *     description: Captures and returns a screenshot of the terminal session
 *     tags: [Sessions]
 *     parameters:
 *       - in: path
 *         name: token
 *         required: true
 *         schema:
 *           type: string
 *         description: Session token
 *         example: a1b2c3d4
 *       - in: query
 *         name: lines
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Number of lines to capture
 *     responses:
 *       200:
 *         description: Screenshot captured successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ScreenshotResponse'
 *       404:
 *         description: Session not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to capture screenshot
 */
router.get('/sessions/:token/screenshot', async (req, res, next) => {
  try {
    const { token } = req.params;
    const { lines } = req.query;
    
    const session = sessionManager.getSession(token);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    const screenshot = await screenshotService.capture(token, session.tmuxSession, {
      lines: lines ? parseInt(lines) : undefined
    });

    res.json({
      success: true,
      data: screenshot
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/stats:
 *   get:
 *     summary: Get system statistics
 *     description: Retrieves system statistics including session counts and port usage
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StatsResponse'
 *       500:
 *         description: Internal server error
 */
router.get('/stats', async (req, res, next) => {
  try {
    const stats = sessionManager.getStats();
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @swagger
 * /api/cleanup:
 *   post:
 *     summary: Trigger cleanup
 *     description: Triggers manual cleanup of ports and stale tmux sessions (admin endpoint)
 *     tags: [System]
 *     responses:
 *       200:
 *         description: Cleanup completed
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     portsRecycled:
 *                       type: integer
 *                       description: Number of ports recycled
 *                     sessionsCleaned:
 *                       type: integer
 *                       description: Number of stale sessions cleaned
 *       500:
 *         description: Internal server error
 */
router.post('/cleanup', async (req, res, next) => {
  try {
    const tmuxManager = require('../services/TmuxManager');
    
    // Clean up ports
    const portsRecycled = await portAllocator.recycle();
    
    // Clean up tmux sessions
    const sessionsCleaned = await tmuxManager.cleanup();
    
    res.json({
      success: true,
      data: {
        portsRecycled,
        sessionsCleaned
      }
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
