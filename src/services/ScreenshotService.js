/**
 * Screenshot Service
 * Captures tmux pane content
 */

const { exec } = require('child_process');
const { promisify } = require('util');
const logger = require('./Logger');
const tmuxManager = require('./TmuxManager');

const execAsync = promisify(exec);

class ScreenshotService {
  constructor() {
    this.cache = new Map(); // token -> { data, timestamp }
    this.cacheTTL = parseInt(process.env.SCREENSHOT_CACHE_TTL) || 60; // seconds
  }

  /**
   * Capture tmux pane and convert to image
   */
  async capture(token, sessionName, options = {}) {
    const cacheKey = `${token}_${options.lines || 100}`;
    
    // Check cache
    const cached = this.cache.get(cacheKey);
    if (cached && (Date.now() - cached.timestamp) < this.cacheTTL * 1000) {
      return cached.data;
    }

    try {
      // Capture pane text
      const text = await tmuxManager.capturePane(sessionName, {
        lines: options.lines || 100
      });

      // Convert to simple HTML (with ANSI colors if possible)
      const html = this.textToHtml(text);

      // For now, return text representation
      // In production, you might want to use node-canvas to render actual image
      const result = {
        text: text,
        html: html,
        timestamp: Date.now(),
        // Base64 placeholder image (text screenshot)
        image: this.generateTextImage(text)
      };

      // Cache result
      this.cache.set(cacheKey, {
        data: result,
        timestamp: Date.now()
      });

      return result;

    } catch (error) {
      logger.error(`Screenshot failed for ${token}`, { error: error.message });
      throw error;
    }
  }

  /**
   * Convert terminal text to HTML
   */
  textToHtml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>')
      .replace(/\s/g, '&nbsp;');
  }

  /**
   * Generate a simple text-based image representation
   * (In production, use node-canvas for actual image generation)
   */
  generateTextImage(text) {
    // For now, return text as base64 data URL
    // This is a placeholder - real implementation would render to PNG
    const lines = text.split('\n').slice(-50); // Last 50 lines
    const displayText = lines.join('\n');
    
    // Create SVG representation
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="400">
        <rect width="100%" height="100%" fill="#1e1e1e"/>
        <text x="10" y="20" font-family="monospace" font-size="12" fill="#d4d4d4">
          ${lines.map((line, i) => 
            `<tspan x="10" dy="14">${this.escapeXml(line)}</tspan>`
          ).join('')}
        </text>
      </svg>
    `;
    
    const base64 = Buffer.from(svg).toString('base64');
    return `data:image/svg+xml;base64,${base64}`;
  }

  escapeXml(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * Clear cache for a token
   */
  clearCache(token) {
    for (const key of this.cache.keys()) {
      if (key.startsWith(`${token}_`)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clear all cache
   */
  clearAllCache() {
    this.cache.clear();
  }
}

module.exports = new ScreenshotService();
