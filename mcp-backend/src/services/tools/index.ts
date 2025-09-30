import { MCPToolRegistry } from '../mcpToolRegistry';
import { getTodaysEventsToolDefinition } from './getTodaysEvents';
import { getLastTenMailsToolDefinition } from './getLastTenMails';
import { getEmailsToolDefinition } from './getEmails';
import { createCalendarEventToolDefinition } from './createCalendarEvent';
import { crawlPageToolDefinition } from './crawlPage';
import { searchWebToolDefinition } from './searchWeb';

// Import new file system tools
import { 
  readFileToolDefinition, 
  writeFileToolDefinition, 
  listDirectoryToolDefinition 
} from './fileSystemTools';

// Import new Google Drive tools
import { 
  searchGoogleDriveToolDefinition, 
  getGoogleDriveFileToolDefinition, 
  createGoogleDriveFileToolDefinition 
} from './googleDriveTools';

// Import new document tools
import {
  processDocumentToolDefinition,
  createDocumentToolDefinition,
  generateContentWithAIToolDefinition
} from './documentTools';

// Import user profile and comprehensive Google tools
import { getUserProfileToolDefinition } from './getUserProfile';
import { getAllGoogleDataToolDefinition } from './getAllGoogleData';

// Import email composition and sending tools
import { replyToEmailToolDefinition } from './replyToEmail';
import { composeEmailToolDefinition } from './composeEmail';
import { sendEmailToolDefinition } from './sendEmail';

// Register all tools
export function registerAllTools() {
  // Existing tools
  MCPToolRegistry.registerTool(getTodaysEventsToolDefinition);
  MCPToolRegistry.registerTool(getLastTenMailsToolDefinition);
  MCPToolRegistry.registerTool(getEmailsToolDefinition);
  MCPToolRegistry.registerTool(createCalendarEventToolDefinition);
  MCPToolRegistry.registerTool(crawlPageToolDefinition);
  MCPToolRegistry.registerTool(searchWebToolDefinition);
  
  // New file system tools
  MCPToolRegistry.registerTool(readFileToolDefinition);
  MCPToolRegistry.registerTool(writeFileToolDefinition);
  MCPToolRegistry.registerTool(listDirectoryToolDefinition);
  
  // New Google Drive tools
  MCPToolRegistry.registerTool(searchGoogleDriveToolDefinition);
  MCPToolRegistry.registerTool(getGoogleDriveFileToolDefinition);
  MCPToolRegistry.registerTool(createGoogleDriveFileToolDefinition);
  
  // New document processing and creation tools
  MCPToolRegistry.registerTool(processDocumentToolDefinition);
  MCPToolRegistry.registerTool(createDocumentToolDefinition);
  MCPToolRegistry.registerTool(generateContentWithAIToolDefinition);

  // User profile and comprehensive Google integration tools
  MCPToolRegistry.registerTool(getUserProfileToolDefinition);
  MCPToolRegistry.registerTool(getAllGoogleDataToolDefinition);

  // Email composition and sending tools
  MCPToolRegistry.registerTool(replyToEmailToolDefinition);
  MCPToolRegistry.registerTool(composeEmailToolDefinition);
  MCPToolRegistry.registerTool(sendEmailToolDefinition);
}

// Export tool definitions for potential individual use
export {
  // Existing tools
  getTodaysEventsToolDefinition,
  getLastTenMailsToolDefinition,
  getEmailsToolDefinition,
  createCalendarEventToolDefinition,
  crawlPageToolDefinition,
  searchWebToolDefinition,
  
  // New file system tools
  readFileToolDefinition,
  writeFileToolDefinition,
  listDirectoryToolDefinition,
  
  // New Google Drive tools
  searchGoogleDriveToolDefinition,
  getGoogleDriveFileToolDefinition,
  createGoogleDriveFileToolDefinition,
  
  // New document tools
  processDocumentToolDefinition,
  createDocumentToolDefinition,
  generateContentWithAIToolDefinition,

  // User profile and comprehensive Google tools
  getUserProfileToolDefinition,
  getAllGoogleDataToolDefinition,

  // Email composition and sending tools
  replyToEmailToolDefinition,
  composeEmailToolDefinition,
  sendEmailToolDefinition,
};