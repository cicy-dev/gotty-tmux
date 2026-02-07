/**
 * Gotty Manager Service
 * Manages gotty process lifecycle
 */

const { spawn } = require('child_process');
const path = require('path');
const logger = require('./Logger');
const portAllocator = require('./PortAllocator');

class GottyManager {
  constructor() {
    this.processes = new Map(); // token -> { pid, port, process, sessionName }
  }

  /**
   * Build gotty command arguments
   */
  buildArgs(port, options = {}) {
    const args = [
      '--port', port.toString(),
      '--permit-write', 'false',           // Readonly mode
      '--credential', '',                   // No built-in auth
      '--title-format', options.title || 'Terminal',
      '--reconnect', 'true',
      '--max-connection', '100',
      '--once', 'false'
    ];

    // Add tmux attach command
    const tmuxCommand = ['tmux', 'attach', '-t', options.sessionName];
    
    return { args, tmuxCommand };
  }

  /**
   * Start gotty process
   */
  async start(token, sessionName, options = {}) {
    // Allocate port
    const port = await portAllocator.allocate(token);

    try {
      const { args, tmuxCommand } = this.buildArgs(port, {
        ...options,
        sessionName
      });

      // Combine args with tmux command
      const allArgs = [...args, '--', ...tmuxCommand];

      logger.info(`Starting gotty for token ${token}`, { 
        port, 
        sessionName,
        args: allArgs.join(' ')
      });

      // Spawn gotty process
      const gottyProcess = spawn('gotty', allArgs, {
        detached: false,
        stdio: ['ignore', 'pipe', 'pipe']
      });

      // Store process info
      this.processes.set(token, {
        pid: gottyProcess.pid,
        port,
        process: gottyProcess,
        sessionName,
        startTime: Date.now()
      });

      // Update port with PID
      portAllocator.setPortPid(port, gottyProcess.pid);

      // Handle process output
      gottyProcess.stdout.on('data', (data) => {
        logger.debug(`Gotty stdout [${token}]: ${data.toString().trim()}`);
      });

      gottyProcess.stderr.on('data', (data) => {
        logger.debug(`Gotty stderr [${token}]: ${data.toString().trim()}`);
      });

      // Handle process exit
      gottyProcess.on('exit', (code, signal) => {
        logger.info(`Gotty process exited [${token}]`, { 
          code, 
          signal,
          duration: Date.now() - this.processes.get(token)?.startTime 
        });
        
        // Clean up
        this.processes.delete(token);
        portAllocator.release(port);
      });

      // Wait a moment for gotty to start
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Gotty start timeout'));
        }, 5000);

        gottyProcess.on('error', (err) => {
          clearTimeout(timeout);
          reject(err);
        });

        // Check if port is listening
        const checkInterval = setInterval(async () => {
          try {
            const net = require('net');
            const client = new net.Socket();
            client.connect(port, '127.0.0.1', () => {
              clearInterval(checkInterval);
              clearTimeout(timeout);
              client.destroy();
              resolve();
            });
            client.on('error', () => {
              // Not ready yet
            });
          } catch (err) {
            // Ignore
          }
        }, 500);
      });

      logger.info(`Gotty started successfully [${token}]`, { port, pid: gottyProcess.pid });
      
      return {
        port,
        pid: gottyProcess.pid,
        url: `/terminal/${token}`
      };

    } catch (error) {
      // Release port on error
      portAllocator.release(port);
      logger.error(`Failed to start gotty [${token}]`, { error: error.message });
      throw error;
    }
  }

  /**
   * Stop gotty process
   */
  stop(token) {
    const proc = this.processes.get(token);
    if (!proc) {
      logger.warn(`No gotty process found for token ${token}`);
      return false;
    }

    try {
      logger.info(`Stopping gotty [${token}]`, { pid: proc.pid });
      
      // Kill process
      process.kill(proc.pid, 'SIGTERM');
      
      // Force kill after timeout
      setTimeout(() => {
        try {
          process.kill(proc.pid, 'SIGKILL');
        } catch (e) {
          // Process already dead
        }
      }, 5000);

      this.processes.delete(token);
      return true;
    } catch (error) {
      logger.error(`Failed to stop gotty [${token}]`, { error: error.message });
      return false;
    }
  }

  /**
   * Restart gotty process
   */
  async restart(token, sessionManager) {
    const proc = this.processes.get(token);
    if (!proc) {
      throw new Error('Process not found');
    }

    const { sessionName } = proc;
    
    // Stop current process
    this.stop(token);

    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Start new process
    return this.start(token, sessionName);
  }

  /**
   * Get process info
   */
  getProcess(token) {
    return this.processes.get(token);
  }

  /**
   * Get all processes
   */
  getAllProcesses() {
    return Array.from(this.processes.entries()).map(([token, proc]) => ({
      token,
      ...proc
    }));
  }

  /**
   * Check if process is healthy
   */
  isHealthy(token) {
    const proc = this.processes.get(token);
    if (!proc) return false;

    try {
      process.kill(proc.pid, 0);
      return true;
    } catch (e) {
      return false;
    }
  }
}

module.exports = new GottyManager();
