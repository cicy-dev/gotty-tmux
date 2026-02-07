/**
 * Tmux Manager Service
 * Manages tmux sessions
 */

const { exec, spawn } = require('child_process');
const { promisify } = require('util');
const logger = require('./Logger');

const execAsync = promisify(exec);

const TMUX_SOCKET_DIR = process.env.TMUX_SOCKET_DIR || '/tmp/tmux-gotty';

class TmuxManager {
  constructor() {
    this.ensureSocketDir();
  }

  /**
   * Ensure tmux socket directory exists
   */
  ensureSocketDir() {
    const fs = require('fs');
    if (!fs.existsSync(TMUX_SOCKET_DIR)) {
      fs.mkdirSync(TMUX_SOCKET_DIR, { recursive: true });
    }
  }

  /**
   * Generate unique session name
   */
  generateSessionName() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `gt_${timestamp}_${random}`;
  }

  /**
   * Check if session exists
   */
  async sessionExists(sessionName) {
    try {
      await execAsync(`tmux has-session -t ${sessionName}`);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Create new tmux session
   */
  async createSession(options = {}) {
    const sessionName = options.sessionName || this.generateSessionName();
    const workingDir = options.workingDir || process.env.HOME || '/tmp';
    const commands = options.commands || [];
    const env = options.env || {};

    try {
      // Check if session already exists
      if (await this.sessionExists(sessionName)) {
        logger.warn(`Tmux session ${sessionName} already exists`);
        return { sessionName, existed: true };
      }

      // Build tmux command
      const tmuxArgs = ['new-session', '-d', '-s', sessionName, '-c', workingDir];

      // Add environment variables
      for (const [key, value] of Object.entries(env)) {
        tmuxArgs.push('-e', `${key}=${value}`);
      }

      // Create session
      logger.info(`Creating tmux session: ${sessionName}`, { workingDir, commands });
      
      const result = spawn('tmux', tmuxArgs, {
        detached: false
      });

      await new Promise((resolve, reject) => {
        result.on('exit', (code) => {
          if (code === 0) {
            resolve();
          } else {
            reject(new Error(`tmux exit code: ${code}`));
          }
        });
        result.on('error', reject);
      });

      // Send initial commands if provided
      if (commands.length > 0) {
        await new Promise(resolve => setTimeout(resolve, 500)); // Wait for session to be ready
        
        for (const command of commands) {
          await this.sendKeys(sessionName, command);
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      logger.info(`Tmux session created: ${sessionName}`);
      
      return {
        sessionName,
        workingDir,
        commands,
        createdAt: new Date().toISOString()
      };

    } catch (error) {
      logger.error(`Failed to create tmux session: ${sessionName}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Send keys to tmux session
   */
  async sendKeys(sessionName, keys) {
    try {
      await execAsync(`tmux send-keys -t ${sessionName} '${keys.replace(/'/g, "'\"'\"'")}' C-m`);
      return true;
    } catch (error) {
      logger.error(`Failed to send keys to ${sessionName}`, { error: error.message });
      return false;
    }
  }

  /**
   * Kill tmux session
   */
  async killSession(sessionName) {
    try {
      if (await this.sessionExists(sessionName)) {
        await execAsync(`tmux kill-session -t ${sessionName}`);
        logger.info(`Tmux session killed: ${sessionName}`);
        return true;
      }
      return false;
    } catch (error) {
      logger.error(`Failed to kill tmux session: ${sessionName}`, { error: error.message });
      return false;
    }
  }

  /**
   * Get session info
   */
  async getSessionInfo(sessionName) {
    try {
      const { stdout } = await execAsync(
        `tmux display-message -t ${sessionName} -p '#{session_name}|#{session_created}|#{session_windows}|#{session_attached}'`
      );
      
      const parts = stdout.trim().split('|');
      return {
        name: parts[0],
        created: new Date(parseInt(parts[1]) * 1000).toISOString(),
        windows: parseInt(parts[2]),
        attached: parts[3] === '1'
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Capture pane content
   */
  async capturePane(sessionName, options = {}) {
    try {
      const lines = options.lines || 100;
      const { stdout } = await execAsync(
        `tmux capture-pane -t ${sessionName} -p -S -${lines}`
      );
      return stdout;
    } catch (error) {
      logger.error(`Failed to capture pane: ${sessionName}`, { error: error.message });
      throw error;
    }
  }

  /**
   * List all sessions
   */
  async listSessions() {
    try {
      const { stdout } = await execAsync('tmux list-sessions -F "#{session_name}" 2>/dev/null || echo ""');
      return stdout.trim().split('\n').filter(s => s && s.startsWith('gt_'));
    } catch (error) {
      return [];
    }
  }

  /**
   * Clean up dead sessions
   */
  async cleanup() {
    const sessions = await this.listSessions();
    let cleaned = 0;
    
    for (const session of sessions) {
      // Check if session has any attached clients
      try {
        const { stdout } = await execAsync(
          `tmux display-message -t ${session} -p '#{session_attached}'`
        );
        
        // If not attached and older than 24 hours, kill it
        if (stdout.trim() === '0') {
          const info = await this.getSessionInfo(session);
          const age = Date.now() - new Date(info.created).getTime();
          
          if (age > 24 * 60 * 60 * 1000) { // 24 hours
            await this.killSession(session);
            cleaned++;
          }
        }
      } catch (error) {
        // Session might be dead
      }
    }

    if (cleaned > 0) {
      logger.info(`Cleaned up ${cleaned} stale tmux sessions`);
    }

    return cleaned;
  }
}

module.exports = new TmuxManager();
