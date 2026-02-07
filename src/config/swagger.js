/**
 * Swagger Configuration
 * API Documentation for Gotty-Tmux Manager
 */

const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Gotty Tmux Manager API',
      version: '1.0.0',
      description: 'API for managing terminal sessions with gotty and tmux',
      contact: {
        name: 'API Support',
        email: 'support@example.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      },
      {
        url: 'http://localhost:3000/api',
        description: 'API base path'
      }
    ],
    tags: [
      {
        name: 'Sessions',
        description: 'Terminal session management endpoints'
      },
      {
        name: 'System',
        description: 'System information and health endpoints'
      },
      {
        name: 'Terminal',
        description: 'Terminal access endpoints'
      }
    ],
    components: {
      schemas: {
        Session: {
          type: 'object',
          properties: {
            token: {
              type: 'string',
              description: 'Unique session token',
              example: 'a1b2c3d4'
            },
            name: {
              type: 'string',
              description: 'Session name',
              example: 'dev-server'
            },
            createdAt: {
              type: 'string',
              format: 'date-time',
              description: 'Session creation timestamp'
            },
            lastAccessed: {
              type: 'string',
              format: 'date-time',
              description: 'Last access timestamp'
            },
            accessCount: {
              type: 'integer',
              description: 'Number of times accessed',
              example: 5
            },
            status: {
              type: 'string',
              enum: ['online', 'offline', 'restarting'],
              description: 'Current session status'
            },
            url: {
              type: 'string',
              description: 'Terminal access URL',
              example: '/terminal/a1b2c3d4'
            }
          }
        },
        CreateSessionRequest: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Optional session name',
              example: 'my-project'
            },
            workingDir: {
              type: 'string',
              description: 'Working directory for the session',
              example: '/home/user/project'
            },
            commands: {
              type: 'array',
              items: { type: 'string' },
              description: 'Commands to execute on session start',
              example: ['npm start', 'npm run dev']
            },
            env: {
              type: 'object',
              additionalProperties: { type: 'string' },
              description: 'Environment variables',
              example: { NODE_ENV: 'development' }
            }
          }
        },
        CreateSessionResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                token: { type: 'string' },
                name: { type: 'string' },
                url: { type: 'string' },
                embedCode: { type: 'string' },
                createdAt: { type: 'string', format: 'date-time' }
              }
            }
          }
        },
        ScreenshotResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                image: {
                  type: 'string',
                  description: 'Base64 encoded image or SVG'
                },
                text: {
                  type: 'string',
                  description: 'Raw terminal text'
                },
                html: {
                  type: 'string',
                  description: 'HTML formatted terminal content'
                },
                timestamp: {
                  type: 'integer',
                  description: 'Unix timestamp'
                }
              }
            }
          }
        },
        StatsResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                total: { type: 'integer', description: 'Total sessions' },
                online: { type: 'integer', description: 'Online sessions' },
                offline: { type: 'integer', description: 'Offline sessions' },
                ports: {
                  type: 'object',
                  properties: {
                    total: { type: 'integer' },
                    allocated: { type: 'integer' },
                    released: { type: 'integer' },
                    available: { type: 'integer' },
                    range: { type: 'string' }
                  }
                }
              }
            }
          }
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: { type: 'string', description: 'Error message' }
          }
        }
      }
    }
  },
  apis: ['./src/routes/*.js', './src/server.js'] // Path to the API docs
};

const specs = swaggerJsdoc(options);

module.exports = specs;
