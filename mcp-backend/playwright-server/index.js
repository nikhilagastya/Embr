import express from 'express';
import cors from 'cors';
import { chromium } from 'playwright';
import { readFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load configuration
const config = JSON.parse(readFileSync(join(__dirname, 'config.json'), 'utf-8'));

const app = express();
app.use(cors());
app.use(express.json());

// Browser instance management
let browser = null;
let context = null;
let page = null;

// Ensure screenshots directory exists
if (config.screenshots.enabled) {
  const screenshotsPath = join(__dirname, config.screenshots.path);
  if (!existsSync(screenshotsPath)) {
    mkdirSync(screenshotsPath, { recursive: true });
  }
}

// Initialize browser
async function initBrowser() {
  if (!browser) {
    console.log('🚀 Initializing Playwright browser...');
    browser = await chromium.launch({
      headless: config.browser.headless,
      args: config.browser.args
    });

    context = await browser.newContext({
      viewport: config.browser.viewport,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36'
    });

    page = await context.newPage();
    page.setDefaultTimeout(config.browser.timeout);

    console.log('✅ Browser initialized successfully');
  }
  return { browser, context, page };
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    browser: browser ? 'active' : 'inactive',
    timestamp: new Date().toISOString()
  });
});

// List available tools
app.get('/tools', async (req, res) => {
  try {
    const tools = [
      {
        name: 'browser_navigate',
        description: 'Navigate to a specific URL',
        parameters: {
          url: {
            type: 'string',
            description: 'The URL to navigate to',
            required: true
          }
        },
        category: 'automation',
        examples: [
          {
            query: 'Go to google.com',
            expectedParams: { url: 'https://google.com' },
            description: 'Navigate to Google homepage'
          }
        ]
      },
      {
        name: 'browser_click',
        description: 'Click on an element using a selector',
        parameters: {
          selector: {
            type: 'string',
            description: 'CSS selector or text to click',
            required: true
          }
        },
        category: 'automation',
        examples: [
          {
            query: 'Click the search button',
            expectedParams: { selector: 'button[type="submit"]' },
            description: 'Click a submit button'
          }
        ]
      },
      {
        name: 'browser_fill',
        description: 'Fill an input field with text',
        parameters: {
          selector: {
            type: 'string',
            description: 'CSS selector for the input field',
            required: true
          },
          text: {
            type: 'string',
            description: 'Text to fill in the field',
            required: true
          }
        },
        category: 'automation',
        examples: [
          {
            query: 'Search for cats',
            expectedParams: { selector: 'input[name="q"]', text: 'cats' },
            description: 'Fill search box with "cats"'
          }
        ]
      },
      {
        name: 'browser_screenshot',
        description: 'Take a screenshot of the current page',
        parameters: {
          fullPage: {
            type: 'boolean',
            description: 'Capture full page or just viewport',
            required: false
          }
        },
        category: 'automation',
        examples: [
          {
            query: 'Take a screenshot',
            expectedParams: { fullPage: false },
            description: 'Capture current viewport'
          }
        ]
      },
      {
        name: 'browser_evaluate',
        description: 'Execute JavaScript on the page',
        parameters: {
          script: {
            type: 'string',
            description: 'JavaScript code to execute',
            required: true
          }
        },
        category: 'automation',
        examples: [
          {
            query: 'Get page title',
            expectedParams: { script: 'document.title' },
            description: 'Return the page title'
          }
        ]
      },
      {
        name: 'browser_get_text',
        description: 'Get text content from a selector',
        parameters: {
          selector: {
            type: 'string',
            description: 'CSS selector to get text from',
            required: true
          }
        },
        category: 'automation',
        examples: [
          {
            query: 'Get the headline text',
            expectedParams: { selector: 'h1' },
            description: 'Extract h1 text content'
          }
        ]
      },
      {
        name: 'browser_wait_for_selector',
        description: 'Wait for an element to appear on the page',
        parameters: {
          selector: {
            type: 'string',
            description: 'CSS selector to wait for',
            required: true
          },
          timeout: {
            type: 'number',
            description: 'Timeout in milliseconds',
            required: false
          }
        },
        category: 'automation'
      },
      {
        name: 'browser_close',
        description: 'Close the browser and clean up',
        parameters: {},
        category: 'automation'
      }
    ];

    res.json({ tools });
  } catch (error) {
    console.error('Error listing tools:', error);
    res.status(500).json({ error: error.message });
  }
});

// Execute a tool
app.post('/execute', async (req, res) => {
  try {
    const { tool, params = {}, userId } = req.body;

    if (!tool) {
      return res.status(400).json({ error: 'Tool name is required' });
    }

    console.log(`🔧 Executing tool: ${tool} for user: ${userId || 'anonymous'}`);

    // Ensure browser is initialized
    await initBrowser();

    let result;

    switch (tool) {
      case 'browser_navigate': {
        const { url } = params;
        if (!url) {
          return res.status(400).json({ error: 'URL is required' });
        }

        // Add protocol if missing
        const fullUrl = url.startsWith('http') ? url : `https://${url}`;

        await page.goto(fullUrl, { waitUntil: 'networkidle' });
        const title = await page.title();

        result = {
          success: true,
          data: {
            url: page.url(),
            title,
            message: `Successfully navigated to ${fullUrl}`
          }
        };
        break;
      }

      case 'browser_click': {
        const { selector } = params;
        if (!selector) {
          return res.status(400).json({ error: 'Selector is required' });
        }

        // Try CSS selector first, then text selector
        try {
          await page.click(selector);
        } catch {
          // If CSS fails, try clicking by text
          await page.getByText(selector).click();
        }

        result = {
          success: true,
          data: {
            message: `Clicked element: ${selector}`,
            currentUrl: page.url()
          }
        };
        break;
      }

      case 'browser_fill': {
        const { selector, text } = params;
        if (!selector || !text) {
          return res.status(400).json({ error: 'Selector and text are required' });
        }

        await page.fill(selector, text);

        result = {
          success: true,
          data: {
            message: `Filled field ${selector} with "${text}"`
          }
        };
        break;
      }

      case 'browser_screenshot': {
        const { fullPage = false } = params;

        const timestamp = Date.now();
        const filename = `screenshot_${timestamp}.${config.screenshots.format}`;
        const filepath = join(__dirname, config.screenshots.path, filename);

        await page.screenshot({
          path: filepath,
          fullPage,
          type: config.screenshots.format
        });

        result = {
          success: true,
          data: {
            message: 'Screenshot captured',
            filename,
            path: filepath,
            url: page.url()
          }
        };
        break;
      }

      case 'browser_evaluate': {
        const { script } = params;
        if (!script) {
          return res.status(400).json({ error: 'Script is required' });
        }

        const evaluationResult = await page.evaluate(script);

        result = {
          success: true,
          data: {
            result: evaluationResult,
            message: 'Script executed successfully'
          }
        };
        break;
      }

      case 'browser_get_text': {
        const { selector } = params;
        if (!selector) {
          return res.status(400).json({ error: 'Selector is required' });
        }

        const text = await page.textContent(selector);

        result = {
          success: true,
          data: {
            selector,
            text,
            message: `Retrieved text from ${selector}`
          }
        };
        break;
      }

      case 'browser_wait_for_selector': {
        const { selector, timeout = config.browser.timeout } = params;
        if (!selector) {
          return res.status(400).json({ error: 'Selector is required' });
        }

        await page.waitForSelector(selector, { timeout });

        result = {
          success: true,
          data: {
            message: `Element ${selector} appeared on page`
          }
        };
        break;
      }

      case 'browser_close': {
        if (browser) {
          await browser.close();
          browser = null;
          context = null;
          page = null;
        }

        result = {
          success: true,
          data: {
            message: 'Browser closed successfully'
          }
        };
        break;
      }

      default:
        return res.status(400).json({ error: `Unknown tool: ${tool}` });
    }

    console.log(`✅ Tool ${tool} executed successfully`);
    res.json(result);

  } catch (error) {
    console.error(`❌ Error executing tool:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('🛑 Received SIGTERM, shutting down gracefully...');
  if (browser) {
    await browser.close();
  }
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('🛑 Received SIGINT, shutting down gracefully...');
  if (browser) {
    await browser.close();
  }
  process.exit(0);
});

// Start server
const PORT = config.server.port;
const HOST = config.server.host;

app.listen(PORT, HOST, () => {
  console.log(`🎭 Playwright MCP Server running on http://${HOST}:${PORT}`);
  console.log(`📋 Tools endpoint: http://${HOST}:${PORT}/tools`);
  console.log(`⚡ Execute endpoint: http://${HOST}:${PORT}/execute`);
  console.log(`💚 Health endpoint: http://${HOST}:${PORT}/health`);
});
