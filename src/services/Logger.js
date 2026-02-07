/**
 * Logger Service
 * Structured logging with Winston
 */

const winston = require('winston');
const path = require('path');

// Create logs directory if not exists
const logsDir = path.join(__dirname, '../../logs');

// Log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Console format (for development)
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...metadata }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(metadata).length > 0) {
      msg += ` ${JSON.stringify(metadata)}`;
    }
    return msg;
  })
);

class LoggerService {
  constructor() {
    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: logFormat,
      defaultMeta: { service: 'gotty-tmux-manager' },
      transports: [
        // Error log
        new winston.transports.File({
          filename: path.join(logsDir, 'error.log'),
          level: 'error',
          maxsize: 5242880, // 5MB
          maxFiles: 5
        }),
        // Combined log
        new winston.transports.File({
          filename: path.join(logsDir, 'combined.log'),
          maxsize: 5242880,
          maxFiles: 5
        }),
        // Access log
        new winston.transports.File({
          filename: path.join(logsDir, 'access.log'),
          level: 'info'
        }),
        // Session log
        new winston.transports.File({
          filename: path.join(logsDir, 'session.log')
        })
      ]
    });

    // Add console transport in development
    if (process.env.NODE_ENV !== 'production') {
      this.logger.add(new winston.transports.Console({
        format: consoleFormat
      }));
    }
  }

  info(message, meta = {}) {
    this.logger.info(message, meta);
  }

  error(message, meta = {}) {
    this.logger.error(message, meta);
  }

  warn(message, meta = {}) {
    this.logger.warn(message, meta);
  }

  debug(message, meta = {}) {
    this.logger.debug(message, meta);
  }

  // Access log
  logAccess(req, duration = null) {
    const meta = {
      method: req.method,
      url: req.url,
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      token: req.params?.token || req.query?.token,
      duration: duration
    };
    this.logger.info('Access', { ...meta, logType: 'access' });
  }

  // Session lifecycle log
  logSession(event, token, details = {}) {
    this.logger.info(`Session ${event}`, {
      logType: 'session',
      token,
      ...details
    });
  }
}

module.exports = new LoggerService();
