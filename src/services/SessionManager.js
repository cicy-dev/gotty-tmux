/**
 * Session Manager Service
 * Central manager for all terminal sessions
 */

const { nanoid } = require('nanoid');
const logger = require('./Logger');
const tmuxManager = require('./TmuxManager');
const gottyManager = require('./GottyManager');
const portAllocator = require('./PortAllocator');

class SessionManager {
  constructor() {
    this.sessions = new Map(); // token -> session object
    this.dataFile = require('path').join(__dirname, '../../data/sessions.json');
    this.loadSessions();
  }

  /**
   * Generate unique token
   */
  generateToken() {
    return nanoid(8); // 8 character alphanumeric
  }

  /**
   * Load sessions from disk
   */
  loadSessions() {
    try {
      const fs = require('fs');
      if (fs.existsSync(this.dataFile)) {
        const data = JSON.parse(fs.readFileSync(this.dataFile, 'utf8'));
        for (const [token, session] of Object.entries(data)) {
          this.sessions.set(token, {
            ...session,
            status: 'offline' // Reset status on load
          });
        }
        logger.info(`Loaded ${this.sessions.size} sessions from disk`);
      }
    } catch (error) {
      logger.error('Failed to load sessions', { error: error.message });
    }
  }

  /**
   * Save sessions to disk
   */
  saveSessions() {
    try {
      const fs = require('fs');
      const data = Object.fromEntries(this.sessions);
      fs.writeFileSync(this.dataFile, JSON.stringify(data, null, 2));
    } catch (error) {
      logger.error('Failed to save sessions', { error: error.message });
    }
  }

  /**
   * Create new session
   */
  async createSession(options = {}) {
    const token = this.generateToken();
    const name = options.name || `session-${token.substring(0, 4)}`;

    try {
      // 1. Create tmux session
      const tmuxSession = await tmuxManager.createSession({
        sessionName: `gt_${token}`,
        workingDir: options.workingDir,
        commands: options.commands,
        env: options.env
      });

      // 2. Start gotty
      const gottyInfo = await gottyManager.start(token, tmuxSession.sessionName, {
        title: name
      });

      // 3. Create session record
      const session = {
        token,
        name,
        tmuxSession: tmuxSession.sessionName,
        gottyPort: gottyInfo.port,
        gottyPid: gottyInfo.pid,
        workingDir: options.workingDir || process.env.HOME,
        commands: options.commands || [],
        env: options.env || {},
        createdAt: new Date().toISOString(),
        lastAccessed: new Date().toISOString(),
        accessCount: 0,
        status: 'online'
      };

      this.sessions.set(token, session);
      this.saveSessions();

      logger.logSession('create', token, { name, port: gottyInfo.port });

      return {
        token,
        name,
        url: gottyInfo.url,
        embedCode: this.generateEmbedCode(token),
        createdAt: session.createdAt
      };

    } catch (error) {
      // Cleanup on error
      await this.cleanupSession(token);
      throw error;
    }
  }

  /**
   * Get session by token
   */
  getSession(token) {
    const session = this.sessions.get(token);
    if (!session) return null;

    // Check if gotty is still running
    const isHealthy = gottyManager.isHealthy(token);
    session.status = isHealthy ? 'online' : 'offline';

    return session;
  }

  /**
   * List all sessions
   */
  listSessions() {
    const sessions = [];
    
    for (const [token, session] of this.sessions.entries()) {
      const isHealthy = gottyManager.isHealthy(token);
      session.status = isHealthy ? 'online' : 'offline';
      
      sessions.push({
        token,
        name: session.name,
        createdAt: session.createdAt,
        lastAccessed: session.lastAccessed,
        accessCount: session.accessCount,
        status: session.status,
        url: `/terminal/${token}`
      });
    }

    // Sort by last accessed (most recent first)
    return sessions.sort((a, b) => 
      new Date(b.lastAccessed) - new Date(a.lastAccessed)
    );
  }

  /**
   * Delete session
   */
  async deleteSession(token) {
    const session = this.sessions.get(token);
    if (!session) {
      throw new Error('Session not found');
    }

    await this.cleanupSession(token);
    
    this.sessions.delete(token);
    this.saveSessions();

    logger.logSession('delete', token, { name: session.name });

    return { success: true };
  }

  /**
   * Restart session
   */
  async restartSession(token) {
    const session = this.sessions.get(token);
    if (!session) {
      throw new Error('Session not found');
    }

    // Stop current gotty
    gottyManager.stop(token);

    // Start new gotty
    const gottyInfo = await gottyManager.start(token, session.tmuxSession, {
      title: session.name
    });

    // Update session
    session.gottyPort = gottyInfo.port;
    session.gottyPid = gottyInfo.pid;
    session.status = 'online';
    this.saveSessions();

    logger.logSession('restart', token, { name: session.name, port: gottyInfo.port });

    return {
      token,
      name: session.name,
      url: gottyInfo.url,
      status: 'online'
    };
  }

  /**
   * Update last accessed
   */
  updateLastAccessed(token) {
    const session = this.sessions.get(token);
    if (session) {
      session.lastAccessed = new Date().toISOString();
      session.accessCount++;
      this.saveSessions();
    }
  }

  /**
   * Get gotty port for token
   */
  getGottyPort(token) {
    const session = this.sessions.get(token);
    return session?.gottyPort || null;
  }

  /**
   * Generate embed code
   */
  generateEmbedCode(token, options = {}) {
    const width = options.width || '100%';
    const height = options.height || '600';
    const host = options.host || '';
    
    return `<iframe 
  src="${host}/terminal/${token}"
  width="${width}"
  height="${height}"
  frameborder="0"
  allow="clipboard-read; clipboard-write"
></iframe>`;
  }

  /**
   * Cleanup session resources
   */
  async cleanupSession(token) {
    // Stop gotty
    gottyManager.stop(token);

    // Get session info
    const session = this.sessions.get(token);
    if (session) {
      // Kill tmux session
      await tmuxManager.killSession(session.tmuxSession);
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    const sessions = Array.from(this.sessions.values());
    const online = sessions.filter(s => s.status === 'online').length;
    
    return {
      total: sessions.length,
      online,
      offline: sessions.length - online,
      ports: portAllocator.getStats()
    };
  }
}

module.exports = new SessionManager();
