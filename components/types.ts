// Re-export types for easier importing
export type { EventDetails } from './EventCard';
export type { Account } from './AccountChips';

// Additional types for calendar integration
export interface CalendarIntegration {
  id: string;
  provider: 'google' | 'microsoft' | 'apple' | 'other';
  account_email: string;
  account_name?: string;
  is_active: boolean;
  scopes: string[];
  last_sync?: string;
  error_status?: string;
}

export interface EventCreationRequest {
  event: EventDetails;
  calendar_account: string;
  notify_attendees?: boolean;
  send_updates?: boolean;
}

export interface EventCreationResponse {
  success: boolean;
  event_id?: string;
  calendar_link?: string;
  error?: string;
  warnings?: string[];
}

// Callback types
export type AccountSelectCallback = (email: string, event: EventDetails) => void;
export type EventCreateCallback = (event: EventDetails, selectedAccount: string) => Promise<void>;

// Component prop types for better reusability
export interface BaseComponentProps {
  className?: string;
  testID?: string;
}

export interface AccountChipsConfig {
  showProvider?: boolean;
  allowMultiSelect?: boolean;
  maxVisible?: number;
  size?: 'small' | 'medium' | 'large';
}

export interface EventCardConfig {
  showAttendees?: boolean;
  maxAttendees?: number;
  showDescription?: boolean;
  showLocation?: boolean;
  dateFormat?: 'short' | 'long' | 'relative';
  timeFormat?: '12h' | '24h';
}