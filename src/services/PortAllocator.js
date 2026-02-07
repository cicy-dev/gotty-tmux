/**
 * Port Allocator Service
 * Manages port allocation, recycling and conflict detection
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const logger = require('./Logger');

const execAsync = promisify(exec);

const GOTTY_PORT_START = parseInt(process.env.GOTTY_PORT_START) || 18000;
const GOTTY_PORT_END = parseInt(process.env.GOTTY_PORT_END) || 18999;

class PortAllocator {
  constructor() {
    this.ports = new Map(); // port -> { status, token, lastUsed, pid }
    this.currentPort = GOTTY_PORT_START;
    this.recyclePool = new Set();
  }

  /**
   * Check if a port is available
   */
  async isPortAvailable(port) {
    try {
      // Check if port is in use
      const { stdout } = await execAsync(`lsof -ti:${port}`);
      return !stdout.trim(); // If no output, port is available
    } catch (error) {
      // lsof returns error if port not found, meaning it's available
      return true;
    }
  }

  /**
   * Allocate a new port
   */
  async allocate(token) {
    // First try to get from recycle pool
    for (const port of this.recyclePool) {
      if (await this.isPortAvailable(port)) {
        this.recyclePool.delete(port);
        this.ports.set(port, {
          status: 'allocated',
          token,
          lastUsed: Date.now(),
          pid: null
        });
        logger.info(`Port ${port} allocated from recycle pool`, { token, port });
        return port;
      }
    }

    // Find next available port
    let attempts = 0;
    const maxAttempts = GOTTY_PORT_END - GOTTY_PORT_START;

    while (attempts < maxAttempts) {
      if (this.currentPort > GOTTY_PORT_END) {
        this.currentPort = GOTTY_PORT_START;
      }

      const port = this.currentPort;

      if (!this.ports.has(port) || this.ports.get(port).status === 'released') {
        if (await this.isPortAvailable(port)) {
          this.ports.set(port, {
            status: 'allocated',
            token,
            lastUsed: Date.now(),
            pid: null
          });
          this.currentPort++;
          logger.info(`Port ${port} allocated`, { token, port });
          return port;
        }
      }

      this.currentPort++;
      attempts++;
    }

    throw new Error('No available ports');
  }

  /**
   * Release a port
   */
  release(port, pid = null) {
    if (this.ports.has(port)) {
      const info = this.ports.get(port);
      info.status = 'released';
      info.pid = pid;
      this.recyclePool.add(port);
      logger.info(`Port ${port} released`, { port, token: info.token });
    }
  }

  /**
   * Update port PID
   */
  setPortPid(port, pid) {
    if (this.ports.has(port)) {
      this.ports.get(port).pid = pid;
    }
  }

  /**
   * Get port by token
   */
  getPortByToken(token) {
    for (const [port, info] of this.ports.entries()) {
      if (info.token === token && info.status === 'allocated') {
        return port;
      }
    }
    return null;
  }

  /**
   * Get token by port
   */
  getTokenByPort(port) {
    const info = this.ports.get(port);
    return info?.status === 'allocated' ? info.token : null;
  }

  /**
   * Recycle dead ports
   */
  async recycle() {
    let recycledCount = 0;

    for (const [port, info] of this.ports.entries()) {
      if (info.status === 'allocated' && info.pid) {
        try {
          // Check if process is still running
          process.kill(info.pid, 0);
        } catch (error) {
          // Process doesn't exist
          if (!(await this.isPortAvailable(port))) {
            // Port still in use by something else
            logger.warn(`Port ${port} zombie detected`, { port, token: info.token });
          }
          this.release(port, info.pid);
          recycledCount++;
        }
      }
    }

    // Clean up recycle pool
    for (const port of this.recyclePool) {
      if (await this.isPortAvailable(port)) {
        this.ports.delete(port);
      }
    }

    if (recycledCount > 0) {
      logger.info(`Recycled ${recycledCount} ports`);
    }

    return recycledCount;
  }

  /**
   * Get port statistics
   */
  getStats() {
    const allocated = Array.from(this.ports.values()).filter(p => p.status === 'allocated').length;
    const released = this.recyclePool.size;
    const available = GOTTY_PORT_END - GOTTY_PORT_START + 1 - allocated;

    return {
      total: GOTTY_PORT_END - GOTTY_PORT_START + 1,
      allocated,
      released,
      available,
      range: `${GOTTY_PORT_START}-${GOTTY_PORT_END}`
    };
  }
}

module.exports = new PortAllocator();
