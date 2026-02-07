/**
 * Authentication Middleware
 * Validates tokens for terminal access
 */

const sessionManager = require('../services/SessionManager');
const logger = require('../services/Logger');

/**
 * Validate token middleware
 */
const validateToken = (req, res, next) => {
  const token = req.params.token;
  
  if (!token) {
    return res.status(400).json({ 
      success: false, 
      error: 'Token is required' 
    });
  }

  const session = sessionManager.getSession(token);
  
  if (!session) {
    logger.warn(`Invalid token access attempt: ${token}`, {
      ip: req.ip,
      path: req.path
    });
    return res.status(404).json({ 
      success: false, 
      error: 'Invalid or expired token' 
    });
  }

  // Update last accessed
  sessionManager.updateLastAccessed(token);
  
  // Attach session to request
  req.session = session;
  req.gottyPort = session.gottyPort;
  
  next();
};

/**
 * Check if session is online
 */
const requireOnline = (req, res, next) => {
  if (req.session.status !== 'online') {
    return res.status(503).json({
      success: false,
      error: 'Session is offline',
      status: req.session.status
    });
  }
  next();
};

module.exports = {
  validateToken,
  requireOnline
};
