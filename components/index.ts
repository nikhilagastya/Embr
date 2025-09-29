// Main components
export { AccountChips } from './AccountChips';
export { EventCard } from './EventCard';
export { AssistantMessage } from './AssistantMessage';
export { EventCreationExample } from './EventCreationExample';
export { IntegratedCalendarExample } from './IntegratedCalendarExample';
export { ClickToCreateExample } from './ClickToCreateExample';

// Types
export * from './types';

// Re-export specific types for convenience
export type { Account } from './AccountChips';
export type { EventDetails } from './EventCard';

// Services
export { CalendarIntegrationService } from '../services/calendarIntegration';

// Hooks
export { useCalendarIntegration } from '../hooks/useCalendarIntegration';