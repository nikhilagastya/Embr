# 🎭 Playwright Browser Automation Integration

## Overview

This application now includes full browser automation capabilities powered by Playwright MCP Server. Users can control a headless browser through natural language commands in the chat interface.

---

## 🚀 Features

### Available Browser Actions

1. **Navigation** (`browser_navigate`)
   - Navigate to any website
   - Automatic URL protocol handling
   - Wait for page to load completely

2. **Element Interaction** (`browser_click`)
   - Click buttons, links, or any element
   - Supports CSS selectors and text matching
   - Automatic fallback between selector types

3. **Form Filling** (`browser_fill`)
   - Fill input fields with text
   - Search boxes, login forms, etc.
   - Precise CSS selector targeting

4. **Page Capture** (`browser_screenshot`)
   - Take full-page or viewport screenshots
   - PNG format, configurable quality
   - Saved to `screenshots/` directory

5. **JavaScript Execution** (`browser_evaluate`)
   - Run custom JavaScript on the page
   - Extract data, modify DOM, etc.
   - Returns evaluation result

6. **Text Extraction** (`browser_get_text`)
   - Get text content from elements
   - Useful for scraping data
   - CSS selector based

7. **Element Waiting** (`browser_wait_for_selector`)
   - Wait for dynamic content to load
   - Configurable timeout
   - Ensures element presence before action

8. **Browser Management** (`browser_close`)
   - Close browser and cleanup
   - Graceful resource release
   - Automatic on shutdown

---

## 📋 Architecture

### Components

```
┌─────────────────────────────────────────────────┐
│                  React Native App               │
│  ┌───────────────────────────────────────────┐  │
│  │        Chat Interface (chat.tsx)          │  │
│  │  - User input                             │  │
│  │  - BrowserAutomationCard display          │  │
│  └───────────────────────────────────────────┘  │
└──────────────────┬──────────────────────────────┘
                   │ HTTP
┌──────────────────▼──────────────────────────────┐
│          Backend MCP Orchestrator               │
│  ┌───────────────────────────────────────────┐  │
│  │     AIService (aiService.ts)              │  │
│  │  - Natural language understanding         │  │
│  │  - Tool selection & routing               │  │
│  │  - Context awareness                      │  │
│  └───────────────┬───────────────────────────┘  │
│                  │                               │
│  ┌───────────────▼───────────────────────────┐  │
│  │   MCPServerManager & ExternalConnector    │  │
│  │  - External server registry               │  │
│  │  - Health checking (30s interval)         │  │
│  │  - Tool discovery & execution             │  │
│  └───────────────┬───────────────────────────┘  │
└──────────────────┼──────────────────────────────┘
                   │ HTTP (localhost:3002)
┌──────────────────▼──────────────────────────────┐
│          Playwright MCP Server                  │
│               (Port 3002)                       │
│  ┌───────────────────────────────────────────┐  │
│  │     Express Server (index.js)             │  │
│  │  - /health - Health status                │  │
│  │  - /tools  - List available tools         │  │
│  │  - /execute - Execute browser actions     │  │
│  └───────────────┬───────────────────────────┘  │
│                  │                               │
│  ┌───────────────▼───────────────────────────┐  │
│  │     Playwright Chromium Browser           │  │
│  │  - Headless mode                          │  │
│  │  - 1280x720 viewport                      │  │
│  │  - 30s default timeout                    │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

### File Structure

```
mcp-backend/
├── src/
│   ├── index.ts                    # Auto-starts Playwright server
│   ├── services/
│   │   ├── aiService.ts            # Enhanced with browser automation detection
│   │   ├── mcpServerManager.ts     # External server management
│   │   └── externalMcpConnector.ts # HTTP communication layer
│   └── ...
├── playwright-server/
│   ├── package.json                # Standalone Node.js project
│   ├── config.json                 # Browser & server configuration
│   ├── index.js                    # Main MCP server implementation
│   ├── screenshots/                # Screenshot storage
│   └── node_modules/               # Playwright dependencies
└── ...

SupabaseAuthApp/
├── app/(tabs)/
│   └── chat.tsx                    # Enhanced with BrowserAutomationCard
├── components/
│   └── BrowserAutomationCard.tsx   # UI component for automation feedback
└── ...
```

---

## 🛠️ Configuration

### Playwright Server Config

**File:** `mcp-backend/playwright-server/config.json`

```json
{
  "server": {
    "port": 3002,          // Separate from main backend (3001)
    "host": "localhost"
  },
  "browser": {
    "type": "chromium",
    "headless": true,      // Run without GUI
    "viewport": {
      "width": 1280,
      "height": 720
    },
    "timeout": 30000,      // 30 seconds
    "args": [
      "--disable-blink-features=AutomationControlled",
      "--disable-dev-shm-usage"
    ]
  },
  "screenshots": {
    "enabled": true,
    "path": "./screenshots",
    "format": "png",
    "quality": 80
  }
}
```

### Backend Integration

**File:** `mcp-backend/src/index.ts`

The backend automatically:
1. Spawns Playwright server process on startup
2. Waits 2 seconds for server initialization
3. Registers server with MCPServerManager
4. Handles graceful shutdown (SIGTERM/SIGINT)

---

## 💬 Usage Examples

### Basic Navigation

**User:** "Go to google.com"

**AI Response:**
- Tool: `browser_navigate`
- Parameters: `{ url: "https://google.com" }`
- Result: Successfully navigated, returns page title

### Search Workflow

**User:** "Go to google.com and search for cats"

**AI Response (Step 1):**
- Tool: `browser_navigate`
- Parameters: `{ url: "https://google.com" }`

**Follow-up (Step 2):**
- Tool: `browser_fill`
- Parameters: `{ selector: "input[name='q']", text: "cats" }`

**Follow-up (Step 3):**
- Tool: `browser_click`
- Parameters: `{ selector: "button[type='submit']" }`

### Take Screenshot

**User:** "Take a screenshot of the current page"

**AI Response:**
- Tool: `browser_screenshot`
- Parameters: `{ fullPage: false }`
- Result: Screenshot saved to `screenshots/screenshot_1234567890.png`

### Extract Data

**User:** "Get the main heading from the page"

**AI Response:**
- Tool: `browser_get_text`
- Parameters: `{ selector: "h1" }`
- Result: Returns text content of first `<h1>` element

### Custom JavaScript

**User:** "Execute: document.title"

**AI Response:**
- Tool: `browser_evaluate`
- Parameters: `{ script: "document.title" }`
- Result: Returns the page title

---

## 🎨 UI Components

### BrowserAutomationCard

Located: `components/BrowserAutomationCard.tsx`

**Features:**
- Status badge (Pending/Running/Complete/Failed)
- Tool-specific icons
- URL display
- Data preview (page title, extracted text, screenshot filename)
- Error handling with retry button
- Loading animation for running tasks

**Props:**
```typescript
interface BrowserAutomationCardProps {
  tool: string;                    // Tool name (e.g., "browser_navigate")
  status: 'pending' | 'running' | 'success' | 'error';
  url?: string;                    // Current URL
  data?: any;                      // Result data
  error?: string;                  // Error message if failed
  onRetry?: () => void;            // Retry callback
}
```

---

## 🔄 AI Service Integration

### Tool Selection Enhancement

**File:** `mcp-backend/src/services/aiService.ts`

The AI service has been enhanced with:

1. **Browser automation awareness**
   - Detects navigation requests
   - Identifies form filling needs
   - Recognizes screenshot commands

2. **New category: "automation"**
   - Dedicated category for browser tasks
   - Separate from "search" and "analysis"

3. **Prompt guidance**
   - Clear instructions for Playwright tool usage
   - Example mappings for common tasks
   - Multi-step workflow hints

### Example Prompt Section

```
6. **For browser automation tasks** (navigating websites, clicking buttons, filling forms, taking screenshots):
   - Use browser_navigate to go to websites
   - Use browser_click to click elements
   - Use browser_fill to fill input fields
   - Use browser_screenshot to capture page images
   - Use browser_evaluate to run JavaScript
   - Use browser_get_text to extract content
   - Use browser_wait_for_selector to wait for elements
   - You can chain multiple browser actions
   - Example: "Go to google.com and search for cats" → use browser_navigate first
```

---

## 🧪 Testing

### Manual Testing Steps

1. **Start Backend**
   ```bash
   cd mcp-backend
   npm run dev
   ```

   Expected logs:
   ```
   🎭 Starting Playwright MCP Server...
   🚀 MCP Orchestrator Backend running on port 3001
   🎭 Playwright MCP Server running on http://localhost:3002
   ✅ Playwright MCP server registered successfully
   ```

2. **Test Health Endpoint**
   ```bash
   curl http://localhost:3002/health
   ```

   Expected response:
   ```json
   {
     "status": "ok",
     "browser": "inactive",
     "timestamp": "2024-01-15T10:30:00.000Z"
   }
   ```

3. **Test Tools Discovery**
   ```bash
   curl http://localhost:3002/tools
   ```

   Expected: List of 8 browser automation tools

4. **Test Navigation**
   ```bash
   curl -X POST http://localhost:3002/execute \
     -H "Content-Type: application/json" \
     -d '{"tool":"browser_navigate","params":{"url":"https://google.com"}}'
   ```

   Expected:
   ```json
   {
     "success": true,
     "data": {
       "url": "https://www.google.com/",
       "title": "Google",
       "message": "Successfully navigated to https://google.com"
     }
   }
   ```

### Mobile App Testing

1. **Start Mobile App**
   ```bash
   npm start
   ```

2. **Open Chat Tab**
   - Navigate to Chat screen
   - Ensure backend connection is active

3. **Test Commands**
   ```
   User: "Go to example.com"
   Expected: BrowserAutomationCard with status "Running" → "Complete"

   User: "Take a screenshot"
   Expected: Screenshot card with filename

   User: "Click the 'More information' link"
   Expected: Click action card with success status
   ```

---

## 🐛 Troubleshooting

### Server Won't Start

**Issue:** Playwright server fails to start

**Solutions:**
1. Check port 3002 is available:
   ```bash
   lsof -i :3002
   ```

2. Install Playwright browsers:
   ```bash
   cd mcp-backend/playwright-server
   npx playwright install chromium
   ```

3. Check logs in backend console

### Browser Actions Fail

**Issue:** Browser operations timeout or fail

**Solutions:**
1. Increase timeout in `config.json`:
   ```json
   "timeout": 60000
   ```

2. Check selector accuracy:
   ```bash
   # Use Chrome DevTools to find correct selectors
   ```

3. Use `browser_wait_for_selector` before actions:
   ```
   "Wait for the submit button then click it"
   ```

### AI Doesn't Recognize Commands

**Issue:** AI selects wrong tool or doesn't use Playwright

**Solutions:**
1. Be more explicit:
   - ❌ "Show me Google"
   - ✅ "Navigate to google.com"

2. Check AI service logs for tool selection
3. Verify Playwright tools are registered:
   ```bash
   curl http://localhost:3001/api/ai/tools
   ```

### Screenshots Not Saving

**Issue:** Screenshot command succeeds but file not found

**Solutions:**
1. Check screenshots directory exists:
   ```bash
   mkdir -p mcp-backend/playwright-server/screenshots
   ```

2. Verify permissions:
   ```bash
   chmod 755 mcp-backend/playwright-server/screenshots
   ```

3. Check config path is correct

---

## 🔐 Security Considerations

### Browser Isolation

- Browser runs in headless mode (no GUI)
- Separate process from main backend
- No persistent cookies or storage
- Each session is isolated

### URL Validation

- Automatic HTTPS upgrade for security
- No blacklist/whitelist (user responsibility)
- XSS protection via Playwright's sandbox

### Resource Limits

- 30-second default timeout prevents hanging
- Single browser instance (no memory bloat)
- Automatic cleanup on shutdown

### Sensitive Data

- Screenshots may contain sensitive information
- No automatic screenshot sharing
- User controls when to capture

---

## 🚧 Future Enhancements

### Planned Features

1. **Multi-step Workflows**
   - [ ] Automatic workflow planning
   - [ ] Step-by-step execution
   - [ ] Progress tracking UI

2. **Advanced Selectors**
   - [ ] XPath support
   - [ ] Regex text matching
   - [ ] Shadow DOM penetration

3. **Browser Profiles**
   - [ ] Persistent sessions
   - [ ] Cookie management
   - [ ] Authentication flows

4. **Screenshot Features**
   - [ ] In-app image viewer
   - [ ] Annotation tools
   - [ ] OCR text extraction

5. **Performance Monitoring**
   - [ ] Page load times
   - [ ] Network requests logging
   - [ ] Performance metrics

6. **Mobile Browser**
   - [ ] Mobile viewport emulation
   - [ ] Touch events
   - [ ] Device orientation

---

## 📝 API Reference

### MCP Server Endpoints

#### GET /health
Health check endpoint

**Response:**
```json
{
  "status": "ok",
  "browser": "active" | "inactive",
  "timestamp": "ISO-8601 timestamp"
}
```

#### GET /tools
List available browser automation tools

**Response:**
```json
{
  "tools": [
    {
      "name": "browser_navigate",
      "description": "Navigate to a specific URL",
      "parameters": { ... },
      "category": "automation",
      "examples": [ ... ]
    },
    ...
  ]
}
```

#### POST /execute
Execute a browser automation tool

**Request:**
```json
{
  "tool": "browser_navigate",
  "params": {
    "url": "https://example.com"
  },
  "userId": "optional-user-id"
}
```

**Response (Success):**
```json
{
  "success": true,
  "data": {
    "url": "https://example.com",
    "title": "Example Domain",
    "message": "Successfully navigated"
  }
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "Navigation timeout after 30000ms",
  "stack": "..." // Only in development mode
}
```

---

## 📚 Additional Resources

### Playwright Documentation
- [Playwright Official Docs](https://playwright.dev/docs/intro)
- [Browser Context API](https://playwright.dev/docs/api/class-browsercontext)
- [Page API](https://playwright.dev/docs/api/class-page)

### MCP Protocol
- [Model Context Protocol Spec](https://modelcontextprotocol.io/)
- [MCP Server Implementation](https://modelcontextprotocol.io/docs/servers)

### Project Links
- Main README: `/README.md`
- Graph Redesign: `/GRAPH_REDESIGN.md`
- Sample Conversations: `/SAMPLE_CONVERSATIONS.md`

---

## 🤝 Contributing

### Adding New Browser Tools

1. **Define tool in Playwright server** (`playwright-server/index.js`):
   ```javascript
   case 'browser_new_action': {
     const { param } = params;
     // Your implementation
     result = { success: true, data: { ... } };
     break;
   }
   ```

2. **Add tool metadata** to `/tools` endpoint:
   ```javascript
   {
     name: 'browser_new_action',
     description: 'What this does',
     parameters: { ... },
     category: 'automation'
   }
   ```

3. **Update AI service** prompt if needed (optional)

4. **Add UI handling** in `BrowserAutomationCard.tsx` (optional)

### Testing New Features

1. Test tool directly:
   ```bash
   curl -X POST http://localhost:3002/execute -d '{"tool":"browser_new_action","params":{...}}'
   ```

2. Test via AI service:
   ```
   User: "Describe your new action in natural language"
   ```

3. Verify UI display in mobile app

---

**Last Updated:** 2025-01-15
**Version:** 1.0.0
**Maintainer:** MCP Backend Team
